# Google Play release (Shorebird)

Play builds are Android App Bundles (AAB) signed with the **upload key**. Google
re-signs them with the app signing key it keeps (Play App Signing). Test APKs
(no upload key present) keep using `test-signing/reborn-test.jks`.

## Upload key

`android/app/build.gradle.kts` uses the upload key when `android/key.properties`
exists (or the `REBORN_UPLOAD_*` environment variables are set):

```properties
storeFile=reborn-upload.jks      # relative to android/, or an absolute path
storePassword=...
keyAlias=upload
keyPassword=...
```

The keystore and `key.properties` are git-ignored. Never commit them. The
owner's copy lives outside the repo (project files `play/upload-key/` and his
PC). If the upload key is lost, ask Google Play support for an upload key reset.

## Release with Shorebird (code push)

Shorebird builds the AAB with its own Flutter engine so later Dart-only fixes can
ship as over-the-air patches without a Play review.

Already set up: `app/shorebird.yaml` holds the Reborn app id in the owner's
Shorebird organization. Sign in with `shorebird login`, or set `SHOREBIRD_TOKEN`
to a service-account API key (console.shorebird.dev, Settings, Service accounts;
the "reborn-release" account has App manager rights).

Release 1.0.0+1 was published on 2026-12-02.

New release (needs a Play upload, bump the build number each time):

```sh
cd app
shorebird release android --flutter-version=3.50.1 -- \
  --build-number=<n> \
  --dart-define=API_BASE_URL=https://reborn-api-wpd5.onrender.com \
  --dart-define=WEB_BASE_URL=https://reborn-web-8xy4.onrender.com
# -> build/app/outputs/bundle/release/app-release.aab  (upload to Play)
```

Patch (Dart code only, same dart-defines as the release it patches):

```sh
shorebird patch android --release-version=<version+build> -- \
  --dart-define=API_BASE_URL=... --dart-define=WEB_BASE_URL=...
```

Anything that changes Android code, plugins, permissions, assets in the
manifest or the Flutter version needs a new release instead of a patch.

Without Shorebird: `flutter build appbundle --release` with the same flags.

## Store listing

Text, icon, feature graphic and screenshots: `app/store/google-play/`.
