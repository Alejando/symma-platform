package com.symma.app.core.theme

import androidx.compose.ui.graphics.Color
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

class ColorContrastTest {

    @Test
    fun `text on the primary colour meets WCAG AA in both themes`() {
        assertMeetsAa(md_theme_light_onPrimary, md_theme_light_primary)
        assertMeetsAa(md_theme_dark_onPrimary, md_theme_dark_primary)
    }

    @Test
    fun `primary text on the light background meets WCAG AA`() {
        assertMeetsAa(md_theme_light_primary, md_theme_light_background)
        assertMeetsAa(md_theme_light_primary, md_theme_light_surface)
    }

    private fun assertMeetsAa(foreground: Color, background: Color) {
        val ratio = contrastRatio(foreground, background)
        assertTrue("Contrast $ratio is below 4.5:1", ratio >= WCAG_AA_NORMAL_TEXT)
    }

    private fun contrastRatio(first: Color, second: Color): Double {
        val a = relativeLuminance(first)
        val b = relativeLuminance(second)
        return (max(a, b) + 0.05) / (min(a, b) + 0.05)
    }

    private fun relativeLuminance(color: Color): Double =
        0.2126 * linear(color.red) + 0.7152 * linear(color.green) + 0.0722 * linear(color.blue)

    private fun linear(channel: Float): Double =
        if (channel <= 0.03928f) channel / 12.92 else ((channel + 0.055) / 1.055).pow(2.4)

    private companion object {
        const val WCAG_AA_NORMAL_TEXT = 4.5
    }
}
