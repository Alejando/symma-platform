package com.symma.app.data.mapper

import com.symma.app.data.local.entity.RoutineItemWithExercise
import com.symma.app.data.remote.dto.exercise.ExerciseDto
import com.symma.app.data.remote.dto.routine.RoutineItemDto
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class RoutineMapperTest {

    private val exercise = ExerciseDto(
        id = "ex-1",
        name = "Smile",
        keyName = "smile",
        description = null,
        type = "ISOTONIC",
        category = "CORE",
        assetAnimationUrl = null,
        assetTutorialVideoUrl = null
    )

    private fun itemDto(engageThreshold: Float?, releaseThreshold: Float?) = RoutineItemDto(
        id = "item-1",
        orderIndex = 0,
        targetRepetitions = 10,
        targetSets = 2,
        holdTimeSeconds = 0,
        restBetweenSetsSeconds = 5,
        exercise = exercise,
        engageThreshold = engageThreshold,
        releaseThreshold = releaseThreshold
    )

    private fun RoutineItemDto.throughDatabase() =
        RoutineItemWithExercise(routineItem = toEntity("routine-1"), exercise = exercise.toEntity()).toDomain()

    @Test
    fun `per-item thresholds survive the database cache`() {
        val item = itemDto(engageThreshold = 0.9f, releaseThreshold = 0.6f).throughDatabase()

        assertEquals(0.9f, item.engageThreshold)
        assertEquals(0.6f, item.releaseThreshold)
        assertEquals(0.9f, item.config.engageThreshold)
        assertEquals(0.6f, item.config.releaseThreshold)
    }

    @Test
    fun `missing thresholds stay missing so the player falls back to the defaults`() {
        val item = itemDto(engageThreshold = null, releaseThreshold = null).throughDatabase()

        assertNull(item.engageThreshold)
        assertNull(item.releaseThreshold)
    }
}
