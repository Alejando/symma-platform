package com.symma.app.domain.logic

import com.symma.app.domain.model.Blendshapes
import com.symma.app.domain.model.CalibrationBaseline
import kotlin.math.min

abstract class BaseExerciseStrategy : ExerciseStrategy {
    /**
     * Applies neutral offset correction to a raw blendshape value.
     * Subtracts the resting-face noise captured during calibration.
     */
    protected fun applyNeutralOffset(rawValue: Float, baseline: CalibrationBaseline, offsetKey: String): Float {
        return (rawValue - baseline.getNeutralOffset(offsetKey)).coerceAtLeast(0f)
    }

    protected fun calculate(currentValue: Float, baselineValue: Float, difficulty: Float): Float {
        val denominator = baselineValue * difficulty
        if (denominator <= 0.001f) return 0f // Avoid division by zero
        val score = currentValue / denominator
        // Clamp to 0.0 - 1.0 (0% - 100%)
        return min(score, 1.0f)
    }
}

class SmileStrategy : BaseExerciseStrategy() {
    override fun calculateScore(blendshapes: Blendshapes, baseline: CalibrationBaseline, difficulty: Float): Float {
        val left = blendshapes.score("mouthSmileLeft")
        val right = blendshapes.score("mouthSmileRight")
        val raw = (left + right) / 2
        val corrected = applyNeutralOffset(raw, baseline, CalibrationBaseline.KEY_SMILE)
        
        return calculate(corrected, baseline.mouthSmileMax, difficulty)
    }
}

class BrowsStrategy : BaseExerciseStrategy() {
    override fun calculateScore(blendshapes: Blendshapes, baseline: CalibrationBaseline, difficulty: Float): Float {
        val inner = blendshapes.score("browInnerUp")
        val outerLeft = blendshapes.score("browOuterUpLeft")
        val outerRight = blendshapes.score("browOuterUpRight")
        val raw = (inner + outerLeft + outerRight) / 3
        val corrected = applyNeutralOffset(raw, baseline, CalibrationBaseline.KEY_BROW_RAISE)
        
        return calculate(corrected, baseline.browRaiseMax, difficulty)
    }
}

class JawStrategy : BaseExerciseStrategy() {
    override fun calculateScore(blendshapes: Blendshapes, baseline: CalibrationBaseline, difficulty: Float): Float {
        val raw = blendshapes.score("jawOpen")
        val corrected = applyNeutralOffset(raw, baseline, CalibrationBaseline.KEY_JAW_OPEN)
        return calculate(corrected, baseline.mouthOpenMax, difficulty)
    }
}

class KissStrategy : BaseExerciseStrategy() {
    override fun calculateScore(blendshapes: Blendshapes, baseline: CalibrationBaseline, difficulty: Float): Float {
        val raw = blendshapes.score("mouthPucker")
        val corrected = applyNeutralOffset(raw, baseline, CalibrationBaseline.KEY_KISS)
        return calculate(corrected, baseline.duckFaceMax, difficulty)
    }
}

/**
 * EyesStrategy (Standard - Close Eyes)
 * Logic: eyeBlink blendshape goes from 0.0 (Open) to 1.0 (Closed).
 * Goal: Reach a high value (Closing eyes tightly).
 * Formula: score = currentAvg / (baseline.eyesClosedMax * difficulty)
 */
class EyesStrategy : BaseExerciseStrategy() {
    override fun calculateScore(blendshapes: Blendshapes, baseline: CalibrationBaseline, difficulty: Float): Float {
        val left = blendshapes.score("eyeBlinkLeft")
        val right = blendshapes.score("eyeBlinkRight")
        val raw = (left + right) / 2f
        val corrected = applyNeutralOffset(raw, baseline, CalibrationBaseline.KEY_EYES_CLOSED)
        
        return calculate(corrected, baseline.eyesClosedMax, difficulty)
    }
}

/**
 * EyesInverseStrategy (Open Eyes Wide)
 * Uses the eyeWide blendshapes with the same tare and calibrated max as the other modules,
 * so a resting face scores near zero instead of satisfying the exercise.
 */
class EyesInverseStrategy : BaseExerciseStrategy() {
    override fun calculateScore(blendshapes: Blendshapes, baseline: CalibrationBaseline, difficulty: Float): Float {
        val left = blendshapes.score("eyeWideLeft")
        val right = blendshapes.score("eyeWideRight")
        val raw = (left + right) / 2f
        val corrected = applyNeutralOffset(raw, baseline, CalibrationBaseline.KEY_EYES_WIDE)

        return calculate(corrected, baseline.eyesWideMax, difficulty)
    }
}
