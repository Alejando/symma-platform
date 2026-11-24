package com.symma.app.presentation.di

import com.symma.app.presentation.components.camera.FrameEncoder
import com.symma.app.presentation.components.camera.UnmirroredJpegEncoder
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent

@Module
@InstallIn(SingletonComponent::class)
object CameraModule {

    @Provides
    fun provideFrameEncoder(): FrameEncoder = UnmirroredJpegEncoder
}
