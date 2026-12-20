// Seeds the exercise catalogue from the bundled dataset. Runs on boot and is a no-op unless the
// dataset checksum changed, so updating the JSON (and its manifest) refreshes every install.
// The whole seed is one transaction: a crash mid-seed leaves the previous catalogue intact.

import type { Dataset } from "@/data/dataset";
import type { BindValue, Db } from "./types";

const CHECKSUM_KEY = "exercise_dataset_checksum";
const BATCH = 100;

export interface SeedResult {
  seeded: boolean;
  exercises: number;
  translations: number;
}

async function insertMany(db: Db, head: string, cols: number, rows: BindValue[][]) {
  const one = `(${new Array(cols).fill("?").join(",")})`;
  for (let i = 0; i < rows.length; i += BATCH) {
    const chunk = rows.slice(i, i + BATCH);
    await db.runAsync(`${head} VALUES ${chunk.map(() => one).join(",")}`, chunk.flat());
  }
}

export async function seededChecksum(db: Db): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM dataset_meta WHERE key = ?", [CHECKSUM_KEY]);
  return row?.value ?? null;
}

export async function seedExercises(db: Db, data: Dataset, { force = false } = {}): Promise<SeedResult> {
  if (!force && (await seededChecksum(db)) === data.checksum) {
    return { seeded: false, exercises: data.exercises.length, translations: 0 };
  }

  const exRows: BindValue[][] = [];
  const muscleRows: BindValue[][] = [];
  const trRows: BindValue[][] = [];
  for (const e of data.exercises) {
    exRows.push([
      e.id, e.name, e.level, e.mechanic, e.force ?? null, e.equipment, e.category,
      JSON.stringify(e.primary), JSON.stringify(e.secondary), JSON.stringify(e.instructions), e.staple ? 1 : 0,
    ]);
    for (const m of new Set(e.primary)) muscleRows.push([e.id, m, "primary"]);
    for (const m of new Set(e.secondary)) muscleRows.push([e.id, m, "secondary"]);
  }
  const ids = new Set(data.exercises.map((e) => e.id));
  for (const [locale, table] of Object.entries(data.translations)) {
    for (const [id, t] of Object.entries(table)) {
      if (ids.has(id)) trRows.push([id, locale, t.name, JSON.stringify(t.instructions)]);
    }
  }

  await db.transaction(async (tx) => {
    // Children first; logged sessions reference exercise ids by value, so they are unaffected.
    await tx.execAsync("DELETE FROM exercise_translations; DELETE FROM exercise_muscles; DELETE FROM exercises;");
    await insertMany(
      tx,
      "INSERT INTO exercises (id, name, level, mechanic, force, equipment, category, primary_json, secondary_json, instructions_json, staple)",
      11,
      exRows
    );
    await insertMany(tx, "INSERT INTO exercise_muscles (exercise_id, muscle, role)", 3, muscleRows);
    await insertMany(tx, "INSERT INTO exercise_translations (exercise_id, locale, name, instructions_json)", 4, trRows);
    await tx.runAsync("INSERT OR REPLACE INTO dataset_meta (key, value) VALUES (?, ?)", [CHECKSUM_KEY, data.checksum]);
  });

  return { seeded: true, exercises: exRows.length, translations: trRows.length };
}
