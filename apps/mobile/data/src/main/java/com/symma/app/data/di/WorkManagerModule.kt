package com.symma.app.data.di

import android.content.Context
import androidx.work.WorkManager
import com.symma.app.data.sync.WorkManagerSessionSyncScheduler
import com.symma.app.domain.sync.SessionSyncScheduler
import dagger.Binds
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object WorkManagerModule {

    @Provides
    @Singleton
    fun provideWorkManager(@ApplicationContext context: Context): WorkManager {
        return WorkManager.getInstance(context)
    }
}

@Module
@InstallIn(SingletonComponent::class)
abstract class SessionSyncModule {

    @Binds
    abstract fun bindSessionSyncScheduler(scheduler: WorkManagerSessionSyncScheduler): SessionSyncScheduler
}
