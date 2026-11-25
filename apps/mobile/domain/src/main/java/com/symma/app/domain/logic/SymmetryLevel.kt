package com.symma.app.domain.logic

/** Clinical reading of a 0–100 left/right symmetry percentage. */
enum class SymmetryLevel {
    HIGH,
    MEDIUM,
    LOW;

    companion object {
        const val HIGH_MIN_PERCENT = 80f
        const val MEDIUM_MIN_PERCENT = 50f

        fun of(percent: Float): SymmetryLevel = when {
            percent >= HIGH_MIN_PERCENT -> HIGH
            percent >= MEDIUM_MIN_PERCENT -> MEDIUM
            else -> LOW
        }
    }
}
