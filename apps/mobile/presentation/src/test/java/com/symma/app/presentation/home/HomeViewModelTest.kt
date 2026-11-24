package com.symma.app.presentation.home

import app.cash.turbine.test
import com.symma.app.R
import com.symma.app.domain.model.Exercise
import com.symma.app.domain.model.Routine
import com.symma.app.domain.model.RoutineItem
import com.symma.app.domain.repository.RoutineRepository
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.every
import io.mockk.mockk
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.IOException

@OptIn(ExperimentalCoroutinesApi::class)
class HomeViewModelTest {

    private val testDispatcher = UnconfinedTestDispatcher()
    private lateinit var routineRepository: RoutineRepository
    private lateinit var routineFlow: MutableStateFlow<Routine?>

    @Before
    fun setup() {
        Dispatchers.setMain(testDispatcher)
        routineFlow = MutableStateFlow(null)
        routineRepository = mockk()
        every { routineRepository.getRoutineFlow() } returns routineFlow
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    private fun createTestRoutine(): Routine {
        return Routine(
            id = "routine-1",
            name = "Daily Routine",
            startDate = "2024-01-01",
            endDate = null,
            status = "active",
            items = listOf(
                RoutineItem(
                    id = "item-1",
                    orderIndex = 0,
                    targetRepetitions = 10,
                    targetSets = 3,
                    holdTimeSeconds = 5,
                    restBetweenSetsSeconds = 30,
                    exercise = Exercise(
                        id = "ex-1",
                        name = "Smile",
                        keyName = "smile",
                        description = "Practice smiling",
                        type = "facial",
                        category = "mouth",
                        assetAnimationUrl = null,
                        assetTutorialVideoUrl = null
                    )
                )
            )
        )
    }

    @Test
    fun `init triggers refresh`() = runTest {
        // Given
        coEvery { routineRepository.refreshRoutine() } returns Result.success(Unit)

        // When
        HomeViewModel(routineRepository)

        // Then
        coVerify { routineRepository.refreshRoutine() }
    }

    @Test
    fun `uiState with routine emits content state`() = runTest {
        // Given
        coEvery { routineRepository.refreshRoutine() } returns Result.success(Unit)
        routineFlow.value = createTestRoutine()

        // When
        val viewModel = HomeViewModel(routineRepository)

        // Then
        viewModel.uiState.test {
            val state = awaitItem()
            assertTrue("Expected Content but got $state", state is HomeUiState.Content)
            assertEquals("Daily Routine", (state as HomeUiState.Content).routine.name)
            cancelAndConsumeRemainingEvents()
        }
    }

    @Test
    fun `uiState with empty database emits empty state`() = runTest {
        // Given
        coEvery { routineRepository.refreshRoutine() } returns Result.success(Unit)
        routineFlow.value = null

        // When
        val viewModel = HomeViewModel(routineRepository)

        // Then
        viewModel.uiState.test {
            val state = awaitItem()
            assertEquals(HomeUiState.Empty, state)
            cancelAndConsumeRemainingEvents()
        }
    }

    @Test
    fun `cached routine is shown while the refresh is still running`() = runTest {
        coEvery { routineRepository.refreshRoutine() } coAnswers { awaitCancellation() }
        routineFlow.value = createTestRoutine()

        val viewModel = HomeViewModel(routineRepository)

        viewModel.uiState.test {
            val state = awaitItem()
            assertTrue("Expected Content but got $state", state is HomeUiState.Content)
            cancelAndConsumeRemainingEvents()
        }
    }

    @Test
    fun `cached routine stays visible when the server is down`() = runTest {
        coEvery { routineRepository.refreshRoutine() } returns Result.failure(IOException("Server down"))
        routineFlow.value = createTestRoutine()

        val viewModel = HomeViewModel(routineRepository)

        viewModel.uiState.test {
            val state = awaitItem()
            assertTrue("Expected Content but got $state", state is HomeUiState.Content)
            cancelAndConsumeRemainingEvents()
        }
    }

    @Test
    fun `refreshRoutine failure with empty db emits the localized sync error`() = runTest {
        // Given
        coEvery { routineRepository.refreshRoutine() } returns Result.failure(Exception("Network error"))
        routineFlow.value = null

        // When
        val viewModel = HomeViewModel(routineRepository)

        // Then
        viewModel.uiState.test {
            val state = awaitItem()
            assertTrue("Expected Error but got $state", state is HomeUiState.Error)
            assertEquals(R.string.home_sync_error_desc, (state as HomeUiState.Error).messageRes)
            cancelAndConsumeRemainingEvents()
        }
    }

    // ==================== syncRoutine ====================

    private fun syncAnswers(initialRefresh: Result<Unit>, sync: Result<Unit>) {
        coEvery { routineRepository.refreshRoutine() } returnsMany listOf(initialRefresh, sync)
    }

    @Test
    fun `syncRoutine asks the server for the active routine again`() = runTest {
        syncAnswers(Result.success(Unit), Result.success(Unit))
        val viewModel = HomeViewModel(routineRepository)

        viewModel.syncRoutine()

        coVerify(exactly = 2) { routineRepository.refreshRoutine() }
    }

    @Test
    fun `syncRoutine records when the routine was last synced`() = runTest {
        syncAnswers(Result.failure(IOException("offline")), Result.success(Unit))
        val viewModel = HomeViewModel(routineRepository)
        assertNull(viewModel.lastSyncedAt.value)

        viewModel.syncRoutine()

        assertNotNull(viewModel.lastSyncedAt.value)
        assertFalse(viewModel.isSyncing.value)
    }

    @Test
    fun `syncRoutine reports syncing only while the request is in flight`() = runTest {
        var calls = 0
        coEvery { routineRepository.refreshRoutine() } coAnswers {
            if (calls++ > 0) delay(SIMULATED_LATENCY_MS)
            Result.success(Unit)
        }
        val viewModel = HomeViewModel(routineRepository)

        viewModel.syncRoutine()
        assertTrue(viewModel.isSyncing.value)

        advanceTimeBy(SIMULATED_LATENCY_MS + 1)
        assertFalse(viewModel.isSyncing.value)
    }

    @Test
    fun `syncRoutine shows the routine written by the sync within five seconds`() = runTest {
        var calls = 0
        coEvery { routineRepository.refreshRoutine() } coAnswers {
            if (calls++ > 0) {
                delay(SIMULATED_LATENCY_MS)
                routineFlow.value = createTestRoutine()
            }
            Result.success(Unit)
        }
        val viewModel = HomeViewModel(routineRepository)
        backgroundScope.launch { viewModel.uiState.collect {} }
        runCurrent()
        assertEquals(HomeUiState.Empty, viewModel.uiState.value)
        val syncStartedAt = testScheduler.currentTime

        viewModel.syncRoutine()
        advanceUntilIdle()

        val state = viewModel.uiState.value
        assertTrue("Expected Content but got $state", state is HomeUiState.Content)
        assertTrue(testScheduler.currentTime - syncStartedAt < RNF_005_SYNC_BUDGET_MS)
    }

    @Test
    fun `syncRoutine failure keeps the cached routine visible`() = runTest {
        syncAnswers(Result.success(Unit), Result.failure(IOException("Server down")))
        routineFlow.value = createTestRoutine()
        val viewModel = HomeViewModel(routineRepository)
        val syncedAtBeforeFailure = viewModel.lastSyncedAt.value

        viewModel.syncRoutine()

        viewModel.uiState.test {
            val state = awaitItem()
            assertTrue("Expected Content but got $state", state is HomeUiState.Content)
            cancelAndConsumeRemainingEvents()
        }
        assertEquals(syncedAtBeforeFailure, viewModel.lastSyncedAt.value)
        assertFalse(viewModel.isSyncing.value)
    }

    @Test
    fun `syncRoutine failure without a cached routine shows the error`() = runTest {
        syncAnswers(Result.success(Unit), Result.failure(IOException("Server down")))
        val viewModel = HomeViewModel(routineRepository)

        viewModel.syncRoutine()

        viewModel.uiState.test {
            assertEquals(HomeUiState.Error(R.string.home_sync_error_desc), awaitItem())
            cancelAndConsumeRemainingEvents()
        }
    }

    @Test
    fun `a successful syncRoutine clears the previous error`() = runTest {
        syncAnswers(Result.failure(IOException("Server down")), Result.success(Unit))
        val viewModel = HomeViewModel(routineRepository)

        viewModel.syncRoutine()

        viewModel.uiState.test {
            assertEquals(HomeUiState.Empty, awaitItem())
            cancelAndConsumeRemainingEvents()
        }
    }

    private companion object {
        const val SIMULATED_LATENCY_MS = 100L
        const val RNF_005_SYNC_BUDGET_MS = 5_000L
    }
}
