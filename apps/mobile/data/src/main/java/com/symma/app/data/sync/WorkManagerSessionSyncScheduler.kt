package com.symma.app.data.sync

import androidx.work.ExistingWorkPolicy
import androidx.work.WorkManager
import com.symma.app.domain.sync.SessionSyncScheduler
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class WorkManagerSessionSyncScheduler @Inject constructor(
    private val workManager: WorkManager
) : SessionSyncScheduler {

    override fun enqueue() {
        workManager.enqueueUniqueWork(SyncSessionsWorker.WORK_NAME, ExistingWorkPolicy.KEEP, SyncSessionsWorker.buildRequest())
    }

    override fun syncNow() {
        workManager.enqueueUniqueWork(SyncSessionsWorker.WORK_NAME, ExistingWorkPolicy.REPLACE, SyncSessionsWorker.buildRequest())
    }
}
