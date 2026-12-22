# Phase 9: audit and plan

What was found in the app after Phase 8 (`main` at `85c20f4`), in order of priority, and what became of it. Everything was checked on the code and on an Android 17 emulator; the results are in [ARCHITECTURE.md](ARCHITECTURE.md#phase-9-results-22-dec-2026).

**Starting point:** typecheck, lint, 349 tests in 25 suites, Expo Doctor (20 checks) and the exercise data check all passed. `main` matched GitHub.

## Fixed

| | Found | Done |
| --- | --- | --- |
| **1** | **Two quick taps opened a screen twice.** On *Start workout*, the second tap offered to replace the workout the first had just started | One guard for every button that opens or closes a screen (`src/lib/nav.ts`) |
| **2** | **The keyboard covered the lower sets** in the workout player | The list moves above the keyboard and stays scrollable |
| **3** | **A write to the database that failed was forgotten** until the next change | It stays pending and is tried again |
| **4** | **A workout could be offered again after it was saved**, if the app was killed right after saving | A workout already in the log is dropped at start |
| **5** | **Digits typed with an Arabic keyboard were ignored** in the workout player | Converted, as in the profile and the weight log |
| **6** | **No light theme**: the button in the header said it was coming | Complete, on every screen; the choice is kept |
| **7** | **Android's own dialogs** ignored the theme, put Arabic titles on the left, and back didn't close them | One dialog of the app's own (`src/components/Confirm.tsx`) |
| **8** | **Technical messages in English** ("disk I/O error") in French and Arabic, also when the app can't start | Translated; the technical detail stays, small, on the start-up error screen |
| **9** | **Grey text too faint** on some surfaces in the dark theme | At least 4.5:1 in both themes, checked by tests |
| **10** | **Splash logo with notched corners** | Redrawn outline |
| **11** | Navigation bar icons kept the colour they had at start-up | They follow the theme, for gestures and three buttons |
| **12** | At 320 dp: last time's reps cut off in the player, "~ …" in the bar on Train. In French, or with large text: the rest bar's hint, the exercise details, column headings and step names cut short, and "Repos" broken inside the word | The reps take a second line, both bars show what fits, headings shrink to fit and the details wrap. The summary under each step is still shortened with "…", as on the web |
| **13** | French: "Aucun exercice Grands dorsaux", a tab called by another name, no space before a colon, decimal points in the player. Arabic: "10 × 12.5" for 12.5 × 10 | Corrected |
| **14** | Release: always signed with the debug key, no App Bundle script, keys not covered by `.gitignore`, version still 0.1.0 | Signing with your own key, `build:aab`, `.gitignore`, version 1.0.0 (2) |
| **15** | The highlight in the tab bar swung past the tab and took about a second to settle | Same spring as the web: 0.2 s, no swing |

## Looked at and left alone

- **Workout, cardio, plan, target and record calculations.** No bug found.
- **Ticking a set without typing a weight** records 0 kg, although the box shows last time's weight in grey. The web app does the same.
- **A workout keeps the name of the language it was built in** ("Push"), as on the web.
- **The splash screen is always dark**: Android shows it before the app can read the chosen theme.
- **Portrait only.** The app never rotates, so there is no rotation to handle.
- **Database schema.** No change was needed, so there is no new migration.
- **Cloud sync** stays off.
- **Code shrinking (R8)** is on, Expo's default for release builds. The App Bundle carries the file Google Play needs to make crash reports readable.

## Needs a person

A real phone ([checklist](PHONE-CHECKLIST.md)), an upload key, and a Google Play account ([RELEASE.md](RELEASE.md)).
