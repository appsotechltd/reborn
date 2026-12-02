import java.util.Properties

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// Play Store upload key. Put android/key.properties (never committed) next to the
// keystore, see android/PLAY_RELEASE.md. Or set REBORN_UPLOAD_STORE_FILE,
// REBORN_UPLOAD_STORE_PASSWORD, REBORN_UPLOAD_KEY_ALIAS, REBORN_UPLOAD_KEY_PASSWORD.
val uploadProps = Properties().apply {
    val f = rootProject.file("key.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun uploadSetting(prop: String, env: String): String? =
    uploadProps.getProperty(prop) ?: System.getenv(env)
val uploadStoreFile = uploadSetting("storeFile", "REBORN_UPLOAD_STORE_FILE")

android {
    namespace = "com.appsotech.reborn"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "com.appsotech.reborn"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    signingConfigs {
        // Shared test key (see android/test-signing/README.md), so each test APK
        // installs over the last one. Not for the Play Store.
        create("test") {
            storeFile = rootProject.file("test-signing/reborn-test.jks")
            storePassword = "reborn-test"
            keyAlias = "reborn-test"
            keyPassword = "reborn-test"
        }
        if (uploadStoreFile != null) {
            create("upload") {
                storeFile = rootProject.file(uploadStoreFile)
                storePassword = uploadSetting("storePassword", "REBORN_UPLOAD_STORE_PASSWORD")
                keyAlias = uploadSetting("keyAlias", "REBORN_UPLOAD_KEY_ALIAS")
                keyPassword = uploadSetting("keyPassword", "REBORN_UPLOAD_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            // The upload key when it is present (Play Store builds), else the shared
            // test key so test APKs keep installing over each other.
            signingConfig = signingConfigs.getByName(if (uploadStoreFile != null) "upload" else "test")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}
