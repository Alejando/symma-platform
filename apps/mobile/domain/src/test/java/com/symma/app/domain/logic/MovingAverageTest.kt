package com.symma.app.domain.logic

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class MovingAverageTest {

    @Test
    fun `has no value before the first sample`() {
        assertNull(MovingAverage(windowSize = 3).value)
    }

    @Test
    fun `averages the samples seen so far while the window fills`() {
        val average = MovingAverage(windowSize = 4)

        average.add(90f)

        assertEquals(80f, average.add(70f), 0.001f)
    }

    @Test
    fun `only the most recent samples count once the window is full`() {
        val average = MovingAverage(windowSize = 3)
        listOf(10f, 20f, 30f).forEach(average::add)

        assertEquals(50f, average.add(100f), 0.001f)
        assertEquals(50f, average.value!!, 0.001f)
    }

    @Test
    fun `a single outlier frame does not flip a steady reading`() {
        val average = MovingAverage(windowSize = 8)
        repeat(8) { average.add(90f) }

        val afterGlitch = average.add(20f)

        assertEquals(SymmetryLevel.HIGH, SymmetryLevel.of(afterGlitch))
    }

    @Test
    fun `reset forgets every sample`() {
        val average = MovingAverage(windowSize = 3)
        average.add(40f)

        average.reset()

        assertNull(average.value)
        assertEquals(90f, average.add(90f), 0.001f)
    }

    @Test(expected = IllegalArgumentException::class)
    fun `rejects an empty window`() {
        MovingAverage(windowSize = 0)
    }
}
