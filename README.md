<p align="center">
  <img src="assets/icon.png" width="96" alt="WorkoutNow" />
</p>

<h1 align="center">WorkoutNow Mobile</h1>

<p align="center">
  The WorkoutNow trainer as a native Android and iOS app. Offline-first, no account needed.
</p>

<p align="center">
  <img alt="Expo SDK 58" src="https://img.shields.io/badge/Expo_SDK-58-0A0A0B?style=flat-square" />
  <img alt="React Native 0.88" src="https://img.shields.io/badge/React_Native-0.88-0A0A0B?style=flat-square" />
  <img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-0A0A0B?style=flat-square" />
  <img alt="Tests 104 passing" src="https://img.shields.io/badge/tests-104_passing-d6fb4b?style=flat-square" />
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-d6fb4b?style=flat-square" />
</p>

---

This repository is the mobile sibling of the [WorkoutNow web app](https://github.com/youssefsina/WorkoutNow). It shares the web app's workout logic, its 654-exercise library and its English, French and Arabic translations, and stores everything on the device in SQLite, so the app works fully offline.

**Status: Phase 2, train and log a workout.** The Train tab is the full three-step flow, and a workout can be run, tracked set by set and saved, all offline. Cardio, Splits, Log and Me are still minimal placeholders; they come in later phases (see [Roadmap](#roadmap)).

## Contents

- [Features](#features)
- [Quick start on your Android phone](#quick-start-on-your-android-phone)
- [Scripts](#scripts)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Architecture](#architecture)
  - [Offline-first data](#offline-first-data)
  - [Database schema and migrations](#database-schema-and-migrations)
  - [Exercise dataset and seeding](#exercise-dataset-and-seeding)
  - [Sync architecture (prepared, not enabled)](#sync-architecture-prepared-not-enabled)
  - [State management](#state-management)
  - [Theme](#theme)
  - [Languages](#languages)
- [Configuration](#configuration)
- [Testing and verification](#testing-and-verification)
- [Roadmap](#roadmap)
- [License and credits](#license-and-credits)

## Features

### Train in three steps

1. **Equipment.** Presets (No equipment, Home gym, Full gym) or individual pieces, each with a photo and how many exercises it unlocks.
2. **Muscles.** Tap muscles on an interactive front and back body map, use quick picks (Push, Pull, Legs, Upper, Lower, Full body…) or the grouped list. Muscles with no exercise for your equipment are dimmed and can't be picked, so a workout can always be built.
3. **Workout.** Generated on the device from the 654-exercise library for a goal (Strength, Muscle or Endurance) and 3–12 exercises, with sets, reps, rest and reps in reserve for that goal.

Then customise it:
- shuffle the whole workout;
- swap any exercise for another that trains the same muscle with your equipment;
- remove exercises;
- open any exercise for its animated photos, translated step-by-step instructions, muscles, level and prescription, browse alternatives and use one in its place, or save it as a favourite.

Your selections and the workout are saved as you go, so closing the app doesn't lose them. Android's back button steps back through the flow.

### Workout player

- Exercise by exercise, with a strip to jump anywhere and previous/next buttons. When every set of an exercise is done it moves to the next unfinished one.
- A row per set: weight and reps inputs, with what you lifted last time ("Previous") shown beside them and used as placeholders. A weight you type fills the empty sets below it. Ticking a set without reps logs the top of the prescribed range. Sets can be added and removed.
- Kilograms or pounds (remembered; always stored as kilograms).
- Running totals: sets done of planned, and volume (weight × reps).
- An automatic rest timer starts when a set is ticked, with the prescribed rest. It has −15 s, +15 s and Skip, beeps for the last three seconds and at the end, and vibrates where the phone supports it. The beeps mix with your music instead of pausing it.
- The screen stays on during a workout.
- Finish shows the duration, sets and volume, then saves the session to SQLite (queued for future sync) and lists any personal records. You can also keep going or discard it.
- **Nothing is lost if the app is closed or killed mid-workout.** The workout, every typed value and the rest timer are saved to SQLite (immediately on each ticked set, within half a second while typing, and whenever the app goes to the background), and restored on the next launch with a "Workout in progress" card on the Train tab.

### Languages

The new screens are fully translated into English, French and Arabic, including exercise names and instructions. In Arabic the layout is mirrored, except the body map, which keeps anatomical left and right.

## Quick start on your Android phone

Requirements: Node 22.5 or newer (Node 26 was used for development) and the **Expo Go** app from the Play Store (it must support SDK 58).

```bash
npm install
npx expo start --lan
```

Your computer and phone must be on the same Wi-Fi network. Open Expo Go and scan the QR code in the terminal. If the phone can't reach your computer (guest Wi-Fi, VPN, firewall), use a tunnel instead:

```bash
npx expo start --tunnel
```

The first launch shows the splash screen while the database is created and the exercise library is loaded into it, which takes a moment. Later launches skip that step.

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Start the Expo dev server |
| `npm run android` | Start and open on a connected Android device or emulator |
| `npm run typecheck` | `tsc --noEmit` in strict mode |
| `npm run lint` | ESLint (Expo config) across the repo, zero warnings allowed |
| `npm test` | Jest unit and integration tests |
| `npm run doctor` | Expo Doctor: dependency and config checks |
| `npm run bundle:android` | Build the production Android JavaScript bundle into `dist/android` |
| `npm run data:manifest` | Recompute the dataset checksum after editing exercise data |
| `npm run verify` | Typecheck, lint, test and dataset check in one go |

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | Expo SDK 58 (React Native 0.88, React 19.3, Hermes, New Architecture), runs in Expo Go |
| Language | TypeScript 6, `strict` |
| Navigation | Expo Router, file-based, with **native tabs** (`expo-router/native-tabs`) |
| Styling | NativeWind 4 (Tailwind CSS 3) with tokens from the web app |
| Animation | React Native Reanimated 4 |
| State | Zustand 5 |
| Storage | `expo-sqlite` (WAL mode, exclusive transactions) |
| Secrets | `expo-secure-store`, for future auth sessions |
| Graphics | `react-native-svg` (body map, icons, progress rings) |
| Audio and screen | `expo-audio` (rest-timer beeps), `expo-keep-awake`, React Native `Vibration` |
| Tests | Jest 30 with `jest-expo` and React Native Testing Library 14 |

There are no custom native modules and no Rust. Every native dependency is part of the Expo SDK and available in Expo Go.

### Dependencies

**Runtime:**
- `expo`, `react`, `react-native`
- Navigation: `expo-router`, plus its required peers `expo-linking`, `expo-constants`, `react-native-screens`, `react-native-safe-area-context` and `react-dom` (used by the router's web fallback).
- App shell: `expo-splash-screen`, `expo-status-bar`, `expo-system-ui` (applies the dark root background).
- Data: `expo-sqlite`, `expo-secure-store`, `expo-crypto` (UUIDs).
- UI: `nativewind`, `tailwindcss`, `react-native-reanimated`, `react-native-worklets`.
- State: `zustand`.
- Phase 2 additions, each the smallest option that does the job and each included in Expo Go:
  - `react-native-svg`: the body map, the icon set and the progress rings are vector graphics, and React Native has no built-in SVG.
  - `expo-audio`, plus its required peer `expo-asset`, which loads the two bundled beep files: rest-timer sounds. Recording is switched off in its config plugin and the Android `RECORD_AUDIO` permission is blocked, so the app asks for no microphone access.
  - `expo-keep-awake`: stops the screen from locking during a workout.

  Icons are not a dependency: the 20 icons used are Lucide's SVG paths (ISC licence), copied into `src/components/icons/data.ts`. Vibration uses React Native's built-in API (the `VIBRATE` permission is declared for Android).

**Development:**
- Tests: `jest`, `jest-expo`, `@testing-library/react-native`, `test-renderer`.
- Lint and format: `eslint`, `eslint-config-expo`, `globals`, `prettier`, `prettier-plugin-tailwindcss`.
- Types: `typescript`, `@types/react`, `@types/jest`, `@types/node`.

The Supabase SDK is deliberately not installed yet: nothing in Phase 1 talks to a server.

## Project structure

```
src/
├── app/                 Expo Router routes (thin)
│   ├── _layout.tsx      Boot, splash, root stack, toast host; saves state when the app is backgrounded
│   ├── (tabs)/          Native tabs: index (Train), cardio, splits, log, me
│   ├── session.tsx      Workout player (full-screen modal)
│   └── exercise/[id].tsx  Exercise detail (modal)
├── features/            One folder per product area; each owns its screens and components
│   ├── train/           TrainScreen, EquipmentStep, MuscleStep, WorkoutStep, body/ (BodyMap, paths)
│   ├── session/         SessionScreen, RestTimer, FinishSheet, feedback (sound + vibration)
│   ├── exercise/        ExerciseScreen
│   └── cardio/  splits/  log/  me/
├── components/          Shared UI: ui/ (Screen, Text, Button, IconButton, Chip, Progress, Ring, Card…),
│                        icons/, ExerciseImage, Toast, BootError, PlaceholderHeader
├── core/                Platform-independent workout logic ported from the web app
│                        (generator, training, cardio, machines, splits, profile, progress, dates, types),
│                        plus catalog (counts, workout titles) and workoutSession (the player's pure model)
├── data/                Bundled dataset: exercises.json, i18n/exercises.{fr,ar}.json, manifest.json
├── db/                  SQLite: driver interface, Expo driver, migrations, seeding, repositories/
├── sync/                Outbox-based sync engine, conflict resolution, transport contract
├── stores/              Zustand stores (app, log, train, session) and persist (debounced saves to SQLite)
├── i18n/                Translator, formatting, en/fr/ar dictionaries (shared with the web)
├── theme/               palette.json (single source of colours) and tokens.ts
├── config/              Public env config
├── lib/                 ids, clock, secureStorage
├── hooks/               useT, useLocale (locale, RTL, localised exercise text, numbers), useNow
├── test/                Node SQLite driver and test helpers
└── __tests__/           Unit and integration tests
```

Routes in `src/app` only re-export feature screens, so features can grow without touching navigation.

## Architecture

### Offline-first data

SQLite on the device is the source of truth. Nothing in the core flows needs the network or an account:

- The exercise library ships inside the app and is loaded into SQLite on first launch.
- Workouts, favourites, body weight and settings are written to SQLite first.
- The workout generator runs entirely on bundled data.
- Every write that should eventually reach the cloud is also recorded in a persistent **sync queue** in the same transaction (see below). Until sync is enabled, that queue simply waits.

Boot sequence (`src/stores/app.ts` → `src/db/index.ts`):

1. Open `workoutnow.db` with `PRAGMA journal_mode = WAL; foreign_keys = ON`.
2. Run pending migrations.
3. Seed the exercise library if the bundled dataset changed.
4. Restore the saved language, or use the device language.
5. Load the training log into the store.
6. Hide the splash screen.

If any step fails, a retry screen is shown and no data is deleted.

### Database schema and migrations

Migrations live in `src/db/migrations.ts`. They are forward-only and tracked with `PRAGMA user_version`. Each migration runs in a transaction together with its version bump, so a failed migration leaves the previous version intact. The app refuses to open a database written by a newer version.

| Table | Purpose |
| --- | --- |
| `exercises` | Catalogue: level, mechanic, force, equipment, category; muscles and instructions as JSON |
| `exercise_muscles` | Muscle and role (primary or secondary) per exercise, indexed for muscle lookups |
| `exercise_translations` | French and Arabic names and instructions, keyed by exercise and locale |
| `dataset_meta` | Checksum of the seeded dataset |
| `sessions` | Logged workouts (strength or cardio), including cardio zone minutes |
| `session_exercises`, `session_sets` | The exercises and set-by-set reps and weights of each session |
| `favorites` | Saved exercises (row id = exercise id) |
| `weights` | Body weight, one row per day (row id = `YYYY-MM-DD`) |
| `settings` | JSON key/value preferences (language, later profile and units) |
| `sync_queue` | Persistent outbox of pending uploads |

Indexes cover equipment, name, muscle and role, session date (partial, live rows only), exercise usage in sessions, and the queue's due time.

All data access goes through a small `Db` interface (`src/db/types.ts`). On device, `src/db/expo.ts` implements it with `expo-sqlite` and **exclusive transactions**, which run on their own connection so unrelated queries can never interleave with a transaction. In tests, `src/test/nodeDb.ts` runs the same SQL on Node's built-in SQLite. So migrations, seeding and repositories are tested against a real SQLite engine, not mocks.

### Exercise dataset and seeding

The app bundles 654 exercises, each with French and Arabic names and step-by-step instructions. `src/data/manifest.json` holds a checksum of the three data files. On boot, `seedExercises` compares it with the checksum stored in `dataset_meta`:

- **Same checksum:** nothing to do.
- **Different or missing:** the catalogue is rebuilt in one transaction, using batched multi-row inserts. A crash mid-seed rolls back and keeps the previous catalogue. Logged workouts reference exercises by id and are never touched.

After editing any data file, run `npm run data:manifest`. `npm run verify` fails if the manifest is stale.

### Sync architecture (prepared, not enabled)

Phase 1 lays the groundwork so accounts can be added later without re-modelling the data.

- **Stable identifiers.** Each record gets its id on the device, so offline-created data keeps the same id on the server:
  - sessions use UUID v4;
  - favourites use the exercise id;
  - weights use the day.
- **Bookkeeping on every syncable row:**
  - `updated_at`: ISO UTC timestamp with milliseconds;
  - `rev`: incremented on every local write;
  - `deleted_at`: a tombstone. Rows are soft-deleted, so deletes can sync too;
  - `synced_at`: when the server last acknowledged the row.
- **Transactional outbox** (`sync_queue`):
  - Every repository write records its pending upload in the same transaction, so the data and its upload are saved together or not at all.
  - There is one entry per record: newer writes replace the pending one, so only the latest state uploads.
  - Failed uploads back off exponentially (30 s, doubling, capped at 6 h).
  - An acknowledgement only clears the entry if no newer write happened while the upload was in flight.
- **Conflict resolution** (`src/sync/conflict.ts`): last writer wins, per row.
  1. The later `updated_at` wins.
  2. On a tie, the higher `rev` wins.
  3. Still tied: a deletion beats an edit, so deleted data is never resurrected.

  When the server version wins, the losing local change is dropped from the queue. When the local version wins, it stays queued and uploads on the next push.
- **Engine** (`src/sync/engine.ts`): `syncOnce` pushes the outbox in batches, then pulls server changes page by page from a stored cursor and merges them. The network side is a `SyncTransport` interface. A Supabase implementation arrives with accounts, so the offline core never depends on a backend SDK.
- **Auth sessions:** `src/lib/secureStorage.ts` is a SecureStore adapter in the shape Supabase Auth expects. It splits large tokens into chunks under SecureStore's per-value size limit.
- **Off by default:** `isCloudConfigured()` is false unless `EXPO_PUBLIC_SYNC_ENABLED=true` and a valid HTTPS URL and publishable key are set.

**Production Supabase was not touched in Phase 1:** no schema changes, no data reads or writes, and no keys in this repository. The server side of sync still needs per-row `updated_at`/`rev`/`deleted_at` columns and a changes feed, to be designed with the next phase. When it is built, the server should stamp its own time on accepted writes, so device clock skew can't let an older edit win.

### State management

Zustand stores sit on top of the repositories:

- `useAppStore`: boot status, error, language, exercise count.
- `useLogStore`: sessions, favourites, weights and pending-sync count. Every action writes through a repository and then reloads the affected slice from SQLite, so the UI never drifts from what is stored.
- `useTrainStore`: the three-step flow (step, equipment, muscles, goal, count, workout). Building, swapping and alternatives call the shared generator in `src/core`.
- `useSessionStore`: the running workout, rest timer (stored as an end time, so it stays correct across restarts), unit and previous performance. Its edits are pure functions in `src/core/workoutSession.ts`. `finish()` saves through `useLogStore` and compares against history for personal records.

The train and session state are saved to the `settings` table by `persistSlice` (`src/stores/persist.ts`): debounced while typing, immediately after important actions, and flushed when the app goes to the background. They are validated when read back, so a damaged value resets that state instead of crashing the app.

### Theme

`src/theme/palette.json` is the single source of colours. It is the web app's dark graphite + volt palette, with the light palette included for later:

- `tailwind.config.js` turns it into NativeWind classes (`bg-surface`, `text-accent`, `bg-on-accent`…).
- `src/theme/tokens.ts` exposes the same values, plus spacing, radii, type scale and motion, to native APIs such as the tab bar and status bar.

The icons, adaptive Android icon (including the monochrome layer for themed icons) and splash screen are generated from the web app's `public/logo.png`.

### Languages

English, French and Arabic, using the same dictionaries as the web app plus a small `mobile` section. The language follows the device unless it is changed on the Me tab; the choice is saved in SQLite. Exercise names and instructions come from `exercise_translations`, falling back to English. Western digits are kept in Arabic.

Arabic mirrors the layout without `I18nManager` or an app reload: each screen sets `direction: "rtl"`, the `Text` component right-aligns and drops letter-spacing and upper-casing (which Arabic doesn't use), and directional icons are flipped. Numbers typed in inputs stay left-to-right.

## Configuration

Copy `.env.example` to `.env.local`. Every value is optional: the app runs fully offline without any of them.

| Variable | Default | Purpose |
| --- | --- | --- |
| `EXPO_PUBLIC_SYNC_ENABLED` | `false` | Master switch for cloud sync (not implemented in Phase 1) |
| `EXPO_PUBLIC_SUPABASE_URL` | empty | Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | empty | Supabase publishable (anon) key |

`EXPO_PUBLIC_*` values are compiled into the app and visible to anyone, so never put a secret here (service-role key, database password). Point development builds at a separate Supabase project, not production.

App identity is set in `app.json`:
- name **WorkoutNow**;
- scheme `workoutnow`;
- Android package and iOS bundle id `com.workoutnow.mobile`. Change these before the first store release if you own a different domain.

## Testing and verification

104 tests in 13 suites, all in Node with the network disabled. `jest.setup.ts` replaces `fetch` with a function that fails the test if anything tries to go online.

| Suite | Covers |
| --- | --- |
| `migrations` | Fresh schema, tables and indexes, idempotency, ordered partial upgrades, rollback of a failing migration, refusal of a newer schema |
| `seed` | 654 exercises with fr/ar for every id and matching step counts; full seed; checksum skip; re-seed on change; rollback of a failed seed; logged sessions untouched |
| `repositories` | Sessions (round-trip, cardio, paging, revisions, soft delete, last performance and history per exercise), favourites, weights (validation, one per day), settings, localised exercise search and counts |
| `syncQueue` | Atomic outbox, rollback when queueing fails, coalescing, acknowledgements, in-flight writes, backoff |
| `sync` | Conflict rules; push, offline and partial-failure handling; pull with cursor paging and merges in both directions; remote deletions |
| `offline` | Cold start on a real database file: migrate, seed, write, "kill" the app, reopen with no re-seed and all data intact; workout generation with no network |
| `core` | Ported logic: prescriptions, generator constraints and swaps, cardio zones and sessions, e1RM and bests, targets and BMI, splits, i18n coverage and locale choice |
| `platform` | Env gating, UUIDs and day ids, chunked SecureStore storage |
| `stores` | Boot to ready, boot failure, language persistence, write-through log actions |
| `screens` | Placeholder screens render; language switching; boot error retry |
| `workoutSession` | Catalog counts match the generator; workout titles; the player model: set pre-fill, target reps, add/remove sets, navigation, volume, finishing in kg and lb, validation |
| `phase2Stores` | Train store (errors, generation, goal and count rebuilds, swap, alternatives, replace, reorder, remove); session store (rest timer, auto-advance, finish to SQLite and the sync queue with records, pounds, discard); **an unfinished workout and the Train flow restored after the app is killed** (real database file); damaged saved state ignored |
| `phase2Screens` | The whole Train flow by taps, in English and Arabic; resume and replace prompts; exercise detail in French with instructions, favourite and swapping in an alternative; unknown exercise; the player: previous values, inputs, pre-fill, ticking, volume, rest timer, sets, navigation, units, finish with records, empty and discard; rest countdown beeps and the end signal, and no beep for a rest that ended in the background |

### Phase 1 results (20 Dec 2026)

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass, 0 errors (strict) |
| `npm run lint` | Pass, 0 errors, 0 warnings |
| `npm test` | Pass, 68 of 68 tests in 10 suites |
| `npx expo-doctor` | Pass, 20 of 20 checks |
| `npm run bundle:android` | Pass: 1,600 modules, 6.1 MB Hermes bytecode (about 2 MB is the bundled exercise data); NativeWind styles and dataset confirmed in the bundle |
| `npm run data:manifest -- --check` | Pass |

### Phase 2 results (21 Dec 2026)

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass, 0 errors (strict) |
| `npm run lint` | Pass, 0 errors, 0 warnings |
| `npm test` | Pass, 104 of 104 tests in 13 suites |
| `npx expo-doctor` | Pass, 20 of 20 checks |
| `npm run bundle:android` | Pass: 1,783 modules, 6.5 MB Hermes bytecode; new screens, French and Arabic strings and both beep files confirmed in the export |
| `npm run data:manifest -- --check` | Pass |

### Pending manual verification

These need a physical device and were not run:

- [ ] Launch in Expo Go on an Android phone. Check the splash screen, first-launch seeding time, the native tab bar colours and Material icons, and the language switch.
- [ ] Offline cold start on device: enable airplane mode, force-quit, relaunch, and confirm the app opens with all data.
- [ ] Persistence across force-quit and phone restart.
- [ ] Launch on iOS in Expo Go: SF Symbols tab icons, and Liquid Glass on iOS 26.
- [ ] Standalone build (`eas build`): adaptive and monochrome icons, splash screen, and an offline cold start without the Expo Go dev server.
- [ ] Phase 2 on a phone:
  - the whole Train flow by touch, including the body map;
  - the Train action bar sits just above the tab bar on Android and iOS;
  - the number keyboards and keyboard avoidance in the set table;
  - rest beeps (with music playing, and with the ringer silenced on iOS, where they are muted by design) and vibration;
  - the screen staying on;
  - killing the app mid-workout and resuming;
  - the Arabic layout;
  - exercise photos, which are loaded online and then cached by the phone. Offline, a placeholder is shown for any photo not yet seen.

## Roadmap

- **Phase 2 (done):** the Train flow (equipment, muscles, generated workout, swaps, alternatives) and the workout player.
- **Phase 3:** Cardio (zones, structured sessions, machine settings, runner), Splits, Log history and personal bests.
- **Phase 4:** Me (goal, profile, targets, weight chart), PDF export, light theme, Inter fonts.
- **Phase 5:** optional accounts and Supabase sync, built on the outbox and conflict model above, with a server changes feed.

## License and credits

- **Code:** [MIT](LICENSE) © WorkoutNow contributors.
- **Exercise data:** [free-exercise-db](https://github.com/yuhonas/free-exercise-db) by yuhonas, Unlicense (public domain). Curated by WorkoutNow.
- **Translations:** written for WorkoutNow, MIT.
- **Icons:** [Lucide](https://lucide.dev), ISC.

See [NOTICE.md](NOTICE.md) for full attribution.
