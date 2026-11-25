package com.symma.app.presentation.components.feedback

import androidx.annotation.StringRes
import androidx.compose.ui.graphics.Color
import com.symma.app.R
import com.symma.app.domain.logic.SymmetryLevel

val SymmetryHighColor = Color(0xFF4CAF50)
val SymmetryMediumColor = Color(0xFFFFC107)
val SymmetryLowColor = Color(0xFFF44336)
val SymmetryUnknownColor = Color.White

fun symmetryColor(symmetryPercent: Float?): Color = when (symmetryPercent?.let(SymmetryLevel::of)) {
    SymmetryLevel.HIGH -> SymmetryHighColor
    SymmetryLevel.MEDIUM -> SymmetryMediumColor
    SymmetryLevel.LOW -> SymmetryLowColor
    null -> SymmetryUnknownColor
}

@StringRes
fun SymmetryLevel.labelRes(): Int = when (this) {
    SymmetryLevel.HIGH -> R.string.player_symmetry_level_high
    SymmetryLevel.MEDIUM -> R.string.player_symmetry_level_medium
    SymmetryLevel.LOW -> R.string.player_symmetry_level_low
}

@StringRes
fun SymmetryLevel.motivationRes(): Int = when (this) {
    SymmetryLevel.HIGH -> R.string.player_feedback_symmetry_high
    SymmetryLevel.MEDIUM -> R.string.player_feedback_symmetry_medium
    SymmetryLevel.LOW -> R.string.player_feedback_symmetry_low
}
