package com.symma.app.presentation.components.camera

import com.google.mediapipe.tasks.components.containers.Category
import com.google.mediapipe.tasks.components.containers.NormalizedLandmark
import com.symma.app.domain.logic.FacePoint
import com.symma.app.domain.logic.facePointFromNormalized
import com.symma.app.domain.model.Blendshapes

fun List<Category>.toBlendshapes(): Blendshapes =
    Blendshapes(associate { category -> category.categoryName() to category.score() })

fun List<NormalizedLandmark>.toFacePoints(imageWidth: Int, imageHeight: Int): List<FacePoint> =
    map { landmark -> facePointFromNormalized(landmark.x(), landmark.y(), landmark.z(), imageWidth, imageHeight) }
