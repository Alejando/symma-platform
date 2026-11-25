package com.symma.app.core.di

import android.app.Application
import android.util.Log
import androidx.biometric.BiometricManager
import com.symma.app.core.security.DeviceUnlockAvailability
import com.symma.app.core.security.EncryptedPreferences
import com.symma.app.core.security.OfflinePinVerifier
import com.symma.app.core.security.deviceUnlockAvailability
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

private const val TAG = "SecurityModule"
private const val OFFLINE_AUTH_PREFERENCES_FILE = "secure_offline_auth"
private const val OFFLINE_AUTH_KEY_ALIAS = "symma_offline_auth_key"

@Module
@InstallIn(SingletonComponent::class)
object SecurityModule {

    /** Losing the stored hash only means the patient signs in online once more. */
    @Provides
    @Singleton
    fun provideOfflinePinVerifier(app: Application): OfflinePinVerifier {
        val preferences = try {
            EncryptedPreferences.open(app, OFFLINE_AUTH_PREFERENCES_FILE, OFFLINE_AUTH_KEY_ALIAS)
        } catch (e: Exception) {
            Log.e(TAG, "Offline unlock store unreadable, resetting it", e)
            EncryptedPreferences.delete(app, OFFLINE_AUTH_PREFERENCES_FILE, OFFLINE_AUTH_KEY_ALIAS)
            EncryptedPreferences.open(app, OFFLINE_AUTH_PREFERENCES_FILE, OFFLINE_AUTH_KEY_ALIAS)
        }
        return OfflinePinVerifier(preferences)
    }

    @Provides
    fun provideDeviceUnlockAvailability(app: Application): DeviceUnlockAvailability =
        BiometricManager.from(app).deviceUnlockAvailability()
}
