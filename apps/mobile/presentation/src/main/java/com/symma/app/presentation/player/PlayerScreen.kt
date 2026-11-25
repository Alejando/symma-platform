package com.symma.app.presentation.player

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.hilt.navigation.compose.hiltViewModel
import com.symma.app.presentation.components.camera.CameraPreview
import com.symma.app.presentation.components.camera.CameraPermissionWrapper
import com.symma.app.presentation.components.camera.FaceMeshOverlay
import com.symma.app.presentation.components.camera.KeepScreenOn
import com.symma.app.presentation.components.feedback.FeedbackCue
import com.symma.app.presentation.components.feedback.rememberFeedbackPlayer
import kotlinx.coroutines.delay

private const val COMPLETION_CELEBRATION_MS = 4_000L

@Composable
fun PlayerScreen(
    onNavigateBack: () -> Unit,
    onNavigateToSummary: (routineId: String, duration: Long, sessionId: String) -> Unit,
    viewModel: PlayerViewModel = hiltViewModel()
) {
    val uiState by viewModel.uiState.collectAsState()
    val faceResult by viewModel.faceResult.collectAsState()
    val gestureProgress by viewModel.gestureProgress.collectAsState()
    val liveSymmetry by viewModel.liveSymmetry.collectAsState()
    val gestureCorrection by viewModel.gestureCorrection.collectAsState()
    
    // FaceMesh visibility toggles
    var isMeshVisible by remember { mutableStateOf(true) }
    var showMeshPoints by remember { mutableStateOf(false) }
    
    KeepScreenOn()

    val feedbackPlayer = rememberFeedbackPlayer()
    LaunchedEffect(feedbackPlayer) {
        viewModel.events.collect { event -> feedbackPlayer.play(event.feedbackCue()) }
    }

    var hasLeftForSummary by remember { mutableStateOf(false) }
    val showSummary: (PlayerUiState.Completed) -> Unit = { state ->
        if (!hasLeftForSummary) {
            hasLeftForSummary = true
            onNavigateToSummary(state.routineId, state.totalTimeSeconds, state.sessionId)
        }
    }

    LaunchedEffect(uiState) {
        val state = uiState
        if (state is PlayerUiState.Completed) {
            delay(COMPLETION_CELEBRATION_MS)
            showSummary(state)
        }
    }

    // Wrap the entire screen content in permission handling
    CameraPermissionWrapper {
        Box(modifier = Modifier.fillMaxSize()) {
            // Layer 0: Camera Preview (Background)
            CameraPreview(
                modifier = Modifier.fillMaxSize(),
                landmarkerListener = viewModel
            )
            
            // Layer 1: Face Mesh Overlay (togglable)
            if (isMeshVisible) {
                FaceMeshOverlay(
                    result = faceResult,
                    modifier = Modifier.fillMaxSize(),
                    showPoints = showMeshPoints
                )
            }
            
            // Layer 2: UI Overlay
            PlayerOverlay(
                state = uiState,
                gestureProgress = gestureProgress,
                liveSymmetry = liveSymmetry,
                gestureCorrection = gestureCorrection,
                isMeshVisible = isMeshVisible,
                showMeshPoints = showMeshPoints,
                onToggleMesh = { isMeshVisible = !isMeshVisible },
                onToggleMeshPoints = { showMeshPoints = !showMeshPoints },
                onPause = viewModel::pause,
                onResume = viewModel::resume,
                onSkip = viewModel::skip,
                onClose = onNavigateBack,
                onShowSummary = showSummary
            )
        }
    }
}

internal fun PlayerEvent.feedbackCue(): FeedbackCue = when (this) {
    PlayerEvent.PlayTick -> FeedbackCue.COUNTDOWN_TICK
    PlayerEvent.PlayDing -> FeedbackCue.REP_COMPLETED
    PlayerEvent.PlaySuccess -> FeedbackCue.SESSION_COMPLETED
}
