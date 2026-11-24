package com.symma.app.domain.logic

class MovingAverage(private val windowSize: Int) {

    init {
        require(windowSize > 0) { "windowSize must be positive, was $windowSize" }
    }

    private val window = ArrayDeque<Float>(windowSize)

    val value: Float?
        get() = if (window.isEmpty()) null else window.average().toFloat()

    fun add(sample: Float): Float {
        if (window.size == windowSize) window.removeFirst()
        window.addLast(sample)
        return window.average().toFloat()
    }

    fun reset() = window.clear()
}
