plugins {
    alias(libs.plugins.jetbrainsKotlinJvm)
    `java-test-fixtures`
}

java {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
}

kotlin {
    jvmToolchain(17)
}

dependencies {
    implementation(libs.kotlinx.coroutines.core)
    implementation(libs.javax.inject)

    testImplementation(libs.junit)
    testImplementation(libs.mockk)
    testImplementation(libs.kotlinx.coroutines.test)
}

/** Lets `./gradlew testDebugUnitTest` run every module's unit tests, this plain JVM module included. */
tasks.register("testDebugUnitTest") {
    dependsOn(tasks.named("test"))
}
