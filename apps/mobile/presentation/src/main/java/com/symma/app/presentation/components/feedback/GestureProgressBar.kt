package com.symma.app.presentation.components.feedback

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.symma.app.R
import com.symma.app.domain.logic.SymmetryLevel
import kotlin.math.roundToInt

/** Length shows how close the gesture is to its calibrated target; colour and label show the left/right symmetry. */
@Composable
fun GestureProgressBar(
    progressPercent: Float,
    symmetryPercent: Float?,
    modifier: Modifier = Modifier
) {
    val animatedProgress by animateFloatAsState(
        targetValue = (progressPercent / 100f).coerceIn(0f, 1f),
        animationSpec = tween(durationMillis = 300, easing = FastOutSlowInEasing),
        label = "ProgressAnimation"
    )
    val animatedColor by animateColorAsState(
        targetValue = symmetryColor(symmetryPercent),
        animationSpec = tween(durationMillis = 300),
        label = "ColorAnimation"
    )
    val symmetryLevel = symmetryPercent?.let(SymmetryLevel::of)
    val levelLabel = symmetryLevel?.let { stringResource(it.labelRes()) }
    val description = if (symmetryPercent != null && levelLabel != null) {
        stringResource(
            R.string.player_gesture_progress_with_symmetry_description,
            progressPercent.roundToInt(),
            levelLabel,
            symmetryPercent.roundToInt()
        )
    } else {
        stringResource(R.string.player_gesture_progress_description, progressPercent.roundToInt())
    }

    Column(
        modifier = modifier.clearAndSetSemantics { contentDescription = description },
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        LinearProgressIndicator(
            progress = { animatedProgress },
            modifier = Modifier
                .fillMaxWidth()
                .height(12.dp)
                .clip(RoundedCornerShape(8.dp)),
            color = animatedColor,
            trackColor = Color.LightGray.copy(alpha = 0.3f),
        )
        if (symmetryPercent != null && levelLabel != null) {
            Text(
                text = stringResource(R.string.player_symmetry_label, levelLabel, symmetryPercent.roundToInt()),
                style = MaterialTheme.typography.labelLarge,
                color = animatedColor,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.padding(top = 4.dp)
            )
        }
    }
}

@Preview
@Composable
fun PreviewGestureProgressBar() {
    Column {
        GestureProgressBar(progressPercent = 90f, symmetryPercent = 92f)
        GestureProgressBar(progressPercent = 65f, symmetryPercent = 64f)
        GestureProgressBar(progressPercent = 80f, symmetryPercent = 30f)
        GestureProgressBar(progressPercent = 20f, symmetryPercent = null)
    }
}
