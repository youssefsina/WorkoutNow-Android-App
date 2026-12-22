# WorkoutNow for Android: architecture and engineering notes

How the app is built: data model, offline storage, the prepared sync design, state, theming, languages, testing and verification. For what the app does and how to run it, see the [README](../README.md).

## Contents

- [Dependencies](#dependencies)
- [Project structure](#project-structure)
- [Architecture](#architecture)
- [Configuration](#configuration)
- [Testing and verification](#testing-and-verification)

## Dependencies

**Runtime:**
- `expo`, `react`, `react-native`
- Navigation: `expo-router`, plus its required peers `expo-linking`, `expo-constants`, `react-native-screens`, `react-native-safe-area-context` and `react-dom` (used by the router's web fallback).
- App shell: `expo-splash-screen`, `expo-status-bar`, `expo-navigation-bar` (added in Phase 9: the colour of the system's navigation icons), `expo-system-ui` (the background behind the app, in the colour of the theme).
- Data: `expo-sqlite`, `expo-secure-store`, `expo-crypto` (UUIDs).
- UI: `nativewind`, `tailwindcss`, `react-native-reanimated`, `react-native-worklets`.
- State: `zustand`.
- Phase 2 additions, each the smallest option that does the job and each included in Expo Go:
  - `react-native-svg`: the body map, the icon set and the progress rings are vector graphics, and React Native has no built-in SVG.
  - `expo-audio`, plus its required peer `expo-asset`, which loads the two bundled beep files: rest-timer sounds. Recording is switched off in its config plugin and the Android `RECORD_AUDIO` permission is blocked, so the app asks for no microphone access.
  - `expo-keep-awake`: stops the screen from locking during a workout.

  Icons are not a dependency: the icons used are Lucide's SVG paths (ISC licence), copied into `src/components/icons/data.ts`. Vibration uses React Native's built-in API (the `VIBRATE` permission is declared for Android).
- `expo-font` loads the bundled typefaces (see [Typography](#typography)). `expo-symbols`, added in Phase 3 for the native tab icons, was removed in Phase 4 with the native tab bar. Phases 4 to 7 added no dependency.
- Phase 8 additions, for the PDF report, each included in Expo Go and needing no permission:
  - `expo-print`: turns an HTML page into a PDF on the device. On Android it draws the page in a hidden system WebView and hands it to Android's print framework; no WebView is ever shown, and the page loads nothing from the network.
  - `expo-sharing`: opens the share sheet. Its config plugin, which only sets up *receiving* files, is not used.
  - `expo-file-system`: reads the bundled fonts and logo into the page, names the file, and saves it in a folder picked by the user.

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
│   ├── (tabs)/          Tabs with the floating bar: index (Train), cardio, splits, log, me
│   ├── session.tsx      Workout player (full-screen modal)
│   ├── exercise/[id].tsx  Exercise detail (modal)
│   ├── cardio-plan/[id].tsx  A cardio session in full (modal)
│   ├── cardio-run.tsx   Cardio interval timer (full-screen modal)
│   └── profile.tsx      Personal details and training preferences (modal)
├── features/            One folder per product area; each owns its screens and components
│   ├── train/           TrainScreen, TodayCard, StepHeader, EquipmentStep, MuscleStep, WorkoutStep, body/ (BodyMap, paths)
│   ├── session/         SessionScreen, RestTimer, FinishSheet, feedback (sound + vibration)
│   ├── exercise/        ExerciseScreen
│   ├── cardio/          CardioScreen, PlanScreen, RunScreen, useCues, parts
│   ├── splits/          SplitsScreen, PlanWeek (the followed plan's week), SplitCard, actions
│   ├── log/             LogScreen, TrainingCalendar, HistoryScreen, SavedScreen, Records
│   └── me/              MeScreen and its cards (goal, profile, targets, plan, weight, report), ProfileScreen, report/ (data, HTML page, export)
├── components/          Shared UI: ui/ (Screen, Text, Button, IconButton, Chip, Progress, Ring, Card, NumberField…),
│                        shell/ (AppHeader, TabBar, Logo, metrics), icons/, LanguageOptions, ResumeCard, ExerciseImage,
│                        Confirm (the question before something is lost), Toast, BootError
├── core/                Platform-independent workout logic ported from the web app
│                        (generator, training, cardio, machines, splits, profile, progress, dates, types),
│                        plus catalog (counts, workout titles), workoutSession and cardioRun (the pure models
│                        of the player and the cardio timer), plan (a split on the calendar), weight (trend, periods and chart geometry) and settings (the shared profile)
├── data/                Bundled dataset: exercises.json, i18n/exercises.{fr,ar}.json, manifest.json
├── db/                  SQLite: driver interface, Expo driver, migrations, seeding, repositories/
├── sync/                Outbox-based sync engine, conflict resolution, transport contract
├── stores/              Zustand stores (app, log, train, session, profile, cardio) and persist (debounced saves to SQLite)
├── i18n/                Translator, formatting, en/fr/ar dictionaries (shared with the web)
├── theme/               palette.json (single source of colours), tokens.ts, fonts.ts, ThemeProvider.tsx, system.ts
├── config/              Public env config
├── lib/                 ids, clock, nav (opening and closing screens, once per tap), secureStorage
├── hooks/               useT, useLocale (locale, RTL, localised exercise text, numbers), useNow, useKeyboardVisible, useTight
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
4. Restore the saved theme and language, or start in dark and in the device's language.
5. Load the training log into the store.
6. Hide the splash screen.

If any step fails, a retry screen is shown and no data is deleted.

### Database schema and migrations

Migrations live in `src/db/migrations.ts`. They are forward-only and tracked with `PRAGMA user_version`. Each migration runs in a transaction together with its version bump, so a failed migration leaves the previous version intact. The app refuses to open a database written by a newer version. **To change the schema**, add a migration at the end of the list with the next number, and never edit one that has been released: phones run only the ones they are missing.

| Table | Purpose |
| --- | --- |
| `exercises` | Catalogue: level, mechanic, force, equipment, category; muscles and instructions as JSON |
| `exercise_muscles` | Muscle and role (primary or secondary) per exercise, indexed for muscle lookups |
| `exercise_translations` | French and Arabic names and instructions, keyed by exercise and locale |
| `dataset_meta` | Checksum of the seeded dataset |
| `sessions` | Logged workouts (strength or cardio), with cardio details in `cardio_json` (see [Cardio](#cardio)) |
| `session_exercises`, `session_sets` | The exercises and set-by-set reps and weights of each session |
| `favorites` | Saved exercises (row id = exercise id) |
| `weights` | Body weight in kg, to 10 g, one row per day (row id = `YYYY-MM-DD`) |
| `settings` | JSON key/value preferences (language, unit, shared profile, work in progress) |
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

- `useProfileStore`: the shared profile (goal, body stats, resting and maximum heart rate, fitness, VO₂max, machine, weekly cardio target, followed split and its start date). Every tab reads and changes this one record. `sanitizeProfile` drops values outside their range, on every change and when read back. The kg/lb unit stays in `useSessionStore`.
- `useCardioStore`: the running cardio session. Its rules are pure functions in `src/core/cardioRun.ts`.

The train, session, profile and cardio state are saved to the `settings` table by `persistSlice` (`src/stores/persist.ts`): debounced while typing, immediately after important actions, and flushed when the app goes to the background. They are validated when read back, so a damaged value resets that state instead of crashing the app.

### Cardio

The heart-rate, protocol and machine calculations (`src/core/cardio.ts`, `machines.ts`) are the web app's, unchanged:

- **Maximum heart rate:** the measured value if there is one, otherwise 208 − 0.7 × age (Tanaka et al., 2001).
- **Zones:** 50–100% in five 10% bands, of heart-rate reserve when the resting rate is known (Karvonen), otherwise of the maximum.
- **Machine settings:** the zone's oxygen cost from VO₂max, solved for speed, incline or watts with the ACSM equations. Rower stroke rates are published training bands. Without an age the settings assume 30, as on the web, and no personal heart-rate range is shown.

**The timer never counts.** The stored session holds when it started, when it was paused, the total paused time and the time skipped in each block. `position(run, now)` derives the current block and the time left from those, so a backgrounded, killed or reopened app shows the right place without catching up, and pausing twice or skipping while paused can't move it. A session that runs out while the app is closed is dated to when it really ended. `useCues` plays a sound only for a change it saw happen, so returning to the app doesn't set off the missed ones.

**Saving.** A session's id is created when it is prepared and becomes the id of its row in `sessions`, so saving again replaces the row instead of adding one; if the app is killed between saving and clearing, the next start finds the row and clears the leftover. No migration was needed: `cardio_json` keeps the web's three fields and gains optional ones (`LoggedCardio` in `src/core/types.ts`): machine, start time, trained and planned seconds, status (`completed` or `partial`), work intervals done and planned, target zones and heart rate, the machine settings shown, the inputs behind them, and calories. The Log can translate a record from its protocol and machine ids.

### Splits and plans

The six splits (`src/core/splits.ts`) are the web app's, unchanged. Following one stores two fields in the shared profile: `plan` (the split's id, the field the web uses) and `planSince` (the local day it was started, which the web doesn't keep). Nothing else is stored: `src/core/plan.ts` works the schedule out from those, today's date and the logged sessions.

- **Days are tied to weekdays**, as on the web. The schedule can't drift, a missed day isn't moved, and reopening the app changes nothing. The start date only decides which days of the first week came before the plan, and the week number.
- **A strength workout completes the day it was logged on**, whatever its muscles, the same rule as the web's "Done for today". Days are a set, so two workouts on one day count once; one done on a rest day shows as done there but doesn't stand in for a scheduled workout. Cardio doesn't count.
- **Local calendar days only.** Days are ids like `2026-12-22` made from local date parts, and moving between them never adds 24 hours, so time zones, clock changes and skipped midnights can't shift the schedule. `useToday` notices midnight, and a new day or time zone when the app comes back.
- **One workout builder.** `useTrainStore.loadPlan` fills in the Train flow (muscles, goal, number of exercises, title) and builds with the chosen equipment, or goes to the equipment step if there is none.

Differences from the web: changing or stopping a plan asks first, and the week is shown on dates with missed days.

### Log and progress

The Log tab only reads what the other phases already save, so Phase 7 changed neither the schema nor what a session stores. The definitions are the web app's (its Log page and the records card of its Me page), in `src/core/log.ts` and `src/core/progress.ts`:

| Number | Definition |
| --- | --- |
| Sessions this week | Strength and cardio sessions since Monday 00:00, local time. The ring is full at 4 |
| Streak | Consecutive calendar weeks with a session of either kind, up to this week, or last week while this one is still empty |
| Volume lifted | Weight × reps of all completed strength sets in **the last 7 days** (not since Monday), in the chosen unit |
| Cardio | Minutes trained since Monday; the smaller figure counts zones 4 and 5 double and leaves out zone 1, against the WHO's 150 minutes |
| Personal record | The highest estimated one-rep max per exercise (Epley, reps capped at 12, a single counts as it is), with the set behind it |

Only finished sessions are ever in the database, so a running or discarded one can't be counted. A cardio session that was ended early and saved counts for the minutes trained, as on the web, and is marked "Ended early".

- **Queries.** The store keeps the latest 100 sessions with their sets for the lists. The dashboard can't rely on those, so it asks for what it needs: `heads` (the sessions of the 13 weeks, without exercises), `completionTimes` (for the streak, from an index alone) and `topLifts` (the heaviest set per exercise and number of reps, from all history). The one-rep-max formula stays in one place, in `bestLifts`: at equal reps more weight is always the better lift, so SQL can narrow the sets down without knowing it. A test compares the result with the web's calculation over a random history.
- **Updates.** Every save and delete gives the store a new `sessions` array; `useOverview` reads again when that or the local day changes, and keeps the previous numbers on screen until then. Nothing derived is stored, so there is nothing to go stale.
- **History** pages through older sessions with a (time, id) cursor, so sessions that finished at the same moment are neither skipped nor repeated.
- **Deleting** asks first, then removes that session and its sets in one transaction and leaves a tombstone for a later sync. Deleting it again does nothing. Saved exercises, body weight and the followed plan are separate records and stay; the plan's days are worked out from the history, so they follow.
- **The calendar** is made of local days, like the plan. Weeks run along the reading direction, from the right in Arabic. Its cells are smaller than a comfortable touch target, so arrows step through the days too, and screen readers get one adjustable control instead of 91 dots. Colours follow the Cardio tab (lime for strength, orange for cardio); they stay distinct with colour-blind vision, and the day below the calendar is always described in words.

Differences from the web: the calendar shows exactly 13 weeks instead of three calendar months and tells strength from cardio, details are fuller, deleting uses a dialog instead of a second tap, and all records are here (Me shows the top three).

### Me and the PDF report

Phase 8 added no table, column or migration. Goal, body stats and preferences were already fields of the shared profile, and `weights` has existed since the first schema.

**One profile.** Every field on the edit screen calls `useProfileStore.update` with that field alone, which merges it into the record, so changing an age can't reset a resting heart rate, a cardio target or a followed plan. An unfinished or impossible number is never stored: the last good value stays until the new one is valid, and emptying a field removes it. The profile's weight and the weight log stay in step: the newest weigh-in is the profile's weight, and deleting it goes back to the one before. Editing the weight in the profile doesn't add a weigh-in, as on the web.

**Targets** (`targets` in `src/core/profile.ts`, the web's formulas, unchanged):

| Number | Definition |
| --- | --- |
| Maintenance | Mifflin–St Jeor (10 × kg + 6.25 × cm − 5 × age, + 5 for men, − 161 for women) × 1.2 to 1.725 for the daily activity |
| Calories | Maintenance − 500 to lose weight (never below 1,200 for women or 1,500 for men), + 300 to build muscle, + 200 for strength, rounded to 10 |
| Protein | 1.6–2.2 g per kg for losing weight, muscle and strength, otherwise 1.2–1.6 |
| Weekly cardio | 250, 300 or 150 minutes by goal, unless the user set their own in Cardio |
| Recommended split | `recommendSplit`: from the days per week, and the experience for 5 days or more |

Nothing is calculated from a value the user didn't give. The two assumptions the web makes silently (a lightly active day, three training days) are stated on the card until the user sets their own. The web's note about "500 kcal under maintenance" is replaced when the minimum applies, because it isn't true then.

**Weight.** `src/core/weight.ts` holds the web's 7-day average, weekly rate (a least-squares line over four weeks) and pace check, counted in calendar days. One entry per day makes saving twice harmless. Weights are stored to 10 g, because at 100 g 180 lb came back as 179.9. `weightChart` returns the geometry for both the chart on the tab and the one in the PDF.

**The report** (`src/features/me/report/`) reads the whole history from SQLite, builds one self-contained HTML page (fonts, logo and chart inside it, user text escaped) and prints it to a PDF in the app's private cache, where only the latest is kept. Nothing is uploaded; it leaves the phone only if the user shares it. Three things are specific to Android release builds, and none of them show up in development or in tests with simple mocks:

- `expo-print` doesn't hold on to its hidden WebView, so a garbage collection during a print destroys it and the promise never settles: 3 of 8 reports hung on the emulator. The app now lets the memory used for loading the fonts be collected first, keeps the page in ASCII (half the memory in Java), and starts another attempt when one takes over 2.5 seconds, using whichever finishes first. With the new attempts, none of 38 reports hung; with the pause as well, 18 of 24 took about a second and the others 4 to 6.
- `Asset.fromModule` gives an image a drawable's name as its `localUri`, not a file.
- Error codes come from class names, which the release build shortens, so a cancelled folder picker is recognised by its message.

Differences from the web: the report also has the split and a cardio summary, and covers Arabic with the same layout; the weight can be logged for earlier days and shown over a chosen period; deleting asks first.

### Theme

`src/theme/palette.json` is the single source of colours. It is the web app's graphite + volt palette, dark and light. The button in the header switches between them; the choice is kept in SQLite (`theme` in `settings`) and dark is the default, as on the web. `ThemeProvider`, at the root, hands the current scheme to components in two ways, so a switch reaches every screen at once, those underneath included:

- **Classes.** `tailwind.config.js` maps each token to a CSS variable (`bg-surface`, `text-accent`, `bg-on-accent/60`…), and the provider sets the variables.
- **Values.** `useTheme()` returns the palette for SVG, shadows and native props. `Icon` and `Ring` take a token name (`color="onAccent"`) rather than a colour.

`src/theme/tokens.ts` also holds the type scale, the shadows, the screen glow and the motion settings. Components contain no colour literals; the `designSystem` suite fails if one appears.

**Readable colours.** Volt green, orange and the lighter zone colours can fill a shape in both themes, but can't be read as text on a light surface. Each has a `…Strong` form for text, thin lines and small icons (`accentStrong`, `emberStrong`, `z1Strong`…): the same colour in the dark theme, a darker one in the light theme. The suite checks that text reaches a contrast of 4.5:1 on every surface it is used on, in both themes, and that components name the readable form.

**What Android draws.** `applySystemTheme` (`src/theme/system.ts`) puts the app in the chosen theme for Android too, whatever the phone's own setting, for what Android draws inside it (such as the menu on selected text) and for the background behind it. Things that belong to other apps, such as the keyboard and the share sheet, follow the phone. `<StatusBar>` and `<NavigationBar>` in the root layout set the colour of the system's icons. The splash screen is always dark, because Android shows it before the app can read the choice.

**Questions** ("Discard this workout?") use `confirm()` from `src/components/Confirm.tsx`, not React Native's `Alert`. Android's dialog has its own colours and font, puts an Arabic title on the left, and stays open when back is pressed.

The blue glow is two static gradients (React Native's `experimental_backgroundImage`). The web blurs what is behind its header and bars; the app uses solid surfaces instead, because live blur is expensive on Android.

### Typography

The web's four typefaces are in `assets/fonts` and are loaded from the app package before the splash screen goes away, so they need no connection and also work in Expo Go. If they could not be read, the app would open in the system font.

| | English, French | Arabic |
| --- | --- | --- |
| Text | Inter 400, 500, 600 | IBM Plex Sans Arabic 400, 500, 600 |
| Headings and large numbers | Inter Tight 600, 700 | Noto Kufi Arabic 600, 700 |

Each weight is its own font file, so set a weight with the `weight` prop of `Text`, not with `fontWeight`. Arabic has its own line heights, no letter-spacing and no capitals. Text follows the system font size up to 1.4×.

### Header and tab bar

`Screen` with the `tab` prop shows `AppHeader` (logo, source code, language, theme) and leaves room for `TabBar` and for an optional floating action bar. The tab bar stays clear of the gesture handle or the three-button bar, hides while the keyboard is open and reverses its order in Arabic. Android back returns to Train from any other tab, then leaves the app.

The icons, adaptive Android icon (including the monochrome layer for themed icons) and splash screen are generated from the web app's `public/logo.png`.

### Languages

English, French and Arabic, using the same dictionaries as the web app plus a small `mobile` section. The language follows the device unless it is changed from the header or on the Me tab; the choice is saved in SQLite. Exercise names and instructions come from `exercise_translations`, falling back to English. Western digits are kept in Arabic.

Arabic mirrors the layout without `I18nManager` or an app reload: each screen sets `direction: "rtl"`, the `Text` component right-aligns and drops letter-spacing and upper-casing (which Arabic doesn't use), and icons that point along the reading direction (arrows and side chevrons) are flipped, but not others such as Play, Swap or the logo. The body map is never mirrored. Numbers typed in inputs stay left-to-right.

### Opening screens once

Android delivers both taps of a double tap before the new screen covers the button. Buttons that open or close a screen go through `src/lib/nav.ts` (`openScreen`, `closeScreen`, `once`), which ignores a second request while a screen is still moving. Tabs don't need it: switching to the current tab does nothing.

### Saving

The stores for work in progress (Train, the player, cardio, the profile) save themselves to SQLite a moment after each change, and at once when it matters (a set is ticked, a workout ends) or when the app leaves the screen (`src/stores/persist.ts`). A write that fails stays pending and is tried again with the next one.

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

400 tests in 28 suites, all in Node with the network disabled. `jest.setup.ts` replaces `fetch` with a function that fails the test if anything tries to go online.

| Suite | Covers |
| --- | --- |
| `migrations` | Fresh schema, tables and indexes, idempotency, ordered partial upgrades, rollback of a failing migration, refusal of a newer schema |
| `seed` | 654 exercises with fr/ar for every id and matching step counts; full seed; checksum skip; re-seed on change; rollback of a failed seed; logged sessions untouched |
| `repositories` | Sessions (round-trip, cardio, paging, revisions, soft delete, last performance and history per exercise), favourites, weights (validation, one per day, pounds surviving the round trip), settings, localised exercise search and counts |
| `syncQueue` | Atomic outbox, rollback when queueing fails, coalescing, acknowledgements, in-flight writes, backoff |
| `sync` | Conflict rules; push, offline and partial-failure handling; pull with cursor paging and merges in both directions; remote deletions |
| `offline` | Cold start on a real database file: migrate, seed, write, "kill" the app, reopen with no re-seed and all data intact; workout generation with no network |
| `core` | Ported logic: prescriptions, generator constraints and swaps, cardio zones and sessions, e1RM and bests, targets and BMI, splits, i18n coverage (every key used in the code has a text) and locale choice |
| `platform` | Env gating, UUIDs and day ids, chunked SecureStore storage |
| `stores` | Boot to ready, boot failure (in the chosen language and theme), language and theme persistence, a damaged value, write-through log actions |
| `screens` | Tab screens render; language switching, and Arabic text aligned by layout direction rather than `textAlign`; boot error retry |
| `hermes` | Plural rules match `Intl.PluralRules` for English, French and Arabic; the translations work with `Intl.PluralRules` and `Intl.ListFormat` removed, as on Android's Hermes engine, and lists read the same |
| `workoutSession` | Catalog counts match the generator; workout titles; the player model: set pre-fill (also while typing one keystroke at a time), target reps, add/remove sets, navigation, volume, finishing in kg and lb, validation |
| `phase2Stores` | Train store (errors, generation, goal and count rebuilds, swap, alternatives, replace, reorder, remove); session store (rest timer, auto-advance, finish to SQLite and the sync queue with records, pounds, discard); **an unfinished workout and the Train flow restored after the app is killed** (real database file); a saved workout not offered again; a failed write tried again; damaged saved state ignored |
| `designSystem` | Dark and light define the same tokens; no colour literals in components; a font file for every weight used, and a system-font fallback; typefaces per language; the header's language menu and source link (and its failure); **switching the theme, keeping it, and a switch that can't be saved; readable contrast in both themes**; the tab bar's active tab, its sliding highlight, navigation and Arabic order |
| `nav` | A second tap while a screen opens or closes, a failed start, screens opened one after the other |
| `confirm` | The question before something is lost: going ahead once, cancelling with the button, a tap outside and back; both themes; Arabic |
| `release` | Signing with the upload key or the debug key, a changed Expo template, one version everywhere, permissions, keys kept out of Git |
| `phase2Screens` | The whole Train flow by taps, in English and Arabic; resume and replace prompts; exercise detail in French with instructions, favourite and swapping in an alternative; unknown exercise; a double tap starting one workout; the player: previous values, inputs, Arabic digits, French decimals, pre-fill, ticking, volume, rest timer, sets, navigation, units, finish with records, empty and discard; the rest hint shown only where it fits; rest countdown beeps and the end signal, and no beep for a rest that ended in the background |
| `cardioCore` | Maximum heart rate, zone boundaries with and without a resting rate, unusable values; profile validation; the structure and duration of all seven protocols; machine settings checked against the ACSM equations, limits and missing inputs; the timer: start, pause, resume, skip, finish, keep going, clock changes, end dates, damaged state; weekly totals |
| `cardioScreens` | On a real database: **a running and a paused session restored after the app is killed**, leftovers cleared, one record however often it is saved, a failed save kept, strength workouts untouched; the Cardio tab, plan and timer by taps, sounds and screen lock, pounds, Arabic |
| `planCore` | The six splits day by day against the web's, translated in full; the week's statuses, starting midweek and on a Sunday, week, month and year changes, week numbers, a start date in the future; matching workouts by local date in several time zones; **every day of two years in ten time zones**, including clocks that skip midnight; plan validation |
| `splitsScreens` | On a real database: **the plan restored after the app is killed**, other settings untouched; every split followed, changed and stopped by taps, the confirmations, history marking days once, midnight while the screen is open; the card on Train from building to "Done for today", the equipment step first, rest days, no plan; French and Arabic |
| `logCore` | Weekly totals across midnight, weeks and time zones; volume over 7 days; missing and damaged values; streaks through clock changes in five time zones; the 13-week calendar, new year included; the history queries, paging sessions with equal times, damaged cardio details; **records equal to the web's calculation over a random history**; speed with 2,000 sessions |
| `logScreens` | On a real database: every number for a mixed history, empty, after saving, after deleting, in pounds, after midnight and **after the app is killed**; running and discarded sessions not counted; choosing days by tap, arrows and screen reader; strength and cardio details, including sessions from the web; cancelling, repeating and failing to delete; more than 100 sessions; saved exercises; French, and Arabic from right to left |
| `profile` | Calories, protein, pace and BMI worked out by hand for every goal, the safety floor, what happens when each value is missing; the recommended split; goals in three languages; on a real database: **every change leaving heart rate, machine, cardio target, plan and unit alone**, clearing a field, the weight log and the profile in step, one entry per day; the goal's effect on Train |
| `weightCore` | Reading typed weights in kg and lb, rounding and limits; calendar days across clock changes; the 7-day average, weekly rate, periods, change, pace and target; the chart's geometry and scale |
| `meScreens` | On a real database: an empty and a full profile, each target following each change, following a recommended split, records shared with the Log; editing with invalid, unfinished and Arabic digits, pounds; logging on earlier days, repeated taps, deleting, periods; the report's failure message; **everything after the app is killed**; French and Arabic |
| `report` | Every section and number in English, French and Arabic, in kg and lb; an empty profile; names with HTML in them; 230 sessions; nothing loaded from the network; **a print that hangs, is slow, or never finishes**; sharing, saving, cancelling and failing |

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

### Phase 3 results (21 Dec 2026)

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass, 0 errors (strict) |
| `npm run lint` | Pass, 0 errors, 0 warnings |
| `npm test` | Pass, 107 of 107 tests in 14 suites |
| `npx expo-doctor` | Pass, 20 of 20 checks |
| `npm run data:manifest -- --check` | Pass |
| `npm run build:apk` | Pass from a clean prebuild in 7 minutes: `build/workoutnow-0.1.0.apk`, 56 MB, release build signed with the debug key (signature v2 verified), `arm64-v8a` and `armeabi-v7a`, min SDK 24, target SDK 36, six install-time permissions and no runtime permissions |
| Emulator, Android 17 | Installed and tested by hand; see [ANDROID.md](ANDROID.md#tested-environment) |

Bugs found on the emulator and fixed in Phase 3. None of them showed up in Jest, which runs on Node rather than on Android:

- The app stopped at launch: Hermes has no `Intl.PluralRules`. Plurals now use CLDR rules in `src/i18n/plural.ts`, checked against Node's `Intl` in the `hermes` suite.
- The app stopped at launch: the native tabs needed `expo-symbols` for their Android icons.
- A light-grey band behind the status bar on the tab screens. `Screen` now paints the area that the safe-area view insets away from.
- The chest and quads could not be selected on the body map: the outline paths caught the taps. The outlines now sit in their own layer that ignores touch.
- Arabic text was aligned to the left wherever it took the full width. `Text` set `textAlign: "right"`, which React Native reads as "end" inside a right-to-left layout.
- Typing a weight copied only the first keystroke into the later sets ("1" instead of "12.5").
- The photo of the next exercise in the player could stay blank: alternating the two frames restarted a download that had not finished. Frames now alternate only once both are cached.
- The keyboard stayed open over the rest timer after a set was ticked, and came back when the app was resumed.
- The "Set" column header broke mid-word in French and Arabic.

`scripts/build-android.sh` (then `build-apk.sh`) also restores `package.json` if prebuild fails, since prebuild rewrites its `android` and `ios` scripts.

### Phase 4 results (22 Dec 2026)

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass, 0 errors (strict) |
| `npm run lint` | Pass, 0 errors, 0 warnings |
| `npm test` | Pass, 117 of 117 tests in 15 suites |
| `npx expo-doctor` | Pass, 20 of 20 checks |
| `npm run data:manifest -- --check` | Pass |
| `npm run build:apk` | Pass from a clean prebuild: `build/workoutnow-0.1.0.apk`, 57 MB (56,839,836 bytes), 0.8 MB more than Phase 3, `arm64-v8a` and `armeabi-v7a` |
| Emulator, Android 17 | Compared with the web app at the same 411 × 914 size, in English, French and Arabic |

Found on the emulator and fixed in Phase 4:

- The blue glow was too large and cut off: Android ignores gradients whose centre has a negative position.
- The first letter of a shortened, centred Arabic line was cut.
- On a 320 dp screen the "Previous" column disappeared and long French labels were cut.
- Changing step kept the previous step's scroll position.

### Phase 5 results (22 Dec 2026)

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass, 0 errors (strict) |
| `npm run lint` | Pass, 0 errors, 0 warnings |
| `npm test` | Pass, 167 of 167 tests in 17 suites |
| `npx expo-doctor` | Pass, 20 of 20 checks |
| `npm run data:manifest -- --check` | Pass |
| `npm run build:apk` | Pass from a clean prebuild: `build/workoutnow-0.1.0.apk`, 57 MB (56,913,588 bytes), `arm64-v8a` and `armeabi-v7a` |
| Emulator, Android 17 | The Cardio flow in English, French and Arabic, at 411 dp and at 320 dp with 1.5× text; see [ANDROID.md](ANDROID.md#tested-environment) |

Found on the emulator and fixed in Phase 5: zone names and labels broke mid-word at 320 dp with large text (such rows now stack), and "4 × 4 min" was out of order in the Arabic block table.

### Phase 6 results (22 Dec 2026)

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass, 0 errors (strict) |
| `npm run lint` | Pass, 0 errors, 0 warnings |
| `npm test` | Pass, 229 of 229 tests in 19 suites |
| `npx expo-doctor` | Pass, 20 of 20 checks |
| `npm run data:manifest -- --check` | Pass |
| `npm run build:apk` | Pass from a clean prebuild: `build/workoutnow-0.1.0.apk`, 57 MB (56,937,916 bytes), `arm64-v8a` and `armeabi-v7a` |
| Emulator, Android 17 | Splits and the card on Train in English, French and Arabic, at 411 dp and at 320 dp with 1.5× text, on several dates set on the emulator's clock; see [ANDROID.md](ANDROID.md#tested-environment) |

Found on the emulator and fixed in Phase 6: the round buttons of the week turned square when a day changed from rest to training (on Android, a view that gains its background after mounting loses its rounded corners), and switching to Arabic left the filter row scrolled to its end.

### Phase 7 results (22 Dec 2026)

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass, 0 errors (strict) |
| `npm run lint` | Pass, 0 errors, 0 warnings |
| `npm test` | Pass, 282 of 282 tests in 21 suites |
| `npx expo-doctor` | Pass, 20 of 20 checks |
| `npm run data:manifest -- --check` | Pass |
| `npm run build:apk` | Pass from a clean prebuild: `build/workoutnow-0.1.0.apk`, 57 MB (56,982,876 bytes), `arm64-v8a` and `armeabi-v7a` |
| Emulator, Android 17 | The Log tab, history and saved exercises in English, French and Arabic, at 411 dp and at 320 dp with 1.5× text, with 20 sessions over seven weeks logged through the app (past dates set on the emulator's clock); see [ANDROID.md](ANDROID.md#tested-environment) |

Found on the emulator and fixed in Phase 7:

- The volume and cardio cards collapsed when their numbers changed, and the links below covered them. `flex-1` in a column without a fixed height has nothing to grow into on a second layout; the cards use `grow`.
- In Arabic, a workout title in English turned its whole line left to right, because Android takes a line's direction from its first letter. Such names are now isolated (`isolate` in `src/i18n/bidi.ts`).

### Phase 8 results (22 Dec 2026)

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass, 0 errors (strict) |
| `npm run lint` | Pass, 0 errors, 0 warnings |
| `npm test` | Pass, 349 of 349 tests in 25 suites, also with `TZ` set to Los Angeles, Auckland and Casablanca |
| `npx expo-doctor` | Pass, 20 of 20 checks |
| `npm run data:manifest -- --check` | Pass |
| `npm run build:apk` | Pass from a clean prebuild: `build/workoutnow-0.1.0.apk`, 57 MB (57,142,416 bytes), `arm64-v8a` and `armeabi-v7a` |
| Emulator, Android 17 | The Me tab, the profile and the PDF report in English, French and Arabic, at 411 dp and at 320 dp with 1.5× text, online and in airplane mode; see [ANDROID.md](ANDROID.md#tested-environment) |

Found on the emulator and fixed in Phase 8:

- The report failed, then hung, then showed an error when the folder picker was cancelled: the three Android details described in [Me and the PDF report](#me-and-the-pdf-report).
- Lists read "Chest, Back, Arms" instead of "Chest, Back and Arms", because Hermes has no `Intl.ListFormat`.
- At 320 dp with large text, French words broke inside the profile and target tiles; they now use the full width.
- A weight's error message was hidden by the keyboard; it now takes the place of the label above the field.

### Phase 9 results (22 Dec 2026)

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass, 0 errors (strict) |
| `npm run lint` | Pass, 0 errors, 0 warnings |
| `npm test` | Pass, 400 of 400 tests in 28 suites (Phase 8: 349 in 25). None removed; the tests that answered Android's dialog now answer the app's own |
| `npx expo-doctor` | Pass, 20 of 20 checks |
| `npm run data:manifest -- --check` | Pass, 654 exercises |
| `npm run build:release` | Pass from a clean prebuild: `workoutnow-1.0.0.apk` and `workoutnow-1.0.0.aab`, about 57 and 59 MB, version 1.0.0 (2), signed with the debug key |
| APK and App Bundle contents | Target API 36, minimum 24; no permission beyond those of Phase 8; 16 KB alignment of the APK and of every 64-bit library; `bundletool validate`; no key files, no cloud address or key in the JavaScript |
| Signing | Tried with a real Gradle run: no `keystore.properties` gives the debug key, a complete one its own key, an incomplete one stops the build |
| Emulator, Android 17 | First install, update from 0.1.0 with data, and the APKs made from the App Bundle; both themes in English, French and Arabic; see [ANDROID.md](ANDROID.md#tested-environment) |

What was found and fixed is in [PHASE-9-AUDIT.md](PHASE-9-AUDIT.md). Three of those only showed on the screen, not in the code: French and large text cut short in the player and its rest bar, digits from an Arabic keyboard ignored, and the tab bar's highlight swinging past the tab because Reanimated assumes a heavier spring than the web.

### Pending manual verification

The Phase 3 to 9 release APKs were tested by hand on an Android 17 emulator; [docs/ANDROID.md](ANDROID.md#tested-environment) lists what was covered. These still need a physical device:

- [ ] Rest-timer and cardio-timer sound (the emulator had no audio), with music playing, and with the ringer silenced on iOS, where the beeps are muted by design.
- [ ] How the vibrations feel (Android recorded them on the emulator).
- [ ] The screen staying on during a long workout.
- [ ] A 32-bit (`armeabi-v7a`) phone; phones with a camera cutout.
- [ ] Android 11 and older, where React Native cannot turn photos grey: unselected equipment and list photos stay in colour there.
- [ ] The keyboard, the back gesture and the share sheet of a phone maker's own Android (Samsung, Xiaomi…). The [phone checklist](PHONE-CHECKLIST.md) covers all of this in order.
- [ ] iOS: Expo Go and a standalone build, the header and floating tab bar, the Arabic layout.
