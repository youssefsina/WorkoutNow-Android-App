#!/usr/bin/env bash
# Builds release files locally, without an Expo account, into build/.
#
#   npm run build:apk        # APK, to install directly: arm64-v8a + armeabi-v7a
#   npm run build:aab        # App Bundle, for Google Play: the same plus x86_64
#   npm run build:release    # both
#   ABIS=x86_64 npm run build:apk   # for an x86_64 emulator on an Intel machine
#
# Needs the Android SDK (Android Studio) and a JDK. If JAVA_HOME / ANDROID_HOME are not set,
# Android Studio's bundled JDK and the default SDK location are used.
#
# Signing: with your upload key when keystore.properties exists (see docs/RELEASE.md), otherwise
# with the debug key of the generated project. A debug-signed file is for testing: Google Play
# refuses it.
set -euo pipefail
cd "$(dirname "$0")/.."

[[ $# -gt 0 ]] || set -- apk
for target in "$@"; do
  [[ "$target" == apk || "$target" == aab ]] || { echo "Unknown target \"$target\": use apk and/or aab." >&2; exit 1; }
done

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

VERSION=$(node -p "require('./app.json').expo.version")
CODE=$(node -p "require('./app.json').expo.android.versionCode")
echo "Version: $VERSION ($CODE)"
echo "JDK: $JAVA_HOME"
echo "SDK: $ANDROID_HOME"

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
gradle_build() { # task, ABIs
  (cd android && ./gradlew --no-daemon --max-workers="${GRADLE_WORKERS:-3}" "$1" \
    -PreactNativeArchitectures="$2" \
    -Dorg.gradle.internal.repository.max.retries=10 \
    -Dorg.gradle.internal.repository.initial.backoff=2000 \
    "-Dorg.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=1g -Dsun.net.inetaddr.ttl=3600 -Dsun.net.inetaddr.negative.ttl=0")
}

# Who signed the file. The debug certificate of every Android project is "CN=Android Debug".
signer() {
  local owner
  owner=$("$JAVA_HOME/bin/keytool" -J-Duser.language=en -printcert -jarfile "$1" 2>/dev/null | sed -n 's/^Owner: //p' | head -1)
  if [[ -z "$owner" ]]; then # an APK without a v1 signature
    owner=$("$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)/apksigner" verify --print-certs "$1" 2>/dev/null | sed -n 's/.*certificate DN: //p' | head -1)
  fi
  case "$owner" in
    "") echo "could not be read" ;;
    *"Android Debug"*) echo "debug key (for testing, not for Google Play)" ;;
    *) echo "$owner" ;;
  esac
}

mkdir -p build
REPORT=()
for target in "$@"; do
  if [[ "$target" == apk ]]; then
    task=assembleRelease abis="${ABIS:-arm64-v8a,armeabi-v7a}" from=android/app/build/outputs/apk/release/app-release.apk
  else
    # Google Play sends each device only its own part, so x86_64 (Chromebooks) costs nobody anything.
    task=bundleRelease abis="${ABIS:-arm64-v8a,armeabi-v7a,x86_64}" from=android/app/build/outputs/bundle/release/app-release.aab
  fi
  echo "Building the $target for $abis"
  # The first build downloads a lot (Gradle, NDK, libraries). If a network blip breaks it,
  # one retry reuses everything already downloaded and compiled.
  gradle_build "$task" "$abis" || { echo "Gradle failed; retrying once..." >&2; gradle_build "$task" "$abis"; }
  out="build/workoutnow-${VERSION}.${target}"
  cp "$from" "$out"
  REPORT+=("$(pwd)/$out" "  $(wc -c <"$out" | tr -d ' ') bytes, signed with: $(signer "$out")")
done
echo
printf '%s\n' "${REPORT[@]}"
