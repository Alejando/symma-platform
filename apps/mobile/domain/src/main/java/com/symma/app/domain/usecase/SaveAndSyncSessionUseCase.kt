package com.symma.app.domain.usecase

import com.symma.app.domain.model.ExerciseResult
import com.symma.app.domain.model.CalibrationBaseline
import com.symma.app.domain.repository.SessionRepository
import com.symma.app.domain.sync.SessionSyncScheduler
import javax.inject.Inject

/** Saves the session locally and leaves every upload attempt to the worker, so the RF-060 cap of three attempts holds. */
class SaveAndSyncSessionUseCase @Inject constructor(
    private val sessionRepository: SessionRepository,
    private val sessionSyncScheduler: SessionSyncScheduler
) {

    suspend operator fun invoke(
        sessionId: String,
        routineId: String,
        startTime: Long,
        endTime: Long,
        durationSeconds: Int,
        score: Float,
        items: List<ExerciseResult>,
        calibration: CalibrationBaseline?
    ): Result<String> {
        val saveResult = sessionRepository.saveSession(
            sessionId = sessionId,
            routineId = routineId,
            startTime = startTime,
            endTime = endTime,
            durationSeconds = durationSeconds,
            score = score,
            items = items,
            calibration = calibration
        )

        if (saveResult.isFailure) return saveResult

        sessionSyncScheduler.enqueue()

        return Result.success(sessionId)
    }
}
