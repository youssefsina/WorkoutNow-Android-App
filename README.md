<p align="center">
  <img src="assets/icon.png" width="112" alt="WorkoutNow app icon" />
</p>

<h1 align="center">WorkoutNow for Android</h1>

<p align="center">
  <strong>Build a workout in three taps. Train it anywhere, even offline.</strong><br />
  No account, no ads, no subscription. Free and open source.
</p>

<p align="center">
  <img alt="Android and iOS" src="https://img.shields.io/badge/Android_·_iOS-Expo_SDK_58-0A0A0B?style=flat-square" />
  <img alt="Works offline" src="https://img.shields.io/badge/works-offline-d6fb4b?style=flat-square" />
  <img alt="English, French, Arabic" src="https://img.shields.io/badge/EN_·_FR_·_AR-0A0A0B?style=flat-square" />
  <img alt="Tests 400 passing" src="https://img.shields.io/badge/tests-400_passing-d6fb4b?style=flat-square" />
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-0A0A0B?style=flat-square" />
</p>

<p align="center">
  <a href="#try-it-on-your-phone">Try it</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#features">Features</a> ·
  <a href="#roadmap">Roadmap</a> ·
  <a href="#for-developers">For developers</a> ·
  <a href="https://workoutnow.vercel.app">Web app</a>
</p>

---

WorkoutNow is a strength and cardio companion. Tell it what equipment you have and which muscles you want to train, and it builds a complete workout from a library of **654 exercises**, with sets, reps and rest set for your goal. Then it coaches you through the session set by set, with a rest timer and your numbers from last time.

