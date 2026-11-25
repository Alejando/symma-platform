package com.symma.app.presentation.player

import androidx.lifecycle.SavedStateHandle
import app.cash.turbine.test
import com.google.mediapipe.tasks.components.containers.Category
import com.google.mediapipe.tasks.vision.facelandmarker.FaceLandmarkerResult
import com.symma.app.MainDispatcherRule
import com.symma.app.domain.logic.HeadRotationMatrices
import com.symma.app.presentation.components.camera.FaceLandmarkerHelper
import com.symma.app.domain.model.CalibrationBaseline
import com.symma.app.domain.model.Exercise
import com.symma.app.domain.model.ExerciseResult
import com.symma.app.domain.model.ExerciseType
import com.symma.app.domain.model.Routine
import com.symma.app.domain.model.RoutineItem
import com.symma.app.domain.repository.CalibrationRepository
import com.symma.app.domain.repository.RoutineRepository
import com.symma.app.domain.usecase.SaveAndSyncSessionUseCase
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.every
import io.mockk.mockk
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import java.util.Optional

@OptIn(ExperimentalCoroutinesApi::class)
class PlayerViewModelTest {

    // Use StandardTestDispatcher for precise time control
    private val testDispatcher = StandardTestDispatcher()

    @get:Rule
    val mainDispatcherRule = MainDispatcherRule(testDispatcher)

    private lateinit var routineRepository: RoutineRepository
    private lateinit var calibrationRepository: CalibrationRepository
    private lateinit var saveAndSyncSessionUseCase: SaveAndSyncSessionUseCase
    private lateinit var bestAttemptSnapshots: BestAttemptSnapshots
    private lateinit var routineFlow: MutableStateFlow<Routine?>
    private lateinit var savedStateHandle: SavedStateHandle
    private lateinit var viewModel: PlayerViewModel

    @Before
    fun setup() {
        routineFlow = MutableStateFlow(null)
        routineRepository = mockk()
        calibrationRepository = mockk()
        saveAndSyncSessionUseCase = mockk(relaxed = true)
        bestAttemptSnapshots = mockk(relaxed = true)
        every { routineRepository.getRoutineFlow() } returns routineFlow
        every { calibrationRepository.getBaseline() } returns CalibrationBaseline()
        savedStateHandle = SavedStateHandle()
    }

    private fun createIsometricRoutine(
        reps: Int = 2,
        holdSeconds: Int = 3,
        engageThreshold: Float? = null,
        releaseThreshold: Float? = null
    ): Routine {
        return Routine(
            id = "routine-isometric",
            name = "Isometric Routine",
            startDate = "2024-01-01",
            endDate = null,
            status = "active",
            items = listOf(
                RoutineItem(
                    id = "item-iso",
                    orderIndex = 0,
                    targetRepetitions = reps,
                    targetSets = 1,
                    holdTimeSeconds = holdSeconds,
                    restBetweenSetsSeconds = 0,
                    exercise = Exercise("ex-iso", "Smile Hold", "smile", "Hold smile", "isometric", "smile", null, null, null),
                    engageThreshold = engageThreshold,
                    releaseThreshold = releaseThreshold
                )
            )
        )
    }

    private fun createIsotonicRoutine(
        reps: Int = 2,
        engageThreshold: Float? = null,
        releaseThreshold: Float? = null
    ): Routine {
        return Routine(
            id = "routine-isotonic",
            name = "Isotonic Routine",
            startDate = "2024-01-01",
            endDate = null,
            status = "active",
            items = listOf(
                RoutineItem(
                    id = "item-tonic",
                    orderIndex = 0,
                    targetRepetitions = reps,
                    targetSets = 1,
                    holdTimeSeconds = 0,
                    restBetweenSetsSeconds = 0,
                    exercise = Exercise("ex-tonic", "Smile Pulse", "smile", "Pulse smile", "isotonic", "smile", null, null, null),
                    engageThreshold = engageThreshold,
                    releaseThreshold = releaseThreshold
                )
            )
        )
    }

    private fun createTestRoutine(): Routine {
        return Routine(
            id = "routine-1",
            name = "Test Routine",
            startDate = "2024-01-01",
            endDate = null,
            status = "active",
            items = listOf(
                RoutineItem(
                    id = "item-1",
                    orderIndex = 0,
                    targetRepetitions = 2,
                    targetSets = 1,
                    holdTimeSeconds = 3,
                    restBetweenSetsSeconds = 5,
                    exercise = Exercise("ex-1", "Exercise 1", "ex1", "Desc", "type", "cat", null, null, null)
                ),
                RoutineItem(
                    id = "item-2",
                    orderIndex = 1,
                    targetRepetitions = 1, // Only 1 rep for second exercise
                    targetSets = 1,
                    holdTimeSeconds = 2,
                    restBetweenSetsSeconds = 0,
                    exercise = Exercise("ex-2", "Exercise 2", "ex2", "Desc", "type", "cat", null, null, null)
                )
            )
        )
    }

    @Test
    fun `Verify Initial State starts in GetReady`() = runTest(testDispatcher) {
        // Given
        routineFlow.value = createTestRoutine()

        // When
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)

