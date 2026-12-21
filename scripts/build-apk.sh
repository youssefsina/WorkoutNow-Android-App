#!/usr/bin/env bash
# Build an installable release APK locally, without an Expo account.
#
#   npm run build:apk            # arm64-v8a + armeabi-v7a (real phones and Apple-silicon emulators)
#   ABIS=x86_64 npm run build:apk  # for an x86_64 emulator on an Intel machine
#
# Needs the Android SDK (Android Studio) and a JDK. If JAVA_HOME / ANDROID_HOME are not set,
# Android Studio's bundled JDK and the default SDK location are used.
# The APK is signed with the debug key from the generated project: fine for testing and
# sideloading, not for the Play Store (use `eas build --profile production` for that).
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ -z "${JAVA_HOME:-}" ]]; then
  for c in "/Applications/Android Studio.app/Contents/jbr/Contents/Home" "$HOME/Applications/Android Studio.app/Contents/jbr/Contents/Home" "/opt/android-studio/jbr"; do
    [[ -x "$c/bin/java" ]] && export JAVA_HOME="$c" && break
  done
fi
[[ -n "${JAVA_HOME:-}" ]] || { echo "No JDK found: install Android Studio or set JAVA_HOME." >&2; exit 1; }

if [[ -z "${ANDROID_HOME:-}" ]]; then
  for c in "$HOME/Library/Android/sdk" "$HOME/Android/Sdk"; do
    [[ -d "$c" ]] && export ANDROID_HOME="$c" && break
  done
fi
[[ -n "${ANDROID_HOME:-}" ]] || { echo "No Android SDK found: install Android Studio or set ANDROID_HOME." >&2; exit 1; }

ABIS="${ABIS:-arm64-v8a,armeabi-v7a}"
echo "JDK: $JAVA_HOME"
echo "SDK: $ANDROID_HOME"
echo "ABIs: $ABIS"

# The android/ folder is generated from app.json (it is git-ignored), so regenerate it cleanly.
# Prebuild also rewrites the "android"/"ios" scripts in package.json to native builds;
# keep package.json as committed (those scripts open Expo Go).
PKG_BAK="$(mktemp)"
cp package.json "$PKG_BAK"
restore_pkg() { if [[ -f "$PKG_BAK" ]]; then cp "$PKG_BAK" package.json && rm -f "$PKG_BAK"; fi; }
trap restore_pkg EXIT # also when prebuild fails
npx expo prebuild --platform android --clean --no-install
restore_pkg
# Retries with backoff and no caching of failed DNS lookups make the long first download
# tolerant of a flaky network; fewer workers means fewer simultaneous connections.
gradle_build() {
  (cd android && ./gradlew --no-daemon --max-workers="${GRADLE_WORKERS:-3}" assembleRelease \
    -PreactNativeArchitectures="$ABIS" \
    -Dorg.gradle.internal.repository.max.retries=10 \
    -Dorg.gradle.internal.repository.initial.backoff=2000 \
    "-Dorg.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=1g -Dsun.net.inetaddr.ttl=3600 -Dsun.net.inetaddr.negative.ttl=0")
}
# The first build downloads a lot (Gradle, NDK, libraries). If a network blip breaks it,
# one retry reuses everything already downloaded and compiled.
gradle_build || { echo "Gradle failed; retrying once..." >&2; gradle_build; }

APK="android/app/build/outputs/apk/release/app-release.apk"
mkdir -p build
VERSION=$(node -p "require('./app.json').expo.version")
OUT="build/workoutnow-${VERSION}.apk"
cp "$APK" "$OUT"
echo
echo "APK: $(pwd)/$OUT ($(du -h "$OUT" | cut -f1))"
