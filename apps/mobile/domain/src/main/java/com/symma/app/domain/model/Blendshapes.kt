package com.symma.app.domain.model

class Blendshapes(private val scoresByName: Map<String, Float>) {

    fun score(name: String): Float = scoresByName[name] ?: 0f
}
