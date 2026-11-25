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

/** The form is only corrected once the patient is clearly smiling, not while the face is still at rest. */
private const val SMILE_ATTEMPT_SCORE = 0.5f

abstract class SmileBasedStrategy : BaseExerciseStrategy() {
    protected fun mouthCornersScore(blendshapes: Blendshapes, baseline: CalibrationBaseline, difficulty: Float): Float {
        val raw = (blendshapes.score("mouthSmileLeft") + blendshapes.score("mouthSmileRight")) / 2
        val corrected = applyNeutralOffset(raw, baseline, CalibrationBaseline.KEY_SMILE)
        return calculate(corrected, baseline.mouthSmileMax, difficulty)
    }

    protected abstract fun teethForm(blendshapes: Blendshapes): Float

    protected abstract val correction: GestureCorrection

    override fun calculateScore(blendshapes: Blendshapes, baseline: CalibrationBaseline, difficulty: Float): Float =
        min(mouthCornersScore(blendshapes, baseline, difficulty), teethForm(blendshapes))

    /** The teeth alone keep the score below the default target, so smiling harder would not help. */
    override fun correctionFor(blendshapes: Blendshapes, baseline: CalibrationBaseline, difficulty: Float): GestureCorrection? {
        val isSmiling = mouthCornersScore(blendshapes, baseline, difficulty) >= SMILE_ATTEMPT_SCORE
        return correction.takeIf { isSmiling && teethForm(blendshapes) < REP_ENGAGE_THRESHOLD }
    }
}

/** Closed-lip smile: baring the teeth lowers the score. */
class SmileStrategy : SmileBasedStrategy() {
    override fun teethForm(blendshapes: Blendshapes): Float = 1f - teethShown(blendshapes::score)
    override val correction = GestureCorrection.HIDE_TEETH
}

class TeethSmileStrategy : SmileBasedStrategy() {
    override fun teethForm(blendshapes: Blendshapes): Float = teethShown(blendshapes::score)
    override val correction = GestureCorrection.SHOW_TEETH
}

/**
 * Smiling with closed lips keeps mouthUpperUp at zero, while baring the teeth raises it to about 0.6,
 * so the upper-lip raise tells both smiles apart where the smile corners alone cannot.
 */
private const val TEETH_SHOWN_UPPER_LIP_RAISE = 0.35f

fun teethShown(score: (String) -> Float): Float {
    val upperLipRaise = (score("mouthUpperUpLeft") + score("mouthUpperUpRight")) / 2f
    return min(upperLipRaise / TEETH_SHOWN_UPPER_LIP_RAISE, 1f)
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
        val raw = mouthOpening(blendshapes::score)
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
 * Uses the same tare and calibrated max as the other modules, so a resting face scores near zero
 * instead of satisfying the exercise.
 */
class EyesInverseStrategy : BaseExerciseStrategy() {
    override fun calculateScore(blendshapes: Blendshapes, baseline: CalibrationBaseline, difficulty: Float): Float {
        val raw = eyeOpenness(blendshapes::score)
        val corrected = applyNeutralOffset(raw, baseline, CalibrationBaseline.KEY_EYES_OPEN)

        return calculate(corrected, baseline.eyesOpenMax, difficulty)
    }
}

/**
 * The eyeWide blendshapes barely move on real faces (below 0.07 with the eyes opened as wide as possible),
 * while eyeBlink drops from around 0.4 at rest to near zero, so opening is measured as the absence of blinking.
 */
fun eyeOpenness(score: (String) -> Float): Float =
    1f - (score("eyeBlinkLeft") + score("eyeBlinkRight")) / 2f

/**
 * jawOpen also rises when the jaw drops behind sealed lips, and mouthClose rises by the same amount in that case,
 * so only the difference reflects a mouth that is actually open.
 */
fun mouthOpening(score: (String) -> Float): Float =
    (score("jawOpen") - score("mouthClose")).coerceAtLeast(0f)
