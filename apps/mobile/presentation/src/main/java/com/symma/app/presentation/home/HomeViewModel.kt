package com.symma.app.presentation.home

import androidx.annotation.StringRes
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.symma.app.R
import com.symma.app.domain.model.Routine
import com.symma.app.domain.repository.RoutineRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

sealed class HomeUiState {
    data object Loading : HomeUiState()
    data class Content(val routine: Routine) : HomeUiState()
    data object Empty : HomeUiState()
    data class Error(@StringRes val messageRes: Int) : HomeUiState()
}

@HiltViewModel
class HomeViewModel @Inject constructor(
    private val routineRepository: RoutineRepository
) : ViewModel() {

    private val _isRefreshing = MutableStateFlow(true)
    private val _errorMessageRes = MutableStateFlow<Int?>(null)
    private val _lastSyncedAt = MutableStateFlow<Long?>(null)
    val lastSyncedAt: StateFlow<Long?> = _lastSyncedAt.asStateFlow()
    private val _isSyncing = MutableStateFlow(false)
    val isSyncing: StateFlow<Boolean> = _isSyncing.asStateFlow()

    val uiState: StateFlow<HomeUiState> = combine(
        routineRepository.getRoutineFlow(),
        _isRefreshing,
        _errorMessageRes
    ) { routine, isRefreshing, error ->
        when {
            routine != null -> HomeUiState.Content(routine)
            isRefreshing -> HomeUiState.Loading
            error != null -> HomeUiState.Error(error)
            else -> HomeUiState.Empty
        }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = HomeUiState.Loading
    )

    init {
        refreshRoutine()
    }

    fun refreshRoutine() {
        viewModelScope.launch {
            _isRefreshing.value = true
            _isSyncing.value = true
            _errorMessageRes.value = null

            routineRepository.refreshRoutine()
                .onSuccess {
                    _lastSyncedAt.value = System.currentTimeMillis()
                }
                .onFailure {
                    _errorMessageRes.value = R.string.home_sync_error_desc
                }

            _isRefreshing.value = false
            _isSyncing.value = false
        }
    }

    fun syncRoutine() {
        viewModelScope.launch {
            _isSyncing.value = true
            _errorMessageRes.value = null

            routineRepository.refreshRoutine()
                .onSuccess {
                    _lastSyncedAt.value = System.currentTimeMillis()
                }
                .onFailure {
                    _errorMessageRes.value = R.string.home_sync_error_desc
                }

            _isSyncing.value = false
        }
    }
}
