package com.symma.app.domain.logic

import com.symma.app.domain.model.Blendshapes
import com.symma.app.domain.model.CalibrationBaseline
import com.symma.app.domain.model.MobileModule
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class StrategiesTest {

    private fun blendshapesOf(vararg scores: Pair<String, Float>) = Blendshapes(mapOf(*scores))

    // ==================== EyesStrategy Tests ====================

    @Test
    fun `EyesStrategy - perfect score when blink matches baseline`() {
        val strategy = EyesStrategy()
        val baseline = CalibrationBaseline(eyesClosedMax = 0.8f)
        
        val shapes = blendshapesOf(
            "eyeBlinkLeft" to 0.8f,
            "eyeBlinkRight" to 0.8f
        )
        
        val score = strategy.calculateScore(shapes, baseline, 1.0f)
        assertEquals(1.0f, score, 0.01f)
    }

    @Test
    fun `EyesStrategy - half score when blink is half of baseline`() {
        val strategy = EyesStrategy()
        val baseline = CalibrationBaseline(eyesClosedMax = 0.8f)
        
        val shapes = blendshapesOf(
            "eyeBlinkLeft" to 0.4f,
            "eyeBlinkRight" to 0.4f
        )
        
        val score = strategy.calculateScore(shapes, baseline, 1.0f)
        assertEquals(0.5f, score, 0.01f)
    }

    @Test
    fun `EyesStrategy - clamped to 1 when exceeding baseline`() {
        val strategy = EyesStrategy()
        val baseline = CalibrationBaseline(eyesClosedMax = 0.5f)
        
        val shapes = blendshapesOf(
            "eyeBlinkLeft" to 0.8f,
            "eyeBlinkRight" to 0.8f
        )
        
        val score = strategy.calculateScore(shapes, baseline, 1.0f)
        assertEquals(1.0f, score, 0.01f)
    }

    @Test
    fun `EyesStrategy - difficulty affects score`() {
        val strategy = EyesStrategy()
        val baseline = CalibrationBaseline(eyesClosedMax = 0.8f)
        
        val shapes = blendshapesOf(
            "eyeBlinkLeft" to 0.8f,
            "eyeBlinkRight" to 0.8f
        )
        
        val score = strategy.calculateScore(shapes, baseline, 2.0f)
        assertEquals(0.5f, score, 0.01f)
    }

    @Test
    fun `EyesStrategy - asymmetric blink averages correctly`() {
        val strategy = EyesStrategy()
        val baseline = CalibrationBaseline(eyesClosedMax = 0.8f)
        
        val shapes = blendshapesOf(
            "eyeBlinkLeft" to 0.6f,
            "eyeBlinkRight" to 0.2f
        )
        
        val score = strategy.calculateScore(shapes, baseline, 1.0f)
        assertEquals(0.5f, score, 0.01f)
    }

    // ==================== EyesInverseStrategy Tests ====================

    private val eyesOpenBaseline = CalibrationBaseline(
        eyesOpenMax = 0.35f,
        neutralOffsets = mapOf(CalibrationBaseline.KEY_EYES_OPEN to 0.60f)
    )

    private fun eyesWithBlink(blink: Float) = blendshapesOf(
        "eyeBlinkLeft" to blink,
        "eyeBlinkRight" to blink
    )

    private fun restingEyes() = eyesWithBlink(0.40f)

    @Test
    fun `EyesInverseStrategy - resting face stays below the engage threshold`() {
        val score = EyesInverseStrategy().calculateScore(restingEyes(), eyesOpenBaseline, 1.0f)

        assertTrue("Resting face scored $score", score < REP_RELEASE_THRESHOLD)
        assertEquals(0.0f, score, 0.01f)
    }

    @Test
    fun `EyesInverseStrategy - resting face without tare stays below the engage threshold`() {
        val uncalibrated = CalibrationBaseline()

        val score = EyesInverseStrategy().calculateScore(restingEyes(), uncalibrated, 1.0f)

        assertTrue("Resting face scored $score", score < REP_ENGAGE_THRESHOLD)
    }

    @Test
    fun `EyesInverseStrategy - perfect score when eyes open as wide as calibrated`() {
        val score = EyesInverseStrategy().calculateScore(eyesWithBlink(0.05f), eyesOpenBaseline, 1.0f)

        assertEquals(1.0f, score, 0.01f)
    }

    @Test
    fun `EyesInverseStrategy - partial opening gives a proportional score after tare`() {
        val score = EyesInverseStrategy().calculateScore(eyesWithBlink(0.225f), eyesOpenBaseline, 1.0f)

        assertEquals(0.5f, score, 0.01f)
    }

    @Test
    fun `EyesInverseStrategy - eyeWide alone does not count as opening the eyes`() {
        val shapes = blendshapesOf(
            "eyeBlinkLeft" to 0.40f,
            "eyeBlinkRight" to 0.40f,
            "eyeWideLeft" to 0.9f,
            "eyeWideRight" to 0.9f
        )

        val score = EyesInverseStrategy().calculateScore(shapes, eyesOpenBaseline, 1.0f)

        assertEquals(0.0f, score, 0.01f)
    }

    @Test
    fun `EyesInverseStrategy - closed eyes score zero`() {
        val score = EyesInverseStrategy().calculateScore(eyesWithBlink(1.0f), eyesOpenBaseline, 1.0f)

        assertEquals(0.0f, score, 0.01f)
    }

    @Test
    fun `EyesInverseStrategy - difficulty affects score`() {
        val shapes = eyesWithBlink(0.225f)

        val scoreEasy = EyesInverseStrategy().calculateScore(shapes, eyesOpenBaseline, 1.0f)
        val scoreHard = EyesInverseStrategy().calculateScore(shapes, eyesOpenBaseline, 2.0f)

        assertTrue("Harder difficulty should result in lower score", scoreHard < scoreEasy)
    }

    // ==================== TeethSmileStrategy Tests ====================

    private val smileBaseline = CalibrationBaseline(mouthSmileMax = 0.9f)

    private fun smileWith(corners: Float, upperLipRaise: Float) = blendshapesOf(
        "mouthSmileLeft" to corners,
        "mouthSmileRight" to corners,
        "mouthUpperUpLeft" to upperLipRaise,
        "mouthUpperUpRight" to upperLipRaise
    )

    @Test
    fun `TeethSmileStrategy - a closed-lip smile does not count as showing the teeth`() {
        val score = TeethSmileStrategy().calculateScore(smileWith(corners = 0.92f, upperLipRaise = 0.0f), smileBaseline, 1.0f)

        assertEquals(0.0f, score, 0.01f)
    }

    @Test
    fun `TeethSmileStrategy - a full smile showing the teeth scores fully`() {
        val score = TeethSmileStrategy().calculateScore(smileWith(corners = 0.97f, upperLipRaise = 0.6f), smileBaseline, 1.0f)

        assertEquals(1.0f, score, 0.01f)
    }

    @Test
    fun `TeethSmileStrategy - bared teeth without smiling score only the smile`() {
        val score = TeethSmileStrategy().calculateScore(smileWith(corners = 0.45f, upperLipRaise = 0.6f), smileBaseline, 1.0f)

        assertEquals(0.5f, score, 0.01f)
    }

    @Test
    fun `SmileStrategy - a closed-lip smile scores fully`() {
        val score = SmileStrategy().calculateScore(smileWith(corners = 0.92f, upperLipRaise = 0.0f), smileBaseline, 1.0f)

        assertEquals(1.0f, score, 0.01f)
    }

    @Test
    fun `SmileStrategy - showing the teeth does not count as a closed-lip smile`() {
        val score = SmileStrategy().calculateScore(smileWith(corners = 0.97f, upperLipRaise = 0.6f), smileBaseline, 1.0f)

        assertEquals(0.0f, score, 0.01f)
    }

    @Test
    fun `SmileStrategy - asks to hide the teeth when smiling with them`() {
        val correction = SmileStrategy().correctionFor(smileWith(corners = 0.97f, upperLipRaise = 0.6f), smileBaseline, 1.0f)

        assertEquals(GestureCorrection.HIDE_TEETH, correction)
    }

    @Test
    fun `SmileStrategy - a closed-lip smile needs no correction`() {
        val correction = SmileStrategy().correctionFor(smileWith(corners = 0.92f, upperLipRaise = 0.0f), smileBaseline, 1.0f)

        assertEquals(null, correction)
    }

    @Test
    fun `TeethSmileStrategy - asks to show the teeth when smiling with closed lips`() {
        val correction = TeethSmileStrategy().correctionFor(smileWith(corners = 0.92f, upperLipRaise = 0.0f), smileBaseline, 1.0f)

        assertEquals(GestureCorrection.SHOW_TEETH, correction)
    }

    @Test
    fun `TeethSmileStrategy - a resting face is not corrected`() {
        val correction = TeethSmileStrategy().correctionFor(smileWith(corners = 0.0f, upperLipRaise = 0.0f), smileBaseline, 1.0f)

        assertEquals(null, correction)
    }

    @Test
    fun `TeethSmileStrategy - a smile showing the teeth needs no correction`() {
        val correction = TeethSmileStrategy().correctionFor(smileWith(corners = 0.97f, upperLipRaise = 0.6f), smileBaseline, 1.0f)

        assertEquals(null, correction)
    }

    // ==================== JawStrategy Tests ====================

    private val jawBaseline = CalibrationBaseline(mouthOpenMax = 0.5f)

    @Test
    fun `JawStrategy - dropping the jaw with sealed lips does not count as opening the mouth`() {
        val shapes = blendshapesOf("jawOpen" to 0.47f, "mouthClose" to 0.47f)

        val score = JawStrategy().calculateScore(shapes, jawBaseline, 1.0f)

        assertEquals(0.0f, score, 0.01f)
    }

    @Test
    fun `JawStrategy - an open mouth scores by how far the lips part`() {
        val shapes = blendshapesOf("jawOpen" to 0.55f, "mouthClose" to 0.05f)

        val score = JawStrategy().calculateScore(shapes, jawBaseline, 1.0f)

        assertEquals(1.0f, score, 0.01f)
    }

    // ==================== Factory Tests ====================

    @Test
    fun `Factory returns EyesStrategy for EYES module`() {
        val strategy = ExerciseStrategyFactory.getStrategy(MobileModule.EYES)
        assertTrue(strategy is EyesStrategy)
    }

    @Test
    fun `Factory returns EyesInverseStrategy for EYES_INVERSE module`() {
        val strategy = ExerciseStrategyFactory.getStrategy(MobileModule.EYES_INVERSE)
        assertTrue(strategy is EyesInverseStrategy)
    }

    @Test
    fun `Factory returns EyesStrategy for eye keynames`() {
        assertTrue(ExerciseStrategyFactory.getStrategy("eyes") is EyesStrategy)
        assertTrue(ExerciseStrategyFactory.getStrategy("eye_close") is EyesStrategy)
        assertTrue(ExerciseStrategyFactory.getStrategy("blink") is EyesStrategy)
    }

    @Test
    fun `Factory returns EyesInverseStrategy for inverse eye keynames`() {
        assertTrue(ExerciseStrategyFactory.getStrategy("eyes_inverse") is EyesInverseStrategy)
        assertTrue(ExerciseStrategyFactory.getStrategy("eye_open") is EyesInverseStrategy)
        assertTrue(ExerciseStrategyFactory.getStrategy("wide_eyes") is EyesInverseStrategy)
    }

    @Test
    fun `Factory returns null for UNKNOWN module`() {
        val strategy = ExerciseStrategyFactory.getStrategy(MobileModule.UNKNOWN)
        assertEquals(null, strategy)
    }

    @Test
    fun `Factory returns correct strategies for all modules`() {
        assertTrue(ExerciseStrategyFactory.getStrategy(MobileModule.SMILE) is SmileStrategy)
        assertTrue(ExerciseStrategyFactory.getStrategy(MobileModule.SMILE_TEETH) is TeethSmileStrategy)
        assertTrue(ExerciseStrategyFactory.getStrategy(MobileModule.BROWS) is BrowsStrategy)
        assertTrue(ExerciseStrategyFactory.getStrategy(MobileModule.JAW) is JawStrategy)
        assertTrue(ExerciseStrategyFactory.getStrategy(MobileModule.KISS) is KissStrategy)
    }
}
