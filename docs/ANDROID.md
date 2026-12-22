# Android: build, run and test

This guide covers running WorkoutNow on an Android emulator, building an installable APK on your own machine, and installing it on a phone. None of it needs an Expo account.

- [Set up the tools](#set-up-the-tools)
- [Run on an emulator](#run-on-an-emulator)
- [Build an APK](#build-an-apk) (releases, signing and the App Bundle: [RELEASE.md](RELEASE.md))
- [Install the APK](#install-the-apk)
- [Cloud builds with EAS (optional)](#cloud-builds-with-eas-optional)
- [App configuration](#app-configuration)
- [Tested environment](#tested-environment)
- [Known limitations](#known-limitations)
- [Troubleshooting](#troubleshooting)

## Set up the tools

1. **Node.js 22.5 or newer**, then `npm install` in the project folder.
2. **[Android Studio](https://developer.android.com/studio).** On first launch, let the setup wizard install the Android SDK, then open *Settings → Languages & Frameworks → Android SDK* and check that these are installed:
   - *SDK Platforms:* a recent Android platform (the app compiles against API 37).
   - *SDK Tools:* Android SDK Build-Tools, Android SDK Platform-Tools, Android Emulator.

   Gradle downloads the NDK and CMake by itself on the first build.
3. **A JDK.** Android Studio ships one (JetBrains Runtime), and the build script uses it automatically. To use it in your own shell:

   ```bash
   # macOS
   export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
   export ANDROID_HOME="$HOME/Library/Android/sdk"
   # Linux: JAVA_HOME=/opt/android-studio/jbr, ANDROID_HOME=$HOME/Android/Sdk
   export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
   ```

   Add these lines to `~/.zshrc` or `~/.bashrc` to keep them.

Check the setup with `adb version` and `emulator -list-avds`.

## Run on an emulator

Create a virtual device in Android Studio (*Device Manager → Create virtual device*, for example *Medium Phone* with a recent system image), then start it from Android Studio or from a terminal:

```bash
emulator -list-avds                  # e.g. Medium_Phone_API_37.0
emulator -avd Medium_Phone_API_37.0 -gpu host
adb devices                          # the emulator shows up as emulator-5554
```

Then pick one of the two ways to run the app.

**During development (Expo Go, live reload).** `npm run android` starts the dev server and opens the project in Expo Go on the emulator, installing Expo Go if needed. Changes appear as you save.

**As a real app (native build).** `npm run android:native` generates the native project, builds a debug app and installs it on the emulator. It is the closest to what users get while still connecting to the dev server. Generating the project also rewrites the `android` and `ios` scripts in `package.json` to native runs: discard that change before committing. (`npm run build:apk` puts `package.json` back by itself.) To test exactly what users get, [build the release APK](#build-an-apk) and [install it](#install-the-apk).

## Build an APK

```bash
npm run build:apk
```

The script ([`scripts/build-android.sh`](../scripts/build-android.sh)):

1. finds the JDK and Android SDK (Android Studio's defaults, or `JAVA_HOME` and `ANDROID_HOME` if set);
2. regenerates the `android/` folder from `app.json` with `expo prebuild --clean` (the folder is generated, so it is not in Git);
3. builds a release APK with Gradle, with the JavaScript bundled in, so it runs without a dev server;
4. copies it to **`build/workoutnow-<version>.apk`** (for example `build/workoutnow-1.0.0.apk`) and prints its size and who signed it.

The APK contains native code for `arm64-v8a` (every recent phone and Apple-silicon emulators) and `armeabi-v7a` (older 32-bit phones). For an x86_64 emulator on an Intel or AMD computer, build for that instead:

```bash
ABIS=x86_64 npm run build:apk
```

The first build downloads Gradle, the Android Gradle plugin, the NDK and many libraries (a few GB), and takes 10 to 20 minutes. Later builds reuse the downloads and take about 7 minutes (the `android/` folder is regenerated each time). The APK is about 57 MB.

**Signing.** Without a key of your own, the APK is signed with the debug key of the generated project. That is fine for installing on your own devices and for testers, but Google Play refuses it. [RELEASE.md](RELEASE.md#signing) explains how to create an upload key and build with it, and how to build the App Bundle (`npm run build:aab`) for Google Play.

## Install the APK

**On an emulator or a phone connected over USB:**

```bash
adb install -r build/workoutnow-1.0.0.apk
adb shell am start -n com.workoutnow.mobile/.MainActivity
```

For a phone, first turn on *Settings → About phone → tap Build number 7 times*, then *Settings → System → Developer options → USB debugging*, and accept the prompt on the phone when you plug it in. `-r` keeps the app's data when updating.

**On a phone without a cable:** copy the APK to the phone (cloud drive, email, messaging app), open it from the Files app and allow the app you opened it from to *install unknown apps* when Android asks. Play Protect may warn that it does not know the app; that is expected for an app that is not from the Play Store.

To remove the app: `adb uninstall com.workoutnow.mobile`, or long-press its icon and choose *Uninstall*.

## Cloud builds with EAS (optional)

[`eas.json`](../eas.json) defines three profiles for [EAS Build](https://docs.expo.dev/build/introduction/). EAS needs a free Expo account (`npx eas-cli login`); the local build above does not.

| Profile | Output | Use |
| --- | --- | --- |
| `development` | Debug APK | Debugging a native build from the dev server |
| `preview` | Release APK, internal distribution | Sharing a test build by link |
| `production` | Android App Bundle (`.aab`) | The Play Store |

```bash
npx eas-cli build --platform android --profile preview
# Or build the same profile on this machine, still without uploading the project:
npx eas-cli build --platform android --profile preview --local
```

The app version comes from `app.json` (`"appVersionSource": "local"`): raise `expo.version` and `expo.android.versionCode` for each release.

## App configuration

Everything Android-specific is in `app.json`; the `android/` folder is generated from it on every build, so native settings belong there (or in a config plugin), never in `android/` directly.

| Setting | Value |
| --- | --- |
| Name | WorkoutNow |
| Application ID | `com.workoutnow.mobile` |
| Version | `1.0.0` (version code 2) |
| Target / compile SDK | 36 / 37 (Expo SDK 58 defaults); minimum SDK 24 (Android 7) |
| Orientation | Portrait |
| Theme | Dark or light, chosen in the app; dark (`#0A0A0B`) at first launch and for the splash screen |
| Icon | The WorkoutNow logo, blue on white: adaptive icon from `assets/android-icon-foreground.png` and `android-icon-background.png`, with `android-icon-monochrome.png` for themed icons (Android 13+) |
| Deep link scheme | `workoutnow://` |

**Permissions.** The release APK asks for no runtime permissions. It declares only these, all granted automatically:

| Permission | Why |
| --- | --- |
| `INTERNET` | Loading exercise photos (everything else works offline) |
| `VIBRATE` | Haptics when a set is completed, when rest ends and when a cardio block changes |
| `MODIFY_AUDIO_SETTINGS` | Playing the rest-timer chime (`expo-audio`) |
| `ACCESS_NETWORK_STATE`, `WAKE_LOCK` | Declared by Media3 ExoPlayer, the Android media library behind `expo-audio` |
| `…DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` | Added by AndroidX to protect the app's own broadcast receivers |

Keeping the screen on during a workout uses a window flag, which needs no permission.

Permissions that libraries would otherwise add and the app does not use are blocked in `app.json` (`blockedPermissions`): microphone, overlay, storage and biometrics. To check the result after a build:

```bash
# use a build-tools version you have installed
"$ANDROID_HOME/build-tools/36.0.0/aapt2" dump permissions build/workoutnow-1.0.0.apk
```

## Tested environment

The release APK from `npm run build:apk` was installed and tested by hand on an emulator in December 2026.

| | |
| --- | --- |
| Emulator | Android Studio *Medium Phone* (`Medium_Phone_API_37.0`), Google Play system image, Android 17 (API 37), arm64-v8a, 1080 × 2400 at 420 dpi, gesture navigation, `-gpu host` |
| Build machine | macOS 27 on Apple silicon, Android Studio 2026.2 and its bundled JDK (OpenJDK 25), Android SDK platform 37, build tools 36.0.0, NDK 27.1, Gradle 9.4.1, Android Gradle plugin 9.2.1 |
| App | Release build (JavaScript bundled, Hermes), version 1.0.0, about 57 MB |

What was checked on the emulator:

- **Install and launch:** first launch; a cold start took 1 to 1.6 seconds after a force-stop and 3 to 4 seconds right after an install or a reboot (Android's `am start -W` timing).
- **Train:** equipment cards with photos and counts, the Home gym preset and Clear, the body map (front and back, select and unselect by tapping), quick picks, building a workout, goals, exercise count, shuffle, swap, remove, the exercise guide and its alternatives.
- **Themes:** every tab, the builder, the player, the finish sheet, the cardio plan and timer, history, exercise guides, menus, dialogs and empty states in light and dark; switching back and forth on each tab; the choice still there after a force-stop and a restart; status bar and navigation bar icons in both themes, with gestures and with three buttons.
- **Dialogs:** discarding, replacing, deleting and unfollowing, in both themes and in Arabic; the back button closes the dialog and nothing else.
- **Workout player:** moving between exercises (strip, previous, next), typing weights and reps with the number keyboard (decimals included), the previous session's numbers, completing sets, the rest timer (count-down, −15 s, +15 s, skip, end of rest), kg/lb switching, adding sets, finishing and saving.
- **Android behaviour:** the back button (steps back through the builder, closes the exercise guide, leaves the player while the workout keeps running), going to the home screen and back, force-stopping the app in the middle of a workout and reopening it (sets, numbers and the running rest timer are restored), restarting the emulator in the middle of a workout (the workout is still there), status bar and navigation bar areas, the app with Wi-Fi and mobile data turned off (building workouts and exercise guides work; photos never downloaded show a placeholder).
- **Cardio:** heart-rate fields, the five zones, the weekly target, the list of all seven sessions, plans with bike settings and body weight; the interval timer (start, pause, resume, skip, finish, keep going, save), going to the home screen and back, and force-stopping both a running and a paused session (the running one had moved on by the time that passed, the paused one had not); the saved session counted once after a relaunch.
- **Splits:** all six splits browsed, followed and switched between; the week on dates with workouts done, missed, before the start and rest days; midnight passing with the tab open; the plan after a force-stop, and in its second week across the new year (the emulator's clock was moved); a day opened with and without equipment chosen; today's workout from the card on Train to the player, saved, and shown as done; the rest-day card; stopping the plan and dismissing the card that suggests one.
- **Log:** the dashboard with 20 sessions over seven weeks (the emulator's clock was moved to log the earlier ones); picking days on the calendar and stepping through them; sessions this week, streak, volume and cardio minutes compared with the sessions; a finished strength workout and a finished cardio session counted at once, a discarded workout not counted; the history with strength and cardio details; cancelling and confirming a deletion; saving, opening and removing saved exercises; personal records; kg and lb; everything still there after a force-stop and an update of the app, and with airplane mode on.
- **Me:** the missing-information prompts, then goal, sex, age, height, weight, target weight, experience, training days and activity entered with the number keyboard, invalid entries included; daily targets compared with a calculation by hand; the recommended split changing with the preferences, followed after confirming, and shown in Splits and Train; the resting heart rate and cardio target still there in Cardio; 13 weigh-ins over 45 days, several taps on Log saving one, the point picker, deleting an entry, kg and lb; everything still there after a force-stop.
- **Updating:** version 0.1.0 (1) updated to 1.0.0 (2), with the history, profile, plan and settings kept. The App Bundle was turned into APKs with `bundletool`, installed the way Google Play would, and opened with the same data.
- **PDF report:** shared through Android's share sheet and saved to a folder (and cancelled), in English, French and Arabic, in kg and lb, with airplane mode on, and with the system font at 1.5× (the same pages). The saved files were opened on a computer to check the pages, the text and the order of Arabic numbers.
- **Languages:** English, French and Arabic, with every screen, the header and the tab bar laid out right to left in Arabic.
- **Header and tab bar:** the language menu, the source link (opens the browser, and back returns to the app), all five tabs, the back button (returns to Train), gesture and three-button navigation.
- **Screen sizes:** 411 dp wide, 320 dp wide, and the system font size at 1.5×, in French and Arabic too.
- **Stability:** themes and languages switched, and tabs and screens opened and closed, many times in a row; memory levelled off and Android's log had no crash, no "not responding" and no JavaScript error.

Not verifiable on the emulator, to check on a real phone:

- **Sounds of the rest timer and the cardio timer.** The emulator ran without audio. The chime is bundled in the APK and played through `expo-audio`; whether it is heard, and at what volume, needs a phone.
- **Vibration.** Android's vibrator service recorded the app's vibrations (a short tick when a set is completed, a longer buzz when rest ends), but how they feel needs a phone.
- **Screen staying on** during a long workout. The app sets Android's keep-screen-on flag while the workout player is open and clears it elsewhere (checked on the emulator), but the emulator never turned its screen off, even with a 15-second timeout, so the effect itself needs a phone.
- **Sending the report** to another app. The share sheet opened with the PDF; no message was sent from the emulator.
- **32-bit phones.** The `armeabi-v7a` code is in the APK but only `arm64-v8a` ran on the emulator.
- Phones with a camera cutout.

## Known limitations

- **Debug signing until you add a key.** See [RELEASE.md](RELEASE.md#signing).
- **No backup.** The history is on the phone only. Uninstalling the app, clearing its storage or changing phones loses it. Android's own backup leaves the database out.
- **Photos need a connection the first time.** The exercise library and instructions are in the app; the photos come from the free-exercise-db project online and are then cached by Android. Offline, a photo that was never shown displays a placeholder.
- **The splash screen is dark in the light theme too**, because Android shows it before the app can read the choice. The theme doesn't follow the phone's setting.
- **A workout's title keeps the language it was started in** (for example "Push"), if you change the language mid-workout.
- **Cardio cues need the app on screen.** The timer keeps the screen on and stays right in the background, but Android suspends the app there, so beeps and vibration for blocks that change while it is in the background or the screen is off may not play.
- **Cardio has no live heart rate.** The app shows the target; compare it with your watch or the machine.
- **A split day's name on a built workout keeps the language it was loaded in**, for the same reason.
- **The plan counts any strength workout** on a day as that day's workout, as the web app does.
- **The PDF sometimes takes a few seconds.** Android can destroy the hidden page `expo-print` draws the report in before it is done. The app notices and starts again, so it takes about 4 to 6 seconds instead of 1 (see [Me and the PDF report](ARCHITECTURE.md#me-and-the-pdf-report)).
- **The report is always light**, on white paper, and as long as the history: every workout is in it.
- **Calories and protein can't be typed in by hand**, as on the web. They follow from the profile.
- **Ticking a set with an empty weight records 0 kg**, although the box shows last time's weight in grey, as on the web.
- **No iOS build was made or tested.**

## Troubleshooting

- **`nodename nor servname provided` or `Could not GET … repo.maven.apache.org` during the first build.** Gradle hit a network or DNS hiccup while downloading. The build script already retries downloads with backoff and runs Gradle a second time if the first run fails; if it still fails, run `npm run build:apk` again: what was downloaded is kept.
- **`SDK location not found`.** Set `ANDROID_HOME` (see [Set up the tools](#set-up-the-tools)).
- **`INSTALL_FAILED_UPDATE_INCOMPATIBLE`.** The installed app was signed with another key (an APK from another computer, or from EAS). Uninstall it first: `adb uninstall com.workoutnow.mobile`. This deletes its workout history.
- **`INSTALL_FAILED_NO_MATCHING_ABIS`.** The APK has no native code for the device. Build with `ABIS=x86_64` for an x86_64 emulator.
- **The emulator freezes or shows "System UI isn't responding".** Start it with `-gpu host`. Software rendering (`-gpu swiftshader_indirect`) is very slow on recent system images.
- **The app crashes on launch.** Read the error with `adb logcat -s ReactNativeJS AndroidRuntime`.
