#!/usr/bin/env node
// Writes src/data/manifest.json: a checksum of the bundled exercise dataset and its translations.
// The app re-seeds SQLite whenever the checksum changes, so edit data, then run `npm run data:manifest`.
// `--check` exits non-zero if the manifest is stale (used by `npm run verify`).
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const dir = path.join(__dirname, "..", "src", "data");
const files = ["exercises.json", "i18n/exercises.fr.json", "i18n/exercises.ar.json"];
const hash = crypto.createHash("sha256");
for (const f of files) hash.update(f).update(fs.readFileSync(path.join(dir, f)));

const exercises = JSON.parse(fs.readFileSync(path.join(dir, "exercises.json"), "utf8"));
const manifest = {
  checksum: hash.digest("hex").slice(0, 16),
  exercises: exercises.length,
  locales: ["en", "fr", "ar"],
  source: "free-exercise-db by yuhonas (Unlicense), curated by WorkoutNow; fr/ar translations by WorkoutNow contributors (MIT)",
};

const out = path.join(dir, "manifest.json");
const next = JSON.stringify(manifest, null, 2) + "\n";
if (process.argv.includes("--check")) {
  const cur = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "";
  if (cur !== next) {
    console.error("src/data/manifest.json is stale. Run: npm run data:manifest");
    process.exit(1);
  }
  console.log(`dataset manifest ok (${manifest.checksum}, ${manifest.exercises} exercises)`);
} else {
  fs.writeFileSync(out, next);
  console.log(`wrote ${path.relative(process.cwd(), out)} (${manifest.checksum})`);
}
