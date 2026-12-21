# Notices and attribution

WorkoutNow Mobile is released under the [MIT License](LICENSE) © WorkoutNow contributors.
It shares its workout logic, translations and exercise data with the WorkoutNow web app.

## Exercise data

`src/data/exercises.json` is derived from **[free-exercise-db](https://github.com/yuhonas/free-exercise-db)**
by yuhonas, released under the **Unlicense** (public domain). WorkoutNow curates it (654 of the
original exercises, normalised fields, a few staple flags).

Exercise images are not bundled; when shown they are loaded from the same project
(`https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/<id>/<n>.jpg`), also Unlicense.

## Translations

`src/data/i18n/exercises.fr.json`, `src/data/i18n/exercises.ar.json` and the interface
dictionaries in `src/i18n/dict/` were written for WorkoutNow and are MIT-licensed with the code.

## Icons, body map and sounds

- The interface icons in `src/components/icons/data.ts` are path data from **[Lucide](https://lucide.dev)**
  (ISC License, © Lucide Contributors). The equipment icons and the body map
  (`src/features/train/body/paths.ts`) come from the WorkoutNow web app, MIT.
- The rest-timer sounds in `assets/sounds/` are plain sine tones generated for WorkoutNow, MIT.

## Science

Training and cardio numbers in `src/core/` cite their sources inline (ACSM, WHO 2020,
Helms et al. 2014, Morton et al. 2018, Mifflin–St Jeor, Epley, and others).

## Third-party software

Dependencies keep their own licences; see each package in `node_modules` (all permissive:
MIT, Apache-2.0, BSD).
