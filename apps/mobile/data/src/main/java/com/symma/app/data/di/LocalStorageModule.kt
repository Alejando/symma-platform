package com.symma.app.data.di

import android.app.Application
import android.content.Context
import android.content.SharedPreferences
import android.util.Log
import com.symma.app.core.di.IoDispatcher
import com.symma.app.core.security.EncryptedPreferences
import com.symma.app.data.local.calibration.LegacyCalibrationPreferences
import com.symma.app.data.local.snapshot.EncryptedSnapshotStore
import com.symma.app.data.local.snapshot.KeystoreSnapshotFileCipher
import com.symma.app.domain.repository.LocalSnapshotStore
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import kotlinx.coroutines.CoroutineDispatcher
import java.io.File
import javax.inject.Qualifier
import javax.inject.Singleton

@Qualifier
@Retention(AnnotationRetention.BINARY)
annotation class EncryptedCalibrationPreferences

private const val TAG = "LocalStorageModule"
private const val CALIBRATION_PREFERENCES_FILE = "secure_calibration"
private const val CALIBRATION_KEY_ALIAS = "symma_calibration_key"
private const val LEGACY_PREFERENCES_FILE = "symma_prefs"
private const val SNAPSHOT_DIRECTORY = "snapshots"

@Module
@InstallIn(SingletonComponent::class)
object LocalStorageModule {

    /** A calibration can be repeated by the patient, so an unreadable store is reset instead of blocking the app. */
    @Provides
    @Singleton
    @EncryptedCalibrationPreferences
    fun provideEncryptedCalibrationPreferences(app: Application): SharedPreferences =
        try {
            EncryptedPreferences.open(app, CALIBRATION_PREFERENCES_FILE, CALIBRATION_KEY_ALIAS)
        } catch (e: Exception) {
            Log.e(TAG, "Encrypted calibration store unreadable, resetting it", e)
            EncryptedPreferences.delete(app, CALIBRATION_PREFERENCES_FILE, CALIBRATION_KEY_ALIAS)
            EncryptedPreferences.open(app, CALIBRATION_PREFERENCES_FILE, CALIBRATION_KEY_ALIAS)
        }

    @Provides
    @Singleton
    fun provideLocalSnapshotStore(app: Application, @IoDispatcher ioDispatcher: CoroutineDispatcher): LocalSnapshotStore =
        EncryptedSnapshotStore(File(app.noBackupFilesDir, SNAPSHOT_DIRECTORY), KeystoreSnapshotFileCipher(app), ioDispatcher)

    @Provides
    @Singleton
    fun provideLegacyCalibrationPreferences(app: Application): LegacyCalibrationPreferences {
        val legacyFile = File(app.filesDir.parentFile, "shared_prefs/$LEGACY_PREFERENCES_FILE.xml")
        return LegacyCalibrationPreferences(
            preferences = app.getSharedPreferences(LEGACY_PREFERENCES_FILE, Context.MODE_PRIVATE),
            lastModifiedMillis = legacyFile.takeIf { it.exists() }?.lastModified()
        )
    }
}