        // Then
        viewModel.uiState.test {
            assertEquals(PlayerUiState.Loading, awaitItem())
            
            // Allow coroutine to launch and emit GetReady
            testDispatcher.scheduler.runCurrent()
            
            val state = awaitItem()
            assertTrue("Expected GetReady state", state is PlayerUiState.GetReady)
            assertEquals(5, (state as PlayerUiState.GetReady).countdownSeconds)
        }
    }

    @Test
    fun `Verify Countdown transitions from GetReady to Exercise`() = runTest(testDispatcher) {
        // Given
        routineFlow.value = createTestRoutine()
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent() // Process Loading -> GetReady

        // When/Then
        viewModel.uiState.test {
            // Already in GetReady(5)
            val initialState = awaitItem()
            assertTrue(initialState is PlayerUiState.GetReady)

            // Advance 5 seconds (GetReady count down)
            advanceTimeBy(5000)
            
            // Must transition to Exercise
            // Note: Since we use ensureAllEventsConsumed check or just look for the state
            // The flow might emit intermediate integer updates (4,3,2,1).
            // We want to verify it eventually hits Exercise.
            
            // Advance small buffer for state transition
            advanceTimeBy(100)
            
            val state = expectMostRecentItem()
            assertTrue("Expected Exercise state after countdown", state is PlayerUiState.Exercise)
            val exerciseState = state as PlayerUiState.Exercise
            assertEquals("Exercise 1", exerciseState.exerciseName)
            assertEquals(3, exerciseState.timeLeft) // Hold time from test routine
        }
    }

    @Test
    fun `Verify Exercise state has correct initial rep count`() = runTest(testDispatcher) {
        // Given
        routineFlow.value = createTestRoutine()
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent() // Loading -> GetReady
        advanceTimeBy(5500) // Skip GetReady (5s)

        viewModel.uiState.test {
            // Should be in Exercise 1, Rep 1
            val startState = expectMostRecentItem() as PlayerUiState.Exercise
            assertEquals(1, startState.currentRep)
            assertEquals(2, startState.totalReps)
            assertEquals(3, startState.holdTimeLeft) // Hold time from test routine
        }
    }

    @Test
    fun `Verify Completed state has correct structure`() = runTest(testDispatcher) {
        // Test that Completed state can be created with expected values
        val completedState = PlayerUiState.Completed(
            routineId = "test-routine",
            totalExercises = 5,
            totalTimeSeconds = 120L
        )
        
        assertEquals("test-routine", completedState.routineId)
        assertEquals(5, completedState.totalExercises)
        assertEquals(120L, completedState.totalTimeSeconds)
    }

    // ==================== RFC-031: Clinical State Machine Tests ====================

    private fun createMultiSetRoutine(): Routine {
        return Routine(
            id = "routine-multiset",
            name = "Multi-Set Routine",
            startDate = "2024-01-01",
            endDate = null,
            status = "active",
            items = listOf(
                RoutineItem(
                    id = "item-1",
                    orderIndex = 0,
                    targetRepetitions = 2,
                    targetSets = 2,
                    holdTimeSeconds = 3,
                    restBetweenSetsSeconds = 5,
                    exercise = Exercise("ex-1", "Eyes Close", "eyes", "Close eyes tightly", "isometric", "eyes", null, null, null)
                )
            )
        )
    }

    @Test
    fun `RFC-031 - Exercise state includes Set tracking`() = runTest(testDispatcher) {
        // Given
        routineFlow.value = createMultiSetRoutine()
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100) // Skip GetReady

        viewModel.uiState.test {
            val state = expectMostRecentItem()
            assertTrue("Expected Exercise state", state is PlayerUiState.Exercise)
            
            val exerciseState = state as PlayerUiState.Exercise
            assertEquals("Should start at Set 1", 1, exerciseState.currentSet)
            assertEquals("Should have 2 total sets", 2, exerciseState.totalSets)
            assertEquals("Should start at Rep 1", 1, exerciseState.currentRep)
            assertEquals("Should have 2 total reps", 2, exerciseState.totalReps)
            assertTrue("Should be isometric", exerciseState.isIsometric)
        }
    }

    @Test
    fun `RFC-031 - processFrame updates isTargetReached when score reaches 1`() = runTest(testDispatcher) {
        // Given
        routineFlow.value = createMultiSetRoutine()
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100) // Skip GetReady

        viewModel.uiState.test {
            val initialState = expectMostRecentItem() as PlayerUiState.Exercise
            assertEquals(3, initialState.holdTimeLeft)
            assertEquals(false, initialState.isTargetReached)

            // Simulate frame with score >= 1.0 (target reached)
            viewModel.processFrame(1.0f)
            
            val afterFrame = expectMostRecentItem() as PlayerUiState.Exercise
            assertTrue("Target should be reached after score 1.0", afterFrame.isTargetReached)
        }
    }

    @Test
    fun `RFC-031 - isTargetReached becomes false when score drops below 1`() = runTest(testDispatcher) {
        // Given
        routineFlow.value = createMultiSetRoutine()
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100)

        viewModel.uiState.test {
            // First reach target
            viewModel.processFrame(1.0f)
            val reachedState = expectMostRecentItem() as PlayerUiState.Exercise
            assertTrue("Target should be reached", reachedState.isTargetReached)
            
            // Then lose target
            advanceTimeBy(100)
            viewModel.processFrame(0.5f)
            
            val lostState = expectMostRecentItem() as PlayerUiState.Exercise
            assertEquals("Target should be lost when score drops", false, lostState.isTargetReached)
        }
    }

    @Test
    fun `RFC-031 - Exercise state has correct initial values for multi-set routine`() = runTest(testDispatcher) {
        // Given
        routineFlow.value = createMultiSetRoutine()
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100)

        viewModel.uiState.test {
            val state = expectMostRecentItem() as PlayerUiState.Exercise
            
            assertEquals("Should start at Set 1", 1, state.currentSet)
            assertEquals("Should have 2 total sets", 2, state.totalSets)
            assertEquals("Should start at Rep 1", 1, state.currentRep)
            assertEquals("Should have 2 total reps per set", 2, state.totalReps)
            assertEquals("Hold time should be 3 seconds", 3, state.holdTimeLeft)
            assertEquals("Hold time total should be 3 seconds", 3, state.holdTimeTotal)
            assertTrue("Should be isometric exercise", state.isIsometric)
            assertEquals("Should not be paused", false, state.isPaused)
        }
    }

    @Test
    fun `RFC-031 - Initial state has isTargetReached false`() = runTest(testDispatcher) {
        // Given
        routineFlow.value = createMultiSetRoutine()
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100)

        viewModel.uiState.test {
            val state = expectMostRecentItem() as PlayerUiState.Exercise
            assertEquals("Initial state should not have target reached", false, state.isTargetReached)
        }
    }

    @Test
    fun `RFC-031 - Rest state shows set info when isSetRest is true`() = runTest(testDispatcher) {
        // This tests that Rest state properly tracks set information
        // We verify the data class structure
        val restState = PlayerUiState.Rest(
            timeLeft = 5,
            nextExerciseName = "Test Exercise - Set 2",
            currentSet = 1,
            totalSets = 3,
            isSetRest = true
        )
        
        assertEquals(5, restState.timeLeft)
        assertEquals("Test Exercise - Set 2", restState.nextExerciseName)
        assertEquals(1, restState.currentSet)
        assertEquals(3, restState.totalSets)
        assertTrue(restState.isSetRest)
    }

    @Test
    fun `rest between sets carries the plain exercise name so the screen localizes the set label`() = runTest(testDispatcher) {
        routineFlow.value = createMultiSetRoutine()
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100)

        var ts = 1000L
        repeat(2) {
            repeat(60) { ts += 60; viewModel.processFrame(1.0f, ts) }
            repeat(3) { ts += 60; viewModel.processFrame(0.0f, ts) }
        }
        testDispatcher.scheduler.runCurrent()

        val rest = viewModel.uiState.value as PlayerUiState.Rest
        assertEquals("Eyes Close", rest.nextExerciseName)
        assertTrue(rest.isSetRest)
        assertEquals(1, rest.currentSet)
    }

    private fun createStrictIsometricRoutine() = Routine(
        id = "routine-strict",
        name = "Strict Routine",
        startDate = "2024-01-01",
        endDate = null,
        status = "active",
        items = listOf(
            RoutineItem(
                id = "item-strict",
                orderIndex = 0,
                targetRepetitions = 2,
                targetSets = 1,
                holdTimeSeconds = 2,
                restBetweenSetsSeconds = 0,
                strictMode = true,
                exercise = Exercise("ex-strict", "Smile Hold", "smile", "Hold smile", "ISOMETRIC", "CORE", "SMILE", null, null)
            )
        )
    )

    private fun startStrictExercise() {
        routineFlow.value = createStrictIsometricRoutine()
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        testDispatcher.scheduler.advanceTimeBy(5100)
    }

    @Test
    fun `strict mode tolerates a single-frame dip below the threshold`() = runTest(testDispatcher) {
        startStrictExercise()
        var ts = 1000L

        repeat(21) { ts += 60; viewModel.processFrame(1.0f, ts) }
        ts += 60; viewModel.processFrame(0.0f, ts)
        repeat(15) { ts += 60; viewModel.processFrame(1.0f, ts) }

        assertEquals(2, (viewModel.uiState.value as PlayerUiState.Exercise).currentRep)
    }

    @Test
    fun `strict mode resets the hold when the target is lost beyond the grace period`() = runTest(testDispatcher) {
        startStrictExercise()
        var ts = 1000L

        repeat(21) { ts += 60; viewModel.processFrame(1.0f, ts) }
        repeat(10) { ts += 60; viewModel.processFrame(0.0f, ts) }
        repeat(15) { ts += 60; viewModel.processFrame(1.0f, ts) }

        assertEquals(1, (viewModel.uiState.value as PlayerUiState.Exercise).currentRep)
    }

    private fun eyesClosedResult(): FaceLandmarkerHelper.ResultBundle {
        val blendshapes = listOf(
            Category.create(1.0f, 0, "eyeBlinkLeft", "eyeBlinkLeft"),
            Category.create(1.0f, 0, "eyeBlinkRight", "eyeBlinkRight")
        )
        val result = mockk<FaceLandmarkerResult> {
            every { faceBlendshapes() } returns Optional.of(listOf(blendshapes))
            every { faceLandmarks() } returns emptyList()
            every { facialTransformationMatrixes() } returns Optional.empty()
        }
        return FaceLandmarkerHelper.ResultBundle(result, inferenceTime = 10, inputImageHeight = 480, inputImageWidth = 640)
    }

    // ==================== Per-exercise metrics sent with the session ====================

    private fun isometricSmileRoutine() = Routine(
        id = "routine-smile",
        name = "Smile",
        startDate = "2024-01-01",
        endDate = null,
        status = "ACTIVE",
        items = listOf(
            RoutineItem(
                id = "item-smile",
                orderIndex = 0,
                targetRepetitions = 1,
                targetSets = 1,
                holdTimeSeconds = 1,
                restBetweenSetsSeconds = 0,
                exercise = Exercise("ex-smile", "Smile Hold", "smile", "Hold smile", "ISOMETRIC", "CORE", "SMILE", null, null)
            )
        )
    )

    /** Mouth corners in pixels of a 640x480 frame; the left corner can be pulled further out than the right. */
    private fun smileFrame(
        smileBlendshape: Float,
        leftCornerExtraPx: Float = 0f,
        frame: android.graphics.Bitmap? = null,
        headPitchDegrees: Float = 0f
    ): FaceLandmarkerHelper.ResultBundle {
        val width = 640f
        val height = 480f
        val pixels = MutableList(478) { floatArrayOf(320f, 300f, 0f) }
        pixels[0] = floatArrayOf(320f, 400f, -20f)
        pixels[61] = floatArrayOf(260f, 420f, 10f)
        pixels[291] = floatArrayOf(380f + leftCornerExtraPx, 420f - leftCornerExtraPx, 10f)
        pixels[33] = floatArrayOf(210f, 250f, 20f)
        pixels[263] = floatArrayOf(430f, 250f, 20f)
        val landmarks = pixels.map { (x, y, z) ->
            com.google.mediapipe.tasks.components.containers.NormalizedLandmark.create(x / width, y / height, z / width)
        }
        val blendshapes = listOf(
            Category.create(smileBlendshape, 0, "mouthSmileLeft", "mouthSmileLeft"),
            Category.create(smileBlendshape, 0, "mouthSmileRight", "mouthSmileRight")
        )
        val result = mockk<FaceLandmarkerResult> {
            every { faceBlendshapes() } returns Optional.of(listOf(blendshapes))
            every { faceLandmarks() } returns listOf(landmarks)
            every { facialTransformationMatrixes() } returns Optional.of(listOf(HeadRotationMatrices.rotation(pitchDegrees = headPitchDegrees)))
        }
        return FaceLandmarkerHelper.ResultBundle(result, inferenceTime = 10, inputImageHeight = 480, inputImageWidth = 640, frame = frame)
    }

    private fun completeSmileHold(firstFrame: FaceLandmarkerHelper.ResultBundle): ExerciseResult {
        routineFlow.value = isometricSmileRoutine()
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        testDispatcher.scheduler.advanceTimeBy(5100)

        viewModel.onResults(firstFrame)
        testDispatcher.scheduler.runCurrent()
        var ts = 1_000L
        repeat(20) { ts += 60; viewModel.processFrame(1.0f, ts) }
        testDispatcher.scheduler.runCurrent()

        val items = io.mockk.slot<List<ExerciseResult>>()
        coVerify { saveAndSyncSessionUseCase(any(), "routine-smile", any(), any(), any(), any(), capture(items), any()) }
        return items.captured.single()
    }

    @Test
    fun `a symmetric smile is reported as symmetric alongside accuracy and hold`() = runTest(testDispatcher) {
        val item = completeSmileHold(smileFrame(smileBlendshape = 0.6f))

        assertEquals(100f, item.symmetryScore!!, 0.01f)
        assertEquals(100f, item.averageAccuracy!!, 0.01f)
        assertEquals(1.0f, item.averageHoldSeconds!!, 0.1f)
    }

    @Test
    fun `a one-sided smile lowers the symmetry score but not the accuracy`() = runTest(testDispatcher) {
        val item = completeSmileHold(smileFrame(smileBlendshape = 0.6f, leftCornerExtraPx = 40f))

        assertTrue("symmetry was ${item.symmetryScore}", item.symmetryScore!! < 70f)
        assertEquals(100f, item.averageAccuracy!!, 0.01f)
    }

    @Test
    fun `a resting face is not sampled for symmetry`() = runTest(testDispatcher) {
        val item = completeSmileHold(smileFrame(smileBlendshape = 0.05f))

        assertEquals(null, item.symmetryScore)
    }

    private fun startSmileHold() {
        routineFlow.value = isometricSmileRoutine().let { routine ->
            routine.copy(items = routine.items.map { it.copy(targetRepetitions = 5, holdTimeSeconds = 30) })
        }
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        testDispatcher.scheduler.advanceTimeBy(5100)
        testDispatcher.scheduler.runCurrent()
    }

    private fun showFrame(frame: FaceLandmarkerHelper.ResultBundle) {
        viewModel.onResults(frame)
        testDispatcher.scheduler.runCurrent()
    }

    @Test
    fun `live symmetry of a symmetric smile is high`() = runTest(testDispatcher) {
        startSmileHold()

        showFrame(smileFrame(smileBlendshape = 0.6f))

        assertEquals(100f, viewModel.liveSymmetry.value!!, 0.01f)
    }

    @Test
    fun `live symmetry of a one-sided smile is low`() = runTest(testDispatcher) {
        startSmileHold()

        repeat(8) { showFrame(smileFrame(smileBlendshape = 0.6f, leftCornerExtraPx = 80f)) }

        assertTrue("symmetry was ${viewModel.liveSymmetry.value}", viewModel.liveSymmetry.value!! < 50f)
    }

    @Test
    fun `a single asymmetric frame does not flip a steady live symmetry`() = runTest(testDispatcher) {
        startSmileHold()
        repeat(8) { showFrame(smileFrame(smileBlendshape = 0.6f)) }

        showFrame(smileFrame(smileBlendshape = 0.6f, leftCornerExtraPx = 80f))

        assertTrue("symmetry was ${viewModel.liveSymmetry.value}", viewModel.liveSymmetry.value!! >= 80f)
    }

    @Test
    fun `live symmetry is cleared when the patient relaxes the gesture`() = runTest(testDispatcher) {
        startSmileHold()
        showFrame(smileFrame(smileBlendshape = 0.6f))

        showFrame(smileFrame(smileBlendshape = 0.05f))

        assertEquals(null, viewModel.liveSymmetry.value)
    }

    @Test
    fun `isotonic exercises report no hold time`() = runTest(testDispatcher) {
        routineFlow.value = createIsotonicRoutine(reps = 1)
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100)

        viewModel.processFrame(0.3f, 1_000L)
        viewModel.processFrame(1.0f, 1_060L)
        testDispatcher.scheduler.runCurrent()

        val items = io.mockk.slot<List<ExerciseResult>>()
        coVerify { saveAndSyncSessionUseCase(any(), any(), any(), any(), any(), any(), capture(items), any()) }
        assertEquals(null, items.captured.single().averageHoldSeconds)
    }

    @Test
    fun `landmarker results from the MediaPipe thread are applied on the main dispatcher`() = runTest(testDispatcher) {
        routineFlow.value = createMultiSetRoutine()
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100)

        val mediaPipeThread = Thread { viewModel.onResults(eyesClosedResult()) }
        mediaPipeThread.start()
        mediaPipeThread.join()

        assertFalse((viewModel.uiState.value as PlayerUiState.Exercise).isTargetReached)

        testDispatcher.scheduler.runCurrent()

        assertTrue((viewModel.uiState.value as PlayerUiState.Exercise).isTargetReached)
    }

    @Test
    fun `completed session hands the stored session id to the summary`() = runTest(testDispatcher) {
        routineFlow.value = createIsotonicRoutine(reps = 1)
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100)

        viewModel.processFrame(0.3f, 1_000L)
        viewModel.processFrame(1.0f, 1_060L)
        testDispatcher.scheduler.runCurrent()

        val completed = viewModel.uiState.value as PlayerUiState.Completed
        assertTrue(completed.sessionId.isNotBlank())
        coVerify { saveAndSyncSessionUseCase(completed.sessionId, "routine-isotonic", any(), any(), any(), any(), any(), any()) }
    }

    @Test
    fun `Verify completedSets and completedReps in UI state`() = runTest(testDispatcher) {
        // Given
        routineFlow.value = createTestRoutine()
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100) // Skip GetReady

        viewModel.uiState.test {
            val state = expectMostRecentItem() as PlayerUiState.Exercise
            assertEquals("Should have 0 completed sets", 0, state.completedSets)
            assertEquals("Should have 0 completed reps", 0, state.completedReps)
            assertEquals(1, state.currentSet)
            assertEquals(1, state.currentRep)
        }
    }

    // ==================== US1: Release-gating tests ====================

    @Test
    fun `US1 - Isometric rep does not count next rep while gesture is held after completion`() = runTest(testDispatcher) {
        // Given
        routineFlow.value = createIsometricRoutine(reps = 2, holdSeconds = 1)
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100) // Skip GetReady

        val initial = viewModel.uiState.value as PlayerUiState.Exercise
        assertEquals(1, initial.currentRep)

        // Complete first rep: inject virtual timestamps so hold-time accumulates deterministically.
        // 20 frames × 60ms = 1200ms > 1000ms holdTarget → rep completes.
        var ts = 1000L
        repeat(20) {
            ts += 60
            viewModel.processFrame(1.0f, ts)
        }

        // After rep completes, startCurrentExercise emits state with awaitingRelease = true.
        // Keep gesture active — processFrame hits release gate and returns early.
        repeat(5) {
            ts += 60
            viewModel.processFrame(1.0f, ts)
        }

        val afterHold = viewModel.uiState.value
        assertTrue(
            "Expected Exercise state after rep completion, got: $afterHold",
            afterHold is PlayerUiState.Exercise
        )
        assertTrue(
            "awaitingRelease must be true while gesture is held after rep completion",
            (afterHold as PlayerUiState.Exercise).awaitingRelease
        )
    }

    @Test
    fun `US1 - Isometric next rep starts after release and re-engage`() = runTest(testDispatcher) {
        // Given
        routineFlow.value = createIsometricRoutine(reps = 2, holdSeconds = 1)
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100)

        var ts = 1000L

        // Complete first rep
        repeat(20) { ts += 60; viewModel.processFrame(1.0f, ts) }

        // Release gesture (score below release threshold 0.75)
        repeat(5) { ts += 60; viewModel.processFrame(0.3f, ts) }

        // Re-engage for second rep (hold time accumulates for rep 2)
        repeat(5) { ts += 60; viewModel.processFrame(1.0f, ts) }

        val state = viewModel.uiState.value
        if (state is PlayerUiState.Exercise) {
            assertFalse("awaitingRelease must be false after release", state.awaitingRelease)
        }
    }

    @Test
    fun `US1 - Isotonic rep does not count next rep while gesture is held after completion`() = runTest(testDispatcher) {
        // Given
        routineFlow.value = createIsotonicRoutine(reps = 2)
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100)

        // Trigger first rep: rising edge (0 -> 1)
        advanceTimeBy(60)
        viewModel.processFrame(0.3f)
        advanceTimeBy(60)
        viewModel.processFrame(1.0f) // rep 1 completes here

        // Keep gesture active — must NOT trigger rep 2
        repeat(5) {
            advanceTimeBy(60)
            viewModel.processFrame(1.0f)
        }

        val state = viewModel.uiState.value
        assertTrue(
            "Expected Exercise state, got: $state",
            state is PlayerUiState.Exercise
        )
        assertTrue(
            "awaitingRelease must be true for isotonic while gesture is held after rep",
            (state as PlayerUiState.Exercise).awaitingRelease
        )
    }

    @Test
    fun `US1 - Isotonic next rep counts after release and re-engage`() = runTest(testDispatcher) {
        // Given
        routineFlow.value = createIsotonicRoutine(reps = 2)
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100)

        // Trigger first rep
        advanceTimeBy(60)
        viewModel.processFrame(0.3f)
        advanceTimeBy(60)
        viewModel.processFrame(1.0f)

        // Release
        repeat(3) {
            advanceTimeBy(60)
            viewModel.processFrame(0.2f)
        }

        // Re-engage
        advanceTimeBy(60)
        viewModel.processFrame(0.3f)
        advanceTimeBy(60)
        viewModel.processFrame(1.0f)

        val state = viewModel.uiState.value
        if (state is PlayerUiState.Exercise) {
            assertFalse("awaitingRelease must be false after release+re-engage", state.awaitingRelease)
        }
    }

    @Test
    fun `US1 - Jitter near release threshold does not cause false release`() = runTest(testDispatcher) {
        // Given: score oscillates between 0.76 and 0.80 (above release threshold 0.75)
        routineFlow.value = createIsometricRoutine(reps = 2, holdSeconds = 1)
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100)

        var ts = 1000L

        // Complete first rep
        repeat(20) { ts += 60; viewModel.processFrame(1.0f, ts) }

        // Jitter above release threshold — should NOT release
        repeat(10) { i ->
            ts += 60
            viewModel.processFrame(if (i % 2 == 0) 0.76f else 0.80f, ts)
        }

        val state = viewModel.uiState.value
        assertTrue(
            "Expected Exercise state during jitter, got: $state",
            state is PlayerUiState.Exercise
        )
        assertTrue(
            "awaitingRelease must remain true when score stays above release threshold",
            (state as PlayerUiState.Exercise).awaitingRelease
        )
    }

    // ==================== Facing the camera ====================

    @Test
    fun `a tilted face is not scored and is asked to face the camera`() = runTest(testDispatcher) {
        startSmileHold()

        showFrame(smileFrame(smileBlendshape = 0.9f, headPitchDegrees = -15f))

        assertTrue(currentExercise().isHeadTurnedAway)
        assertFalse(currentExercise().isTargetReached)
        assertEquals(0f, viewModel.gestureProgress.value, 0f)
        assertEquals(null, viewModel.liveSymmetry.value)
    }

    @Test
    fun `facing the camera again clears the warning`() = runTest(testDispatcher) {
        startSmileHold()
        showFrame(smileFrame(smileBlendshape = 0.9f, headPitchDegrees = -15f))

        showFrame(smileFrame(smileBlendshape = 0.9f, headPitchDegrees = 5f))

        assertFalse(currentExercise().isHeadTurnedAway)
        assertTrue(currentExercise().isTargetReached)
    }

    @Test
    fun `the hold pauses while the head is turned away and is not credited afterwards`() = runTest(testDispatcher) {
        startPlayer(createIsometricRoutine(reps = 2, holdSeconds = 3))
        var ts = 1_000L
        repeat(21) { ts += 60; viewModel.processFrame(1.0f, ts) }
        val heldBefore = currentExercise().holdTimeLeft

        repeat(40) { ts += 60; viewModel.onHeadTurnedAway(ts) }
        ts += 60; viewModel.processFrame(1.0f, ts)

        assertEquals(heldBefore, currentExercise().holdTimeLeft)
        assertEquals(1, currentExercise().currentRep)
    }

    // ==================== Timed exercises (MANUAL, RELAXATION) ====================

    private fun timedRoutine(type: String = "MANUAL", reps: Int = 2, holdSeconds: Int = 3) = Routine(
        id = "routine-timed",
        name = "Timed",
        startDate = "2024-01-01",
        endDate = null,
        status = "ACTIVE",
        items = listOf(
            RoutineItem(
                id = "item-timed",
                orderIndex = 0,
                targetRepetitions = reps,
                targetSets = 1,
                holdTimeSeconds = holdSeconds,
                restBetweenSetsSeconds = 0,
                exercise = Exercise("ex-timed", "Eye Massage", "eye_massage", "Massage around the eyes", type, "COOLDOWN", "EYES", null, null)
            )
        )
    )

    @Test
    fun `a manual exercise counts each rep when its countdown ends`() = runTest(testDispatcher) {
        startPlayer(timedRoutine(reps = 2, holdSeconds = 3))

        val firstRep = currentExercise()
        assertTrue(firstRep.isTimed)
        assertEquals(3, firstRep.holdTimeLeft)
        assertEquals(0, firstRep.completedReps)

        advanceTimeBy(3_100)

        assertEquals(1, currentExercise().completedReps)
        assertEquals(2, currentExercise().currentRep)
    }

    @Test
    fun `a relaxation exercise finishes by time and reports no accuracy`() = runTest(testDispatcher) {
        startPlayer(timedRoutine(type = "RELAXATION", reps = 2, holdSeconds = 2))

        advanceTimeBy(4_100)

        val items = io.mockk.slot<List<ExerciseResult>>()
        coVerify { saveAndSyncSessionUseCase(any(), "routine-timed", any(), any(), any(), any(), capture(items), any()) }
        val result = items.captured.single()
        assertEquals(2, result.repsCompleted)
        assertEquals(null, result.averageAccuracy)
    }

    @Test
    fun `camera frames do not drive a timed exercise`() = runTest(testDispatcher) {
        startPlayer(timedRoutine(reps = 2, holdSeconds = 3))

        showFrame(eyesClosedResult())
        advanceTimeBy(1_000)

        assertEquals(0, currentExercise().completedReps)
        assertEquals(0f, viewModel.gestureProgress.value, 0f)
    }

    @Test
    fun `a paused timed exercise holds its countdown`() = runTest(testDispatcher) {
        startPlayer(timedRoutine(reps = 1, holdSeconds = 3))

        viewModel.pause()
        advanceTimeBy(10_000)

        assertEquals(0, currentExercise().completedReps)
        assertTrue(currentExercise().isPaused)

        viewModel.resume()
        advanceTimeBy(3_100)

        assertTrue(viewModel.uiState.value is PlayerUiState.Completed)
    }

    private fun timedItem(id: String, name: String, sets: Int = 1, restSeconds: Int = 5) = RoutineItem(
        id = id,
        orderIndex = 0,
        targetRepetitions = 1,
        targetSets = sets,
        holdTimeSeconds = 2,
        restBetweenSetsSeconds = restSeconds,
        exercise = Exercise("ex-$id", name, id, "Follow the instruction", "MANUAL", "CORE", "EYES", null, null)
    )

    private fun routineOf(vararg items: RoutineItem) = Routine(
        id = "routine-rest",
        name = "Rest",
        startDate = "2024-01-01",
        endDate = null,
        status = "ACTIVE",
        items = items.toList()
    )

    @Test
    fun `skipping the rest between exercises starts the next exercise`() = runTest(testDispatcher) {
        startPlayer(routineOf(timedItem("first", "Eye Massage"), timedItem("second", "Cheek Massage")))
        advanceTimeBy(2_100)
        assertTrue(viewModel.uiState.value is PlayerUiState.Rest)

        viewModel.skip()
        testDispatcher.scheduler.runCurrent()

        assertEquals("Cheek Massage", currentExercise().exerciseName)
    }

    @Test
    fun `skipping the rest between exercises keeps the next exercise's result`() = runTest(testDispatcher) {
        startPlayer(routineOf(timedItem("first", "Eye Massage"), timedItem("second", "Cheek Massage", restSeconds = 0)))
        advanceTimeBy(2_100)

        viewModel.skip()
        advanceTimeBy(2_100)

        val items = io.mockk.slot<List<ExerciseResult>>()
        coVerify { saveAndSyncSessionUseCase(any(), "routine-rest", any(), any(), any(), any(), capture(items), any()) }
        assertEquals(listOf(1, 1), items.captured.map { it.repsCompleted })
    }

    @Test
    fun `skipping the rest between sets starts the next set of the same exercise`() = runTest(testDispatcher) {
        startPlayer(routineOf(timedItem("first", "Eye Massage", sets = 2), timedItem("second", "Cheek Massage")))
        advanceTimeBy(2_100)
        assertTrue((viewModel.uiState.value as PlayerUiState.Rest).isSetRest)

        viewModel.skip()
        testDispatcher.scheduler.runCurrent()

        assertEquals("Eye Massage", currentExercise().exerciseName)
        assertEquals(2, currentExercise().currentSet)
    }

    @Test
    fun `a timed rep without hold time runs for the default duration`() = runTest(testDispatcher) {
        startPlayer(timedRoutine(reps = 2, holdSeconds = 0))

        assertEquals(5, currentExercise().holdTimeLeft)
    }

    // ==================== SYM-039: Per-item thresholds ====================

    private fun startPlayer(routine: Routine) {
        routineFlow.value = routine
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        testDispatcher.scheduler.advanceTimeBy(5100)
        testDispatcher.scheduler.runCurrent()
    }

    private fun currentExercise() = viewModel.uiState.value as PlayerUiState.Exercise

    @Test
    fun `an isotonic item with a lower engage threshold counts a rep the default would not`() = runTest(testDispatcher) {
        startPlayer(createIsotonicRoutine(reps = 2, engageThreshold = 0.6f, releaseThreshold = 0.3f))

        viewModel.processFrame(0.2f, 1_000L)
        viewModel.processFrame(0.7f, 1_060L)

        assertEquals(2, currentExercise().currentRep)
        assertTrue(currentExercise().awaitingRelease)
    }

    @Test
    fun `an isotonic item without thresholds does not count a score below the default engage threshold`() = runTest(testDispatcher) {
        startPlayer(createIsotonicRoutine(reps = 2))

        viewModel.processFrame(0.2f, 1_000L)
        viewModel.processFrame(0.75f, 1_060L)

        assertEquals(1, currentExercise().currentRep)
        assertFalse(currentExercise().isTargetReached)
    }

    @Test
    fun `an isotonic item with a lower release threshold keeps waiting where the default would release`() = runTest(testDispatcher) {
        startPlayer(createIsotonicRoutine(reps = 3, engageThreshold = 1.0f, releaseThreshold = 0.4f))

        viewModel.processFrame(0.2f, 1_000L)
        viewModel.processFrame(1.0f, 1_060L)
        viewModel.processFrame(0.5f, 1_120L)

        assertTrue(currentExercise().awaitingRelease)

        viewModel.processFrame(0.3f, 1_180L)

        assertFalse(currentExercise().awaitingRelease)
    }

    @Test
    fun `an isometric item holds with its own engage threshold`() = runTest(testDispatcher) {
        startPlayer(createIsometricRoutine(reps = 2, holdSeconds = 1, engageThreshold = 0.8f, releaseThreshold = 0.5f))

        var timestamp = 1_000L
        repeat(20) { timestamp += 60; viewModel.processFrame(0.85f, timestamp) }

        assertEquals(2, currentExercise().currentRep)
        assertTrue(currentExercise().awaitingRelease)
    }

    @Test
    fun `an isometric item without thresholds does not hold below the default engage threshold`() = runTest(testDispatcher) {
        startPlayer(createIsometricRoutine(reps = 2, holdSeconds = 1))

        var timestamp = 1_000L
        repeat(20) { timestamp += 60; viewModel.processFrame(0.75f, timestamp) }

        assertEquals(1, currentExercise().currentRep)
        assertEquals(1, currentExercise().holdTimeLeft)
    }

    // ==================== US2: Rep completion sound tests ====================

    @Test
    fun `US2 - PlayDing is emitted exactly once when isometric rep completes`() = runTest(testDispatcher) {
        // Given: 1 rep, 1s hold.
        routineFlow.value = createIsometricRoutine(reps = 1, holdSeconds = 1)
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100) // Skip GetReady
        testDispatcher.scheduler.runCurrent()

        viewModel.events.test {
            var ts = 1000L
            // Hold gesture for 1 second using virtual timestamps
            repeat(20) { ts += 60; viewModel.processFrame(1.0f, ts) }
            testDispatcher.scheduler.runCurrent()

            // First event after rep completion must be PlayDing
            val first = awaitItem()
            assertEquals("PlayDing must be emitted on rep completion", PlayerEvent.PlayDing, first)
            cancelAndConsumeRemainingEvents()
        }
    }

    @Test
    fun `US2 - No PlayDing emitted while rep is in progress`() = runTest(testDispatcher) {
        // Given: hold requires 3s, we only inject ~1s worth of virtual time
        routineFlow.value = createIsometricRoutine(reps = 1, holdSeconds = 3)
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100)
        testDispatcher.scheduler.runCurrent()

        viewModel.events.test {
            var ts = 1000L
            // 15 frames × 60ms = 900ms < 3000ms required — rep must NOT complete
            repeat(15) { ts += 60; viewModel.processFrame(1.0f, ts) }
            testDispatcher.scheduler.runCurrent()

            val emitted = cancelAndConsumeRemainingEvents()
            val dingCount = emitted.count { it is app.cash.turbine.Event.Item && it.value == PlayerEvent.PlayDing }
            assertEquals("No PlayDing should be emitted while rep is still in progress", 0, dingCount)
        }
    }

    @Test
    fun `Verify calibration reloads on startSession`() = runTest(testDispatcher) {
        // Given
        val initialBaseline = CalibrationBaseline(mouthSmileMax = 0.5f)
        every { calibrationRepository.getBaseline() } returns initialBaseline
        routineFlow.value = createTestRoutine()
        
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        
        // Then - modify repository response
        val newBaseline = CalibrationBaseline(mouthSmileMax = 0.9f)
        every { calibrationRepository.getBaseline() } returns newBaseline
        
        // When - restart session
        viewModel.restart()
        testDispatcher.scheduler.runCurrent()
        
        // Verification would be indirect via logging or if we exposed baseline, 
        // but this ensures the call is made
        // In a real unit test we would verify the repository call count
        // 1. Property init
        // 2. loadRoutine -> startSession
        // 3. restart -> startSession
        io.mockk.verify(exactly = 3) { calibrationRepository.getBaseline() }
    }

    @Test
    fun `the session carries the calibration it was scored with`() = runTest(testDispatcher) {
        val savedCalibration = CalibrationBaseline(mouthSmileMax = 0.42f, capturedAtMillis = 1_700_000_000_000L)
        every { calibrationRepository.getBaseline() } returns savedCalibration
        routineFlow.value = createIsotonicRoutine(reps = 1)
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100)

        viewModel.processFrame(0.3f, 1_000L)
        viewModel.processFrame(1.0f, 1_060L)
        testDispatcher.scheduler.runCurrent()

        coVerify { saveAndSyncSessionUseCase(any(), any(), any(), any(), any(), any(), any(), savedCalibration) }
    }

    @Test
    fun `a patient who never calibrated sends no calibration`() = runTest(testDispatcher) {
        every { calibrationRepository.getBaseline() } returns null
        routineFlow.value = createIsotonicRoutine(reps = 1)
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        advanceTimeBy(5100)

        viewModel.processFrame(0.3f, 1_000L)
        viewModel.processFrame(1.0f, 1_060L)
        testDispatcher.scheduler.runCurrent()

        coVerify { saveAndSyncSessionUseCase(any(), any(), any(), any(), any(), any(), any(), null) }
    }

    @Test
    fun `the best attempt of each exercise is stored and referenced by its session item`() = runTest(testDispatcher) {
        val bestFrame = mockk<android.graphics.Bitmap>()
        io.mockk.coEvery { bestAttemptSnapshots.persist(bestFrame) } returns "best.jpg.enc"

        val item = completeSmileHold(smileFrame(smileBlendshape = 0.6f, frame = bestFrame))

        assertEquals("best.jpg.enc", item.snapshotReference)
    }

    @Test
    fun `a resting face is never stored as a best attempt`() = runTest(testDispatcher) {
        val restingFrame = mockk<android.graphics.Bitmap>()

        val item = completeSmileHold(smileFrame(smileBlendshape = 0.05f, frame = restingFrame))

        assertEquals(null, item.snapshotReference)
        coVerify(exactly = 0) { bestAttemptSnapshots.persist(any()) }
    }

    // ==================== RNF-010: frames without a face and model errors ====================

    private fun startMultiSetExercise() {
        routineFlow.value = createMultiSetRoutine()
        viewModel = PlayerViewModel(routineRepository, calibrationRepository, saveAndSyncSessionUseCase, bestAttemptSnapshots, savedStateHandle)
        testDispatcher.scheduler.runCurrent()
        testDispatcher.scheduler.advanceTimeBy(5100)
    }

    private fun resultWithoutFace(
        blendshapes: Optional<List<List<Category>>> = Optional.of(emptyList())
    ): FaceLandmarkerHelper.ResultBundle {
        val result = mockk<FaceLandmarkerResult> {
            every { faceBlendshapes() } returns blendshapes
            every { faceLandmarks() } returns emptyList()
            every { facialTransformationMatrixes() } returns Optional.empty()
        }
        return FaceLandmarkerHelper.ResultBundle(result, inferenceTime = 10, inputImageHeight = 480, inputImageWidth = 640)
    }

    @Test
    fun `a frame where MediaPipe found no face leaves the exercise untouched`() = runTest(testDispatcher) {
        startMultiSetExercise()
        val stateBefore = viewModel.uiState.value

        viewModel.onResults(resultWithoutFace())
        testDispatcher.scheduler.runCurrent()

        assertEquals(stateBefore, viewModel.uiState.value)
        assertEquals(0f, viewModel.gestureProgress.value, 0f)
    }

    @Test
    fun `a frame without blendshapes leaves the exercise untouched`() = runTest(testDispatcher) {
        startMultiSetExercise()
        val stateBefore = viewModel.uiState.value

        viewModel.onResults(resultWithoutFace(blendshapes = Optional.empty()))
        testDispatcher.scheduler.runCurrent()

        assertEquals(stateBefore, viewModel.uiState.value)
        assertEquals(0f, viewModel.gestureProgress.value, 0f)
    }

    @Test
    fun `losing the face keeps the last valid exercise state`() = runTest(testDispatcher) {
        startMultiSetExercise()
        viewModel.onResults(eyesClosedResult())
        testDispatcher.scheduler.runCurrent()
        val lastValidState = viewModel.uiState.value

        viewModel.onResults(resultWithoutFace())
        testDispatcher.scheduler.runCurrent()

        assertEquals(lastValidState, viewModel.uiState.value)
        assertTrue((viewModel.uiState.value as PlayerUiState.Exercise).isTargetReached)
        assertEquals(1f, viewModel.gestureProgress.value, 0.01f)
    }

    @Test
    fun `a model error keeps the last valid exercise state`() = runTest(testDispatcher) {
        startMultiSetExercise()
        viewModel.onResults(eyesClosedResult())
        testDispatcher.scheduler.runCurrent()
        val lastValidState = viewModel.uiState.value

        viewModel.onError("Face Landmarker failed", FaceLandmarkerHelper.GPU_ERROR)
        testDispatcher.scheduler.runCurrent()

        assertEquals(lastValidState, viewModel.uiState.value)
        assertEquals(1f, viewModel.gestureProgress.value, 0.01f)
    }

    @Test
    fun `the exercise keeps scoring after a model error`() = runTest(testDispatcher) {
        startMultiSetExercise()
        viewModel.onError("Face Landmarker failed", FaceLandmarkerHelper.OTHER_ERROR)

        viewModel.onResults(eyesClosedResult())
        testDispatcher.scheduler.runCurrent()

        assertTrue((viewModel.uiState.value as PlayerUiState.Exercise).isTargetReached)
    }
}
