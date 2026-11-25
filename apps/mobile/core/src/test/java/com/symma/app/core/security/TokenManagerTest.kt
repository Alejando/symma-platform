package com.symma.app.core.security

import android.content.Context
import android.content.SharedPreferences
import androidx.test.core.app.ApplicationProvider
import io.mockk.every
import io.mockk.mockk
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.security.KeyStoreException

@RunWith(RobolectricTestRunner::class)
@Config(manifest = Config.NONE)
class TokenManagerTest {

    private val context = ApplicationProvider.getApplicationContext<Context>()

    private val preferences: SharedPreferences = context.getSharedPreferences("token-test", Context.MODE_PRIVATE)

    private fun tokenManager(
        openPreferences: () -> SharedPreferences = { preferences },
        clearCorruptedStore: () -> Unit = {}
    ) = TokenManager(openPreferences, clearCorruptedStore)

    @Test
    fun `a saved token is read back`() {
        val tokenManager = tokenManager()

        tokenManager.saveToken("jwt-token")

        assertEquals("jwt-token", tokenManager.getToken())
        assertTrue(tokenManager.hasToken())
    }

    @Test
    fun `the token survives a new instance over the same store`() {
        tokenManager().saveToken("jwt-token")

        assertEquals("jwt-token", tokenManager().getToken())
    }

    @Test
    fun `without a saved token there is no session`() {
        val tokenManager = tokenManager()

        assertNull(tokenManager.getToken())
        assertFalse(tokenManager.hasToken())
    }

    @Test
    fun `clearing the token signs the patient out`() {
        val tokenManager = tokenManager()
        tokenManager.saveToken("jwt-token")

        tokenManager.clearToken()

        assertNull(tokenManager.getToken())
        assertFalse(tokenManager.hasToken())
    }

    @Test
    fun `a newer token replaces the previous one`() {
        val tokenManager = tokenManager()

        tokenManager.saveToken("first-token")
        tokenManager.saveToken("second-token")

        assertEquals("second-token", tokenManager.getToken())
    }

    @Test
    fun `the encrypted store is opened only once`() {
        var openCount = 0
        val tokenManager = tokenManager(openPreferences = { openCount++; preferences })

        tokenManager.saveToken("jwt-token")
        tokenManager.getToken()
        tokenManager.clearToken()

        assertEquals(1, openCount)
    }

    @Test
    fun `a corrupted keystore is cleared and the store opened again`() {
        var openAttempts = 0
        var clearedCorruptedStore = false
        val tokenManager = tokenManager(
            openPreferences = {
                openAttempts++
                if (openAttempts == 1) throw KeyStoreException("corrupted master key")
                preferences
            },
            clearCorruptedStore = { clearedCorruptedStore = true }
        )

        tokenManager.saveToken("jwt-token")

        assertTrue(clearedCorruptedStore)
        assertEquals(2, openAttempts)
        assertEquals("jwt-token", tokenManager.getToken())
    }

    @Test
    fun `an unreadable token is treated as signed out instead of crashing`() {
        val unreadablePreferences = mockk<SharedPreferences> {
            every { getString(any(), any()) } throws SecurityException("cannot decrypt value")
        }
        val tokenManager = tokenManager(openPreferences = { unreadablePreferences })

        assertNull(tokenManager.getToken())
        assertFalse(tokenManager.hasToken())
    }
}
