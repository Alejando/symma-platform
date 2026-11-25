package com.symma.app.presentation.player

import com.symma.app.R
import com.symma.app.domain.logic.GestureCorrection
import com.symma.app.presentation.components.feedback.SymmetryHighColor
import com.symma.app.presentation.components.feedback.SymmetryLowColor
import org.junit.Assert.assertEquals
import org.junit.Test

class ExerciseFeedbackTest {

    private fun exercise(
        isIsometric: Boolean = false,
        isTargetReached: Boolean = false,
        awaitingRelease: Boolean = false
    ) = PlayerUiState.Exercise(
        exerciseName = "Smile",
        instruction = null,
        currentSet = 1,
        totalSets = 1,
        currentRep = 1,
        totalReps = 5,
        holdTimeLeft = 0,
        holdTimeTotal = 0,
        isTargetReached = isTargetReached,
        isPaused = false,
        isIsometric = isIsometric,
        completedSets = 0,
        completedReps = 0,
        awaitingRelease = awaitingRelease
    )

    @Test
    fun `the encouragement follows the live symmetry`() {
        assertEquals(R.string.player_feedback_symmetry_high, exerciseFeedbackRes(exercise(), 0.9f, liveSymmetry = 92f))
        assertEquals(R.string.player_feedback_symmetry_medium, exerciseFeedbackRes(exercise(), 0.9f, liveSymmetry = 65f))
        assertEquals(R.string.player_feedback_symmetry_low, exerciseFeedbackRes(exercise(), 0.9f, liveSymmetry = 30f))
    }

    @Test
    fun `release and hold instructions win over the symmetry encouragement`() {
        assertEquals(R.string.player_feedback_release, exerciseFeedbackRes(exercise(awaitingRelease = true), 1f, liveSymmetry = 30f))
        assertEquals(
            R.string.player_feedback_hold,
            exerciseFeedbackRes(exercise(isIsometric = true, isTargetReached = true), 1f, liveSymmetry = 30f)
        )
    }

    @Test
    fun `without a symmetry reading the text follows the gesture progress`() {
        assertEquals(R.string.player_feedback_get_in_position, exerciseFeedbackRes(exercise(), 0f, liveSymmetry = null))
        assertEquals(R.string.player_feedback_try_harder, exerciseFeedbackRes(exercise(isIsometric = true), 0.3f, liveSymmetry = null))
        assertEquals(R.string.player_feedback_keep_going, exerciseFeedbackRes(exercise(), 0.6f, liveSymmetry = null))
        assertEquals(R.string.player_feedback_almost, exerciseFeedbackRes(exercise(), 0.85f, liveSymmetry = null))
    }

    @Test
    fun `the text is coloured like the symmetry bar`() {
        assertEquals(SymmetryHighColor, exerciseFeedbackColor(exercise(), 0.9f, liveSymmetry = 85f))
        assertEquals(SymmetryLowColor, exerciseFeedbackColor(exercise(isTargetReached = true), 1f, liveSymmetry = 20f))
    }

    @Test
    fun `a gesture in the wrong form tells the patient how to fix it`() {
        assertEquals(R.string.player_feedback_hide_teeth, exerciseFeedbackRes(exercise(), 0.2f, null, GestureCorrection.HIDE_TEETH))
        assertEquals(R.string.player_feedback_show_teeth, exerciseFeedbackRes(exercise(), 0.2f, null, GestureCorrection.SHOW_TEETH))
    }

    @Test
    fun `the form correction wins over symmetry encouragement`() {
        assertEquals(
            R.string.player_feedback_show_teeth,
            exerciseFeedbackRes(exercise(), 0.5f, liveSymmetry = 92f, correction = GestureCorrection.SHOW_TEETH)
        )
    }
}
