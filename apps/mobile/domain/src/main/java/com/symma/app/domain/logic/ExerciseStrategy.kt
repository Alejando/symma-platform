package com.symma.app.domain.logic

import com.symma.app.domain.model.Blendshapes
import com.symma.app.domain.model.CalibrationBaseline

interface ExerciseStrategy {
    fun calculateScore(blendshapes: Blendshapes, baseline: CalibrationBaseline, difficulty: Float): Float

    /** What the patient should change when the gesture is attempted in the wrong form. */
    fun correctionFor(blendshapes: Blendshapes, baseline: CalibrationBaseline, difficulty: Float): GestureCorrection? = null
}

enum class GestureCorrection { SHOW_TEETH, HIDE_TEETH }
