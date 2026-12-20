import { LATEST_VERSION, MIGRATIONS, migrate, schemaVersion, type Migration } from "@/db/migrations";
import { openNodeDb } from "@/test/nodeDb";

const names = async (db: ReturnType<typeof openNodeDb>, type: "table" | "index") =>
  (await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = ? AND name NOT LIKE 'sqlite_%' ORDER BY name", [type])).map((r) => r.name);

describe("migrations", () => {
  it("creates the full schema on a fresh database", async () => {
    const db = openNodeDb();
    expect(await schemaVersion(db)).toBe(0);
    expect(await migrate(db)).toEqual(MIGRATIONS.map((m) => m.version));
    expect(await schemaVersion(db)).toBe(LATEST_VERSION);
    expect(await names(db, "table")).toEqual([
      "dataset_meta", "exercise_muscles", "exercise_translations", "exercises", "favorites",
      "session_exercises", "session_sets", "sessions", "settings", "sync_queue", "weights",
    ]);
    expect(await names(db, "index")).toEqual(
      expect.arrayContaining([
        "idx_exercise_muscles_muscle", "idx_exercises_equipment", "idx_exercises_name",
        "idx_session_exercises_exercise", "idx_sessions_completed", "idx_sync_queue_due",
      ])
    );
  });

  it("is idempotent", async () => {
    const db = openNodeDb();
    await migrate(db);
    expect(await migrate(db)).toEqual([]);
    expect(await schemaVersion(db)).toBe(LATEST_VERSION);
  });

  it("applies only pending migrations, in order", async () => {
    const db = openNodeDb();
    const steps: Migration[] = [
      { version: 1, name: "a", sql: "CREATE TABLE a (x INTEGER);" },
      { version: 2, name: "b", sql: "ALTER TABLE a ADD COLUMN y TEXT;" },
    ];
    expect(await migrate(db, steps.slice(0, 1))).toEqual([1]);
    expect(await migrate(db, steps)).toEqual([2]);
    await db.runAsync("INSERT INTO a (x, y) VALUES (1, 'ok')");
  });

  it("rolls back a failing migration and keeps the previous version", async () => {
    const db = openNodeDb();
    const steps: Migration[] = [
      { version: 1, name: "ok", sql: "CREATE TABLE a (x INTEGER);" },
      { version: 2, name: "broken", sql: "CREATE TABLE b (x INTEGER); INSERT INTO missing VALUES (1);" },
    ];
    await expect(migrate(db, steps)).rejects.toThrow(/missing/);
    expect(await schemaVersion(db)).toBe(1);
    expect(await names(db, "table")).toEqual(["a"]);
  });

  it("refuses to open a database from a newer app version", async () => {
    const db = openNodeDb();
    await db.execAsync(`PRAGMA user_version = ${LATEST_VERSION + 1}`);
    await expect(migrate(db)).rejects.toThrow(/newer than this app/);
  });
});
