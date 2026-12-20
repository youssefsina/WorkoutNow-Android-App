import { DATASET } from "@/data/dataset";
import manifest from "@/data/manifest.json";
import { migrate } from "@/db/migrations";
import { seedExercises, seededChecksum } from "@/db/seed";
import { openNodeDb } from "@/test/nodeDb";
import { tinyDataset } from "@/test/helpers";

const count = async (db: ReturnType<typeof openNodeDb>, sql: string) => (await db.getFirstAsync<{ n: number }>(sql))!.n;

describe("exercise dataset", () => {
  it("bundles 654 exercises with French and Arabic for every one", () => {
    expect(DATASET.exercises).toHaveLength(654);
    expect(manifest.exercises).toBe(654);
    const ids = new Set(DATASET.exercises.map((e) => e.id));
    expect(ids.size).toBe(654);
    for (const locale of ["fr", "ar"]) {
      const t = DATASET.translations[locale];
      expect(Object.keys(t).sort()).toEqual([...ids].sort());
      for (const e of DATASET.exercises) expect(t[e.id].instructions).toHaveLength(e.instructions.length);
    }
  });
});

describe("seeding", () => {
  it("seeds the full catalogue in one pass", async () => {
    const db = openNodeDb();
    await migrate(db);
    const r = await seedExercises(db, DATASET);
    expect(r).toEqual({ seeded: true, exercises: 654, translations: 1308 });
    expect(await count(db, "SELECT COUNT(*) AS n FROM exercises")).toBe(654);
    expect(await count(db, "SELECT COUNT(*) AS n FROM exercise_translations")).toBe(1308);
    expect(await count(db, "SELECT COUNT(DISTINCT exercise_id) AS n FROM exercise_muscles WHERE role = 'primary'")).toBe(654);
    expect(await seededChecksum(db)).toBe(DATASET.checksum);
  });

  it("skips seeding when the checksum is unchanged", async () => {
    const db = openNodeDb();
    await migrate(db);
    await seedExercises(db, tinyDataset());
    await db.runAsync("UPDATE exercises SET name = 'edited' WHERE id = 'Push_Up'");
    expect((await seedExercises(db, tinyDataset())).seeded).toBe(false);
    expect((await db.getFirstAsync<{ name: string }>("SELECT name FROM exercises WHERE id = 'Push_Up'"))!.name).toBe("edited");
  });

  it("replaces the catalogue when the dataset changes", async () => {
    const db = openNodeDb();
    await migrate(db);
    await seedExercises(db, tinyDataset("v1"));
    const next = tinyDataset("v2");
    next.exercises = next.exercises.filter((e) => e.id === "Barbell_Curl");
    expect((await seedExercises(db, next)).seeded).toBe(true);
    expect(await count(db, "SELECT COUNT(*) AS n FROM exercises")).toBe(1);
    expect(await count(db, "SELECT COUNT(*) AS n FROM exercise_translations")).toBe(0);
    expect(await count(db, "SELECT COUNT(*) AS n FROM exercise_muscles WHERE exercise_id = 'Push_Up'")).toBe(0);
  });

  it("keeps the previous catalogue if a seed fails part-way", async () => {
    const db = openNodeDb();
    await migrate(db);
    await seedExercises(db, tinyDataset("v1"));
    const broken = tinyDataset("v2");
    broken.exercises.push({ ...broken.exercises[0] }); // duplicate primary key
    await expect(seedExercises(db, broken)).rejects.toThrow();
    expect(await count(db, "SELECT COUNT(*) AS n FROM exercises")).toBe(2);
    expect(await seededChecksum(db)).toBe("v1");
  });

  it("does not touch logged sessions when re-seeding", async () => {
    const db = openNodeDb();
    await migrate(db);
    await seedExercises(db, tinyDataset("v1"));
    await db.runAsync(
      "INSERT INTO sessions (id, kind, title, completed_at, updated_at) VALUES ('s1', 'strength', 'Push', '2026-12-01', '2026-12-01')"
    );
    await db.runAsync("INSERT INTO session_exercises (session_id, position, exercise_id, name) VALUES ('s1', 0, 'Push_Up', 'Push-Up')");
    await seedExercises(db, tinyDataset("v2"));
    expect(await count(db, "SELECT COUNT(*) AS n FROM session_exercises")).toBe(1);
  });
});
