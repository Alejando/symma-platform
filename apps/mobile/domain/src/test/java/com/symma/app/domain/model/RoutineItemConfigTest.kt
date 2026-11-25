package com.symma.app.domain.model

import com.symma.app.domain.logic.REP_ENGAGE_THRESHOLD
import com.symma.app.domain.logic.REP_RELEASE_THRESHOLD
import org.junit.Assert.assertEquals
import org.junit.Test

class RoutineItemConfigTest {

    private fun item(exerciseType: String, holdTimeSeconds: Int) = RoutineItem(
        id = "item-1",
        orderIndex = 0,
        targetRepetitions = 5,
        targetSets = 1,
        holdTimeSeconds = holdTimeSeconds,
        restBetweenSetsSeconds = 0,
        exercise = Exercise("ex-1", "Smile", "smile", null, exerciseType, "CORE", "SMILE", null, null)
    )

    @Test
    fun `therapist exercise type wins over the hold time`() {
        assertEquals(ExerciseType.ISOTONIC, item("ISOTONIC", holdTimeSeconds = 3).config.exerciseType)
        assertEquals(ExerciseType.ISOMETRIC, item("ISOMETRIC", holdTimeSeconds = 0).config.exerciseType)
        assertEquals(ExerciseType.RELAXATION, item("RELAXATION", holdTimeSeconds = 5).config.exerciseType)
    }

    @Test
    fun `unknown exercise type falls back to the hold time`() {
        assertEquals(ExerciseType.ISOMETRIC, item("legacy", holdTimeSeconds = 3).config.exerciseType)
        assertEquals(ExerciseType.ISOTONIC, item("legacy", holdTimeSeconds = 0).config.exerciseType)
    }

    @Test
    fun `isometric exercise without hold time still requires a one second hold`() {
        assertEquals(1, item("ISOMETRIC", holdTimeSeconds = 0).config.holdSeconds)
        assertEquals(0, item("ISOTONIC", holdTimeSeconds = 0).config.holdSeconds)
    }

    @Test
    fun `an item without thresholds uses the app defaults`() {
        val config = item("ISOTONIC", holdTimeSeconds = 0).config

        assertEquals(REP_ENGAGE_THRESHOLD, config.engageThreshold)
        assertEquals(REP_RELEASE_THRESHOLD, config.releaseThreshold)
    }

    @Test
    fun `an item with thresholds uses its own values`() {
        val config = item("ISOMETRIC", holdTimeSeconds = 3).copy(engageThreshold = 0.8f, releaseThreshold = 0.5f).config

        assertEquals(0.8f, config.engageThreshold)
        assertEquals(0.5f, config.releaseThreshold)
    }

    @Test
    fun `a single threshold is combined with the default of the other`() {
        val config = item("ISOTONIC", holdTimeSeconds = 0).copy(releaseThreshold = 0.4f).config

        assertEquals(REP_ENGAGE_THRESHOLD, config.engageThreshold)
        assertEquals(0.4f, config.releaseThreshold)
    }

    @Test
    fun `out-of-range thresholds from the server fall back to the defaults`() {
        val config = item("ISOTONIC", holdTimeSeconds = 0).copy(engageThreshold = 1.3f, releaseThreshold = 0.05f).config

        assertEquals(REP_ENGAGE_THRESHOLD, config.engageThreshold)
        assertEquals(REP_RELEASE_THRESHOLD, config.releaseThreshold)
    }

    @Test
    fun `a release threshold not below the engage threshold is lowered to keep hysteresis`() {
        val config = item("ISOTONIC", holdTimeSeconds = 0).copy(engageThreshold = 0.6f, releaseThreshold = 0.9f).config

        assertEquals(0.6f, config.engageThreshold)
        assertEquals(0.59f, config.releaseThreshold, 0.0001f)
    }
}
