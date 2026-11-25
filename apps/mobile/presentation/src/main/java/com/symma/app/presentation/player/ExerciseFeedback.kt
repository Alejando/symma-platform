package com.symma.app.presentation.player

import androidx.annotation.StringRes
import androidx.compose.ui.graphics.Color
import com.symma.app.R
import com.symma.app.domain.logic.GestureCorrection
import com.symma.app.domain.logic.SymmetryLevel
import com.symma.app.presentation.components.feedback.motivationRes
import com.symma.app.presentation.components.feedback.symmetryColor

private const val NEAR_TARGET_PROGRESS = 0.8f
private const val HALFWAY_PROGRESS = 0.5f
private val ReleaseColor = Color(0xFFFFC107)
private val TargetReachedColor = Color.Green
private val ApproachingColor = Color(0xFFFFC107)
private val IdleColor = Color.White

/** Release and hold are instructions the patient must follow, so they win over the symmetry encouragement. */
@StringRes
internal fun exerciseFeedbackRes(
    state: PlayerUiState.Exercise,
    gestureProgress: Float,
    liveSymmetry: Float?,
    correction: GestureCorrection? = null
): Int = when {
    state.isTimed -> R.string.player_feedback_follow_instruction
    state.isHeadTurnedAway -> R.string.player_feedback_face_camera
    state.awaitingRelease -> R.string.player_feedback_release
    correction != null -> correction.messageRes()
    state.isIsometric && state.isTargetReached -> R.string.player_feedback_hold
    liveSymmetry != null -> SymmetryLevel.of(liveSymmetry).motivationRes()
    state.isTargetReached -> R.string.player_feedback_nice
    gestureProgress >= NEAR_TARGET_PROGRESS ->
        if (state.isIsometric) R.string.player_feedback_almost_there else R.string.player_feedback_almost
    gestureProgress >= HALFWAY_PROGRESS -> R.string.player_feedback_keep_going
    gestureProgress > 0f ->
        if (state.isIsometric) R.string.player_feedback_try_harder else R.string.player_feedback_go
    else -> R.string.player_feedback_get_in_position
}

internal fun exerciseFeedbackColor(
    state: PlayerUiState.Exercise,
    gestureProgress: Float,
    liveSymmetry: Float?,
    correction: GestureCorrection? = null
): Color = when {
    state.isTimed -> IdleColor
    state.isHeadTurnedAway -> ReleaseColor
    state.awaitingRelease -> ReleaseColor
    correction != null -> ReleaseColor
    liveSymmetry != null -> symmetryColor(liveSymmetry)
    state.isTargetReached -> TargetReachedColor
    gestureProgress >= HALFWAY_PROGRESS -> ApproachingColor
    else -> IdleColor
}

@StringRes
private fun GestureCorrection.messageRes(): Int = when (this) {
    GestureCorrection.SHOW_TEETH -> R.string.player_feedback_show_teeth
    GestureCorrection.HIDE_TEETH -> R.string.player_feedback_hide_teeth
}