It is the native mobile version of the [WorkoutNow web app](https://workoutnow.vercel.app) ([source](https://github.com/youssefsina/WorkoutNow)), with the same workout logic, exercise library and translations. Everything runs and is stored **on your phone**, so it works in a basement gym with no signal.

> **Status: 1.0.0, being prepared for release.** All five tabs are complete, in a dark and a light theme: the three-step workout builder, the workout player, heart-rate zones, the interval timer, training plans, history, personal records, daily targets, body weight and the PDF report work end to end, and the Android release build has been tested on the Android emulator. What comes next is in the [roadmap](#roadmap). There is no Play Store release yet: you can [build and install the APK](#install-the-apk) or run it with Expo Go.

## Screenshots

<p align="center">
  <img src="docs/screenshots/1-equipment.png" width="16%" alt="Step 1: choose your equipment" />
  <img src="docs/screenshots/2-muscles.png" width="16%" alt="Step 2: tap the muscles to train on the body map" />
  <img src="docs/screenshots/3-workout.png" width="16%" alt="Step 3: the generated workout, ready to customise" />
  <img src="docs/screenshots/4-player.png" width="16%" alt="The workout player with a completed set and the rest timer" />
  <img src="docs/screenshots/5-player-arabic.png" width="16%" alt="The workout player in Arabic, laid out right to left" />
  <img src="docs/screenshots/6-cardio.png" width="16%" alt="The Cardio tab: estimated maximum heart rate and this week's minutes" />
  <br />
  <img src="docs/screenshots/7-cardio-timer.png" width="16%" alt="The cardio interval timer in a Norwegian 4×4 session" />
  <img src="docs/screenshots/8-splits.png" width="16%" alt="The Splits tab: the followed plan on this week's dates" />
  <img src="docs/screenshots/9-today.png" width="16%" alt="Today's workout from the plan on the Train tab" />
  <img src="docs/screenshots/10-log.png" width="16%" alt="The Log tab: 13 weeks of training days, this week's sessions, lifted volume and cardio minutes" />
  <img src="docs/screenshots/11-me.png" width="16%" alt="The Me tab: goal, body stats, daily calories and protein, weekly cardio and strength days" />
  <img src="docs/screenshots/12-weight.png" width="16%" alt="Body weight: the latest weigh-in, the weekly trend and the chart towards the target" />
  <br />
  <img src="docs/store/en/1-muscles.jpg" width="16%" alt="The body map in the light theme" />
  <img src="docs/store/en/4-cardio.jpg" width="16%" alt="Heart-rate zones in the light theme" />
  <img src="docs/store/en/6-log.jpg" width="16%" alt="The training log in the light theme" />
  <img src="docs/store/en/7-me.jpg" width="16%" alt="The body weight chart in the light theme" />
  <img src="docs/store/fr/1-muscles.jpg" width="16%" alt="The body map in French, in the light theme" />
  <img src="docs/store/ar/6-log.jpg" width="16%" alt="The training log in Arabic, in the light theme" />
</p>

<p align="center"><sub>Equipment · Muscles · Your workout · The workout player · The same player in Arabic · Cardio · The interval timer · Your week · Today's workout · Your training log · Goal and daily targets · Body weight. The last row shows the light theme, in English, French and Arabic. Release build on Android 17.</sub></p>

## How it works

| 1. Equipment | 2. Muscles | 3. Workout |
| --- | --- | --- |
| Pick what you have, or a preset: *No equipment*, *Home gym* or *Full gym*. Each card shows how many exercises it unlocks. | Tap muscles on a front and back body map, or use quick picks like *Push*, *Pull*, *Legs* or *Full body*. | Choose **Strength**, **Muscle** or **Endurance** and 3 to 12 exercises. Your workout is ready; press **Start**. |

## Features

### A workout built for you

- **Ten kinds of equipment:** bodyweight, dumbbells, barbell, kettlebell, cable, machines, bands, EZ bar, stability ball, bars and rings.
- **Sixteen muscle groups** on an interactive body map. Muscles you can't train with your equipment are dimmed, so every workout you build is possible.
- **Goal-based prescriptions.** Strength is heavy with low reps and long rest; Muscle is moderate load for 6–15 reps; Endurance is lighter, 15–20 reps, with short rest. Each exercise's guide also shows how many reps to keep in reserve. The ranges follow published guidance (the ACSM position stand on resistance training, Schoenfeld et al.), cited in the source code.
- **Make it yours:** shuffle the whole workout, swap any exercise for another that hits the same muscle, remove what you don't want, or browse alternatives and pick one.
- **Exercise guides:** animated photos, step-by-step instructions, primary and secondary muscles, difficulty, and a heart to save favourites.

### A workout player that keeps up

- **Set by set.** Enter weight and reps, tick the set, move on. Your numbers from last time are shown next to each set.
- **Less typing.** A weight you enter fills the sets below it, and ticking a set without reps logs your target reps.
- **Automatic rest timer** with the right rest for the exercise. Add or remove 15 seconds or skip it. It beeps for the last three seconds, which mixes with your music instead of pausing it, and vibrates when rest is over.
- **Live progress:** sets completed, total volume, elapsed time, and a strip to jump to any exercise. When an exercise is finished, the next one opens automatically.
- **Kilograms or pounds**, switchable at any time.
- **The screen stays on** while you train.
- **Personal records:** when you finish, the session is saved and any new bests are highlighted.

### Cardio by heart rate

- **Your five zones** from your age, or from a maximum you measured. Add your resting heart rate and they switch to the heart-rate reserve (Karvonen) method.
- **Seven sessions:** Zone 2, Norwegian 4×4, threshold, tempo, sprint intervals, 20/10 and recovery, each with its published source where there is one.
- **Settings for your machine**, block by block: treadmill speed and incline, bike watts, rower stroke rate and damper. They come from the ACSM metabolic equations and your fitness level, VO₂max and weight.
- **A full-screen interval timer** with the countdown, target heart rate, what comes next, beeps and vibration. Leave it, lock the phone or force-stop the app: it reopens at the right second.
- **A weekly target** based on the WHO guidelines, which you can change.

### A plan for the week

- **Six proven splits:** Full Body, Upper / Lower, Push / Pull / Legs, PPL + Upper / Lower, Chest-Back / Shoulders-Arms / Legs and a body-part split, from 3 to 6 days a week. Filter them by days and compare their weeks, muscles and goals.
- **Follow one** and the Splits tab puts it on this week's dates: what is done, what is today, when you rest. It fills itself in from the workouts you log.
- **Today's workout on the Train tab**, one tap from being built with your equipment. On rest days it says so.
- **Train any day you like.** Tap a day in any split to build it now. A missed day doesn't shift the rest of the week.

### See your progress

- **13 weeks at a glance.** A calendar with a dot per day: strength, cardio, or both. Tap a day to see what you did.
- **This week in numbers:** sessions, your streak in weeks, the volume you lifted in the last 7 days, and cardio minutes against the WHO target.
- **Your whole history,** newest first. Open a workout for every set, or a cardio session for its zones, intervals and calories. Delete one and every number is worked out again.
- **Personal records:** your best lift for each exercise with its estimated one-rep max, in kilograms or pounds.
- **Saved exercises** with photos, one tap from their guide.

### Your goal, your numbers

- **One goal for the whole app:** lose weight, build muscle, get stronger, improve endurance or stay healthy. It sets your sets and reps in Train, your weekly cardio target and your daily targets.
- **Daily calories and protein** worked out from your sex, age, height, weight and activity with published equations (Mifflin–St Jeor; protein after Morton et al.). They are estimates, not medical advice, and when something is missing the app asks for it instead of guessing.
- **The split that fits you,** from the days you can train and your experience, with the reason and one button to follow it.
- **Body weight:** log today or an earlier day, see the 7-day trend against your target and how fast you are moving, over a month, three months, a year or everything.
- **A PDF report,** made on your phone, in English, French or Arabic: profile, targets, weight, split, cardio, personal records and every workout. Share it with any app or save it to a folder.
- **Everything is optional** and can be changed at any time, in kilograms or pounds.

### Built to be reliable

- **Fully offline.** The exercise library ships inside the app and the workout generator runs on the device. Nothing needs a connection.
- **Pick up where you left off.** If your phone closes the app mid-session, everything comes back when you reopen it: every set, every number you typed, even the rest timer.
- **Private by design.** No account, no tracking, no analytics. Your training history stays on your phone. Optional cloud sync is planned, and the data model is already built for it.

### Dark and light

A dark theme for the gym and a light one for daylight, switched with one tap in the header and kept until you change it.

### Speaks your language

**English, French and Arabic**, including all 654 exercise names and instructions. In Arabic the whole interface is laid out right to left, tab bar included, in typefaces made for Arabic. The app follows your phone's language, and you can change it from the globe in the header or on the **Me** tab.

## Try it on your phone

There is no store release yet. You can install the app from an APK you build yourself, or run it inside Expo Go.

### Install the APK

With [Android Studio](https://developer.android.com/studio) and Node.js 22.5 or newer installed:

```bash
git clone https://github.com/youssefsina/WorkoutNow-Android-App.git
cd WorkoutNow-Android-App
npm install
npm run build:apk     # 10 to 20 minutes the first time, then about 7
```

This writes `build/workoutnow-1.0.0.apk` (about 57 MB). Install it on a phone connected over USB with `adb install -r build/workoutnow-1.0.0.apk`, or copy the file to the phone and open it (Android asks you to allow installing apps from that source). No Expo account is needed. Without an upload key of your own, the APK is signed with a development key, so it is for testing, not for the Play Store.

The full guide, with emulator setup, cloud builds and troubleshooting, is in **[docs/ANDROID.md](docs/ANDROID.md)**. Versions, signing, the App Bundle and the release checklist are in **[docs/RELEASE.md](docs/RELEASE.md)**.

### Run it in Expo Go

The quickest way to try the app without building it is **Expo Go**, free on the [Play Store](https://play.google.com/store/apps/details?id=host.exp.exponent) and the App Store (a version that supports SDK 58).

You need [Node.js](https://nodejs.org) 22.5 or newer on your computer.

```bash
git clone https://github.com/youssefsina/WorkoutNow-Android-App.git
cd WorkoutNow-Android-App
npm install
npx expo start --lan
```

Keep your phone and computer on the same Wi-Fi, open Expo Go and scan the QR code shown in the terminal. If your network blocks local connections (guest Wi-Fi, VPN, firewall), use `npx expo start --tunnel` instead.

The first launch takes a moment while the exercise library is installed on the phone. After that the app opens straight away, with or without a connection.

## Roadmap

- [x] **Foundation:** offline database, exercise library, the three languages, native navigation, the groundwork for sync.
- [x] **Train:** the three-step builder, customisation, exercise guides and the workout player.
- [x] **Android build:** a release APK built locally without an Expo account, EAS build profiles, minimal permissions, tested on the Android emulator.
- [x] **Design:** the web app's look on Android: its typefaces, blue ambient glow, header and floating tab bar, mirrored in Arabic.
- [x] **Cardio:** heart-rate zones, seven sessions with machine settings, the interval timer, weekly minutes.
- [x] **Splits:** six weekly splits, a plan on real dates, today's workout on the Train tab.
- [x] **Log:** a 13-week training calendar, weekly numbers, full history, personal records and saved exercises.
- [x] **Me:** goal, profile, daily targets, the recommended split, body-weight log and chart, PDF report.
- [x] **Light theme,** and a polish of every screen, dialog and language.
- [ ] **Accounts (optional):** sign in to back up and sync across devices. The app will always work without an account.
- [ ] **Release:** the build is ready (`1.0.0`, APK and App Bundle). Left to do: tests on real phones, a signing key, the store listing.

## For developers

### Tech stack

| Area | Choice |
| --- | --- |
| Framework | Expo SDK 58: React Native 0.88, React 19.3, Hermes, New Architecture |
| Language | TypeScript 6, strict |
| Navigation | Expo Router, with a floating tab bar |
| Styling | NativeWind 4 (Tailwind CSS) on theme variables: the WorkoutNow graphite and volt-green palette, dark and light, Inter, Inter Tight, IBM Plex Sans Arabic and Noto Kufi Arabic |
| State | Zustand 5, persisted to SQLite |
| Storage | `expo-sqlite`: migrations, a seeded exercise catalogue, a transactional sync outbox |
| Graphics, audio | `react-native-svg`, `expo-audio`, `expo-keep-awake`, Reanimated 4 |
| PDF report | `expo-print`, `expo-sharing`, `expo-file-system`, all on the device |
| Tests | Jest 30, `jest-expo`, React Native Testing Library |

There are no custom native modules: everything runs in Expo Go.

### Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Start the Expo dev server |
| `npm run android` | Start and open in Expo Go on a connected Android device or emulator |
| `npm run android:native` | Build the native debug app and run it on a connected device or emulator |
| `npm run build:apk` | Build an installable release APK into `build/` ([guide](docs/ANDROID.md)) |
| `npm run build:aab` | Build the App Bundle for Google Play ([guide](docs/RELEASE.md)) |
| `npm run typecheck` | TypeScript in strict mode |
| `npm run lint` | ESLint, zero warnings allowed |
| `npm test` | Unit, integration and screen tests |
| `npm run doctor` | Expo Doctor: dependency and config checks |
| `npm run bundle:android` | Build the production Android bundle into `dist/android` |
| `npm run verify` | Typecheck, lint, tests and the dataset check in one go |

### Project layout

```
src/
├── app/         Routes: tabs, the workout player, exercise detail, cardio plan and timer, history, saved exercises, profile
├── features/    Screens by area: train, session, exercise, cardio, splits, log, me
├── components/  Shared UI kit, icons, exercise images
├── core/        Workout logic shared with the web app: generator, prescriptions, records
├── db/          SQLite migrations, seeding and repositories
├── sync/        Outbox sync engine and conflict resolution (not enabled yet)
├── stores/      Zustand stores
├── i18n/        English, French and Arabic
└── data/        The bundled exercise library and its translations
plugins/         Config plugin that signs release builds with your key
scripts/         APK and App Bundle build, dataset tools
docs/            Architecture, the Android build guide, releases, the phone checklist, the privacy policy draft
```

The full technical write-up is in **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**, and building, installing and testing on Android is covered in **[docs/ANDROID.md](docs/ANDROID.md)**. It covers the database schema, migrations, seeding, the sync and conflict design, state, theming, right-to-left support, all test suites and the latest verification results.

### Quality

Every change is checked with a strict typecheck, lint with zero warnings, **400 automated tests** and Expo Doctor. The tests run against a real SQLite engine with the network disabled. They cover:

- migrations and seeding;
- sync conflict rules;
- the workout generator;
- surviving an app kill mid-workout;
- the design system: fonts, both themes and their contrast, the header and the tab bar, mirrored in Arabic;
- heart-rate zones, every cardio protocol, the machine equations, and the interval timer through pauses and restarts;
- the weekly plan: every split, starting midweek, week and year changes, and two years of days in ten time zones with their clock changes;
- the training log: week, streak and calendar maths in several time zones, records checked against the web app's calculation, deleting, and histories of thousands of sessions;
- the profile: calorie and protein targets worked out by hand, the recommended split, changes that leave every other setting alone, weigh-ins and their trend, and the PDF report in three languages;
- tap-through tests of the Train flow, splits, the exercise guide and the workout player, including French and Arabic;
- the translations working without the `Intl` features that Android's JavaScript engine lacks.

Each release build is also tested by hand on the Android emulator; what was covered, and what still needs a real phone, is listed in [docs/ANDROID.md](docs/ANDROID.md#tested-environment).

### Contributing

Issues and pull requests are welcome. Please run `npm run verify` before opening a pull request, and keep the app working offline: nothing in the core flows may require the network or an account.

## License and credits

- **Code:** [MIT](LICENSE) © WorkoutNow contributors.
- **Exercise data:** [free-exercise-db](https://github.com/yuhonas/free-exercise-db) by yuhonas, released into the public domain (Unlicense), curated by WorkoutNow.
- **Icons:** [Lucide](https://lucide.dev), ISC.
- **Typefaces:** Inter, Inter Tight, IBM Plex Sans Arabic and Noto Kufi Arabic, SIL Open Font License.
- **Translations:** written for WorkoutNow, MIT.

See [NOTICE.md](NOTICE.md) for full attribution.
