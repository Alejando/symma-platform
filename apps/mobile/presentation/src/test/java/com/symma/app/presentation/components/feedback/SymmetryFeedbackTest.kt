package com.symma.app.presentation.components.feedback

import com.symma.app.R
import com.symma.app.domain.logic.SymmetryLevel
import org.junit.Assert.assertEquals
import org.junit.Test

class SymmetryFeedbackTest {

    @Test
    fun `symmetry colours the bar green, yellow or red`() {
        assertEquals(SymmetryHighColor, symmetryColor(80f))
        assertEquals(SymmetryMediumColor, symmetryColor(79f))
        assertEquals(SymmetryMediumColor, symmetryColor(50f))
        assertEquals(SymmetryLowColor, symmetryColor(49f))
    }

    @Test
    fun `no symmetry reading keeps a neutral colour`() {
        assertEquals(SymmetryUnknownColor, symmetryColor(null))
    }

    @Test
    fun `every level has its own label and encouragement`() {
        assertEquals(R.string.player_symmetry_level_high, SymmetryLevel.HIGH.labelRes())
        assertEquals(R.string.player_symmetry_level_medium, SymmetryLevel.MEDIUM.labelRes())
        assertEquals(R.string.player_symmetry_level_low, SymmetryLevel.LOW.labelRes())
        assertEquals(R.string.player_feedback_symmetry_high, SymmetryLevel.HIGH.motivationRes())
        assertEquals(R.string.player_feedback_symmetry_medium, SymmetryLevel.MEDIUM.motivationRes())
        assertEquals(R.string.player_feedback_symmetry_low, SymmetryLevel.LOW.motivationRes())
    }
}
