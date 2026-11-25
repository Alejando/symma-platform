package com.symma.app.presentation.components.camera

import com.google.mediapipe.tasks.components.containers.Category
import com.google.mediapipe.tasks.components.containers.NormalizedLandmark
import com.symma.app.domain.logic.CalibrationUtils
import com.symma.app.domain.logic.FacePoint
import com.symma.app.domain.model.FaceBox
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class MediaPipeFaceMappingTest {

    @Test
    fun `blendshape scores are looked up by category name`() {
        val blendshapes = listOf(
            Category.create(0.4f, 0, "mouthSmileLeft", "mouthSmileLeft"),
            Category.create(0.6f, 1, "mouthSmileRight", "mouthSmileRight")
        ).toBlendshapes()

        assertEquals(0.4f, blendshapes.score("mouthSmileLeft"), 0f)
        assertEquals(0.6f, blendshapes.score("mouthSmileRight"), 0f)
    }

    @Test
    fun `an empty blendshape result scores every gesture as zero`() {
        val blendshapes = emptyList<Category>().toBlendshapes()

        assertEquals(0f, blendshapes.score("jawOpen"), 0f)
    }

    @Test
    fun `landmarks are scaled to pixels of the analyzed frame`() {
        val face = listOf(NormalizedLandmark.create(0.5f, 0.25f, 0.1f)).toFacePoints(imageWidth = 640, imageHeight = 480)

        assertEquals(listOf(FacePoint(320f, 120f, 64f)), face)
    }

    @Test
    fun `no landmarks give no face and no bounding box`() {
        val face = emptyList<NormalizedLandmark>().toFacePoints(imageWidth = 640, imageHeight = 480)

        assertTrue(face.isEmpty())
        assertNull(CalibrationUtils.getFaceBoundingBox(face))
    }

    @Test
    fun `the bounding box spans the outermost landmarks in pixels`() {
        val face = listOf(
            NormalizedLandmark.create(0.25f, 0.25f, 0f),
            NormalizedLandmark.create(0.75f, 0.65f, 0f)
        ).toFacePoints(imageWidth = 1000, imageHeight = 1000)

        assertEquals(FaceBox(250f, 250f, 750f, 650f), CalibrationUtils.getFaceBoundingBox(face))
    }
}
