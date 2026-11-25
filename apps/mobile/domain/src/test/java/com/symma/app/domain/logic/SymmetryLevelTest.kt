package com.symma.app.domain.logic

import org.junit.Assert.assertEquals
import org.junit.Test

class SymmetryLevelTest {

    @Test
    fun `80 percent and above is high`() {
        assertEquals(SymmetryLevel.HIGH, SymmetryLevel.of(80f))
        assertEquals(SymmetryLevel.HIGH, SymmetryLevel.of(100f))
    }

    @Test
    fun `50 to just under 80 percent is medium`() {
        assertEquals(SymmetryLevel.MEDIUM, SymmetryLevel.of(50f))
        assertEquals(SymmetryLevel.MEDIUM, SymmetryLevel.of(79.9f))
    }

    @Test
    fun `below 50 percent is low`() {
        assertEquals(SymmetryLevel.LOW, SymmetryLevel.of(49.9f))
        assertEquals(SymmetryLevel.LOW, SymmetryLevel.of(0f))
    }
}
