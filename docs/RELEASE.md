# Releasing WorkoutNow for Android

How to version, sign, build and check a release, and what Google Play needs. Setting up the build tools is covered in [ANDROID.md](ANDROID.md#set-up-the-tools).

> **Where this stands.** The app builds as a release APK and as an App Bundle on this repository's own scripts. Both are signed with the **debug key** until you create an upload key, so they are for testing: Google Play refuses them. The app is not ready for the Play Store until every box in the [release checklist](#release-checklist) is ticked.

- [Version](#version)
- [Signing](#signing)
- [Build](#build)
- [Check the files](#check-the-files)
- [Release checklist](#release-checklist)
- [Google Play](#google-play)

## Version

In `app.json`, for every release:

- `expo.version`, the version people see (`1.0.0`), shown at the bottom of the Me tab. Keep `version` in `package.json` equal; a test checks it.
- `expo.android.versionCode`, a whole number that must go up with every file uploaded to Google Play, and that Android uses to decide what is an update.

The test builds of the development phases were `0.1.0`, code 1. The first release is `1.0.0`, code 2, so it installs over them.

Never change `expo.android.package` (`com.workoutnow.mobile`): Android would treat the result as another app, without the user's history.

## Signing

Android only installs an update signed with the same key as the installed app. The key is therefore yours to create and keep. It is not in this repository, and nobody can recreate it for you.

**1. Create the upload key**, once, outside the project folder:

```bash
mkdir -p ~/keys
"/Applications/Android Studio.app/Contents/jbr/Contents/Home/bin/keytool" -genkeypair -v \
  -keystore ~/keys/workoutnow-upload.jks -alias upload \
  -keyalg RSA -keysize 4096 -validity 10000
```

`keytool` asks for a password and your name. Choose the password yourself, store it in a password manager, and keep a copy of the file somewhere other than this computer.

**2. Tell the build about it.** Create `keystore.properties` in the project root:

```properties
storeFile=/Users/you/keys/workoutnow-upload.jks
storePassword=…
keyAlias=upload
keyPassword=…
```

`.gitignore` covers `keystore.properties`, `*.jks`, `*.keystore` and `credentials.json`. Check with `git status` that none of them is listed before you commit.

**3. Build.** The build scripts now sign with that key and print its owner. How it works: `plugins/withReleaseSigning.js`, a config plugin, adds a signing configuration to the generated `android/app/build.gradle` which reads `keystore.properties`.

| `keystore.properties` | A release build is signed with |
| --- | --- |
| Missing | The debug key of the generated project, for testing |
| Complete | Your upload key |
| Incomplete, or the key file isn't there | Nothing: the build stops and says what is missing |

Debug builds (`npm run android:native`) always use the debug key.

**If an installed copy was signed with another key** (every test APK so far is debug-signed), Android refuses the update. Uninstalling first works, but deletes the workout history on that phone, and the app has no backup yet.

**Google Play App Signing.** For new apps, Google keeps the key that users' phones check, and your key only proves that an upload comes from you. If you lose it, Google can replace it; you can't do that for an APK you hand out yourself.

## Build

```bash
npm run build:apk       # build/workoutnow-1.0.0.apk, to install directly
npm run build:aab       # build/workoutnow-1.0.0.aab, for Google Play
npm run build:release   # both
```

[`scripts/build-android.sh`](../scripts/build-android.sh) regenerates `android/` from `app.json`, runs Gradle, copies the results to `build/` and prints their size and signer. The JavaScript is inside both files: a release needs no development server.

| | APK | App Bundle (AAB) |
| --- | --- | --- |
| For | Installing on a phone directly | Uploading to Google Play |
| Contains | `arm64-v8a`, `armeabi-v7a` | The same and `x86_64` (Chromebooks) |
| On the phone | The whole file | Google Play sends only the parts for that phone |

**With EAS instead.** `npx eas-cli login`, then `npx eas-cli build --platform android --profile production` builds an AAB in Expo's cloud. This needs a free Expo account. On the first run, EAS offers to create and keep an upload key, or takes yours (`npx eas-cli credentials`). Use one upload key for both ways of building.

**Secrets.** The app needs none. `EXPO_PUBLIC_*` variables are compiled into the app and readable by anyone. For a release, leave them unset, as they are by default: that keeps cloud sync off and the app fully local.

## Check the files

```bash
T="$ANDROID_HOME/build-tools/36.0.0"
"$T/apksigner" verify --print-certs build/workoutnow-1.0.0.apk     # who signed it
"$T/aapt2" dump badging build/workoutnow-1.0.0.apk | head -3       # ID, version, SDK levels
"$T/aapt2" dump permissions build/workoutnow-1.0.0.apk             # see ANDROID.md for what to expect
"$T/zipalign" -c -P 16 4 build/workoutnow-1.0.0.apk && echo "16 KB pages: OK"
```

To try the App Bundle as Google Play would deliver it, use [bundletool](https://developer.android.com/tools/bundletool): `build-apks --connected-device`, then `install-apks`.

## Release checklist

**Code**
- [ ] `expo.version` and `versionCode` raised, `package.json` equal
- [ ] `npm run verify` passes, `npm run doctor` passes
- [ ] If the database changed: a new migration added at the end of `src/db/migrations.ts`, none edited, and an update from the previous release tried with real data ([how migrations work](ARCHITECTURE.md#database-schema-and-migrations))
- [ ] No `EXPO_PUBLIC_*` variable set on the build machine (`ls .env*` shows only `.env.example`)

**Build**
- [ ] Upload key in place, and its backup too
- [ ] `npm run build:release` names your key as the signer
- [ ] Permissions are the ones listed in [ANDROID.md](ANDROID.md#app-configuration)
- [ ] The APK installs over the previous release and keeps the data
- [ ] The commit is tagged, for example `git tag v1.0.0`

**Phone**
- [ ] [PHONE-CHECKLIST.md](PHONE-CHECKLIST.md) done on at least one real phone

**Store**
- [ ] Everything under [Google Play](#google-play)

## Google Play

What only the owner of the Play Console account can do. Google changes these rules, so follow the links.

- [ ] **Developer account**, paid and verified.
- [ ] **Testing before production.** A personal account created after 13 November 2023 must first run a closed test with at least 12 testers for 14 days in a row ([rules](https://support.google.com/googleplay/android-developer/answer/14151465)).
- [ ] **Play App Signing** accepted with the first upload.
- [ ] **Privacy policy** at a public address. [PRIVACY.md](PRIVACY.md) is a draft that describes what the app does today. Read it, add a contact and publish it.
- [ ] **Data safety form.** What the app does: no data collected, none shared, no account. Exercise photos are downloaded from a public content network, which sees the phone's IP address, as any website does.
- [ ] **Health apps declaration, content rating, target audience, ads (none).**
- [ ] **Store listing** in English, French and Arabic: title, short and full description, a 512 × 512 icon, a 1024 × 500 feature graphic (not made yet), at least two phone screenshots. Real ones from the release build, in both themes and in all three languages, are in [`docs/store`](store) (1080 × 2400, JPEG); Google allows a long side of at most 2.3 times the short one, and these are 2.22.

What Google Play checks in the file, and where the app stands:

| Requirement | Status |
| --- | --- |
| Targets Android 16 (API 36), [required](https://developer.android.com/google/play/requirements/target-sdk) since 31 August 2026 | Yes: target 36 |
| 16 KB memory pages, [required](https://developer.android.com/guide/practices/page-sizes) for apps with native code | Yes: checked on the APK and the AAB |
| 64-bit code | Yes |
| App Bundle format | Yes: `npm run build:aab` |
| Signed with a key that is not the debug key | **Not yet**: needs your upload key |
