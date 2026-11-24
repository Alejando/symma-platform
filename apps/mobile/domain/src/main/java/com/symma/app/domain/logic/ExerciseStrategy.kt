package com.symma.app.domain.logic

import com.symma.app.domain.model.Blendshapes
import com.symma.app.domain.model.CalibrationBaseline

interface ExerciseStrategy {
    fun calculateScore(blendshapes: Blendshapes, baseline: CalibrationBaseline, difficulty: Float): Float
}
