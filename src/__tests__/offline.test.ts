// Cold start and persistence on a real database file, with the network disabled (jest.setup.ts).
import fs from "fs";
import os from "os";
import path from "path";
import { DATASET } from "@/data/dataset";
import { bootDatabase, resetDatabaseForTests } from "@/db";
import { generate } from "@/core/generator";
import { openNodeDb, type NodeDb } from "@/test/nodeDb";
import { sampleSession } from "@/test/helpers";

const offlineFetch = (globalThis as unknown as { __offlineFetch: jest.Mock }).__offlineFetch;

describe("offline cold start and persistence", () => {
  let dir: string;
  let file: string;
  const opened: NodeDb[] = [];
  const open = async () => {
    const db = openNodeDb(file);
    opened.push(db);
    return db;
  };

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "wn-"));
    file = path.join(dir, "workoutnow.db");
    offlineFetch.mockClear();
    resetDatabaseForTests();
  });
  afterEach(() => {
    opened.splice(0).forEach((d) => d.close());
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("first launch migrates and seeds; data survives a restart without re-seeding", async () => {
    const first = await bootDatabase(open, DATASET);
    expect(first.migrations).toEqual([1]);
    expect(first.seed.seeded).toBe(true);
    await first.repos.sessions.save(sampleSession());
    await first.repos.favorites.add({ id: "Push_Up", name: "Push-Up" });
    await first.repos.weights.set("2026-12-20", 80.4);
    await first.repos.settings.set("locale", "ar");
    opened.splice(0).forEach((d) => d.close()); // app killed

    resetDatabaseForTests();
    const second = await bootDatabase(open, DATASET);
    expect(second.migrations).toEqual([]);
    expect(second.seed.seeded).toBe(false);
    expect(await second.repos.exercises.count()).toBe(654);
    expect(await second.repos.sessions.get(sampleSession().id)).toMatchObject({ title: "Push", exercises: expect.any(Array) });
    expect(await second.repos.favorites.list()).toEqual([{ id: "Push_Up", name: "Push-Up" }]);
    expect(await second.repos.weights.list()).toEqual([{ date: "2026-12-20", kg: 80.4 }]);
    expect(await second.repos.settings.get("locale", "en")).toBe("ar");
    expect(await second.repos.syncQueue.count()).toBe(3);
    expect(offlineFetch).not.toHaveBeenCalled();
  });

  it("builds a workout from bundled data with no network", () => {
    const { exercises, missing } = generate({ equipment: ["dumbbell", "body only"], muscles: ["chest", "biceps", "quadriceps"], goal: "muscle", count: 6 });
    expect(exercises.length).toBeGreaterThanOrEqual(3);
    expect(missing).toEqual([]);
    for (const e of exercises) expect(["dumbbell", "body only"]).toContain(e.equipment);
    expect(offlineFetch).not.toHaveBeenCalled();
  });
});
