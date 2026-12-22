import { DATASET } from "@/data/dataset";
import { seedExercises } from "@/db/seed";
import { clock } from "@/lib/clock";
import { fakeClock, freshRepos, sampleSession } from "@/test/helpers";

const realNow = clock.now;
let fc: ReturnType<typeof fakeClock>;
beforeEach(() => {
  fc = fakeClock();
  clock.now = fc.now;
});
afterAll(() => {
  clock.now = realNow;
});

describe("sessions", () => {
  it("round-trips a session with exercises and sets", async () => {
    const { repos } = await freshRepos();
    const s = sampleSession();
    await repos.sessions.save(s);
    expect(await repos.sessions.get(s.id)).toEqual({ ...s, synced: false });
    expect(await repos.sessions.count()).toBe(1);
  });

  it("round-trips a cardio session", async () => {
    const { repos } = await freshRepos();
    const s = sampleSession({ id: "c1", kind: "cardio", title: "Zone 2", exercises: [], volumeKg: 0, goal: undefined, cardio: { sessionId: "zone2", modality: "bike", zoneMinutes: [5, 30, 5, 0, 0] } });
    await repos.sessions.save(s);
    const { goal: _g, ...expected } = s;
    expect(await repos.sessions.get("c1")).toEqual({ ...expected, synced: false });
  });

  it("lists newest first and pages with `before`", async () => {
    const { repos } = await freshRepos();
    for (const [i, day] of ["2026-12-01", "2026-12-03", "2026-12-02"].entries()) {
      await repos.sessions.save(sampleSession({ id: `s${i}`, completedAt: `${day}T10:00:00.000Z` }));
    }
    expect((await repos.sessions.list()).map((s) => s.id)).toEqual(["s1", "s2", "s0"]);
    expect((await repos.sessions.list({ before: "2026-12-02T10:00:00.000Z" })).map((s) => s.id)).toEqual(["s0"]);
    expect((await repos.sessions.list({ limit: 1 })).map((s) => s.id)).toEqual(["s1"]);
  });

  it("replaces exercises when a session is saved again and bumps its revision", async () => {
    const { repos } = await freshRepos();
    const s = sampleSession();
    await repos.sessions.save(s);
    await repos.sessions.save({ ...s, exercises: s.exercises.slice(1) });
    expect((await repos.sessions.get(s.id))!.exercises).toHaveLength(1);
    expect((await repos.syncQueue.get("session", s.id))!.rev).toBe(2);
  });

  it("soft-deletes with a tombstone and queues the delete", async () => {
    const { db, repos } = await freshRepos();
    const s = sampleSession();
    await repos.sessions.save(s);
    expect(await repos.sessions.remove(s.id)).toBe(true);
    expect(await repos.sessions.remove(s.id)).toBe(false);
    expect(await repos.sessions.get(s.id)).toBeNull();
    expect(await repos.sessions.list()).toEqual([]);
    expect((await db.getFirstAsync<{ deleted_at: string }>("SELECT deleted_at FROM sessions WHERE id = ?", [s.id]))!.deleted_at).toBeTruthy();
    expect(await repos.syncQueue.get("session", s.id)).toMatchObject({ op: "delete", rev: 2, payload: null });
  });
});

describe("favorites", () => {
  it("toggles on and off and can be re-added", async () => {
    const { repos } = await freshRepos();
    const fav = { id: "Push_Up", name: "Push-Up", focus: "chest" };
    expect(await repos.favorites.toggle(fav)).toBe(true);
    expect(await repos.favorites.list()).toEqual([fav]);
    expect(await repos.favorites.toggle(fav)).toBe(false);
    expect(await repos.favorites.list()).toEqual([]);
    expect(await repos.syncQueue.get("favorite", "Push_Up")).toMatchObject({ op: "delete", rev: 2 });
    await repos.favorites.add(fav);
    expect(await repos.favorites.has("Push_Up")).toBe(true);
    expect(await repos.syncQueue.get("favorite", "Push_Up")).toMatchObject({ op: "upsert", rev: 3 });
  });

  it("adding an existing favourite is a no-op", async () => {
    const { repos } = await freshRepos();
    await repos.favorites.add({ id: "Push_Up", name: "Push-Up" });
    await repos.favorites.add({ id: "Push_Up", name: "Push-Up" });
    expect((await repos.syncQueue.get("favorite", "Push_Up"))!.rev).toBe(1);
  });
});

describe("weights", () => {
  it("keeps one entry per day, oldest first, rounded to 10 g so pounds survive", async () => {
    const { repos } = await freshRepos();
    await repos.weights.set("2026-12-02", 81.94);
    await repos.weights.set("2026-12-01", 82.5);
    await repos.weights.set("2026-12-02", 180 / 2.20462);
    expect(await repos.weights.list()).toEqual([
      { date: "2026-12-01", kg: 82.5 },
      { date: "2026-12-02", kg: 81.65 },
    ]);
    expect(await repos.weights.latest()).toEqual({ date: "2026-12-02", kg: 81.65 });
  });

  it("rejects bad input", async () => {
    const { repos } = await freshRepos();
    await expect(repos.weights.set("02/12/2026", 80)).rejects.toThrow(/Invalid day/);
    await expect(repos.weights.set("2026-12-02", 0)).rejects.toThrow(/Invalid weight/);
    await expect(repos.weights.set("2026-12-02", Number.NaN)).rejects.toThrow(/Invalid weight/);
  });

  it("removes an entry", async () => {
    const { repos } = await freshRepos();
    await repos.weights.set("2026-12-01", 82);
    await repos.weights.remove("2026-12-01");
    expect(await repos.weights.list()).toEqual([]);
  });
});

describe("settings", () => {
  it("stores JSON values with a fallback", async () => {
    const { repos } = await freshRepos();
    expect(await repos.settings.get("unit", "kg")).toBe("kg");
    await repos.settings.set("profile", { age: 30, goal: "muscle" });
    expect(await repos.settings.get("profile", null)).toEqual({ age: 30, goal: "muscle" });
    await repos.settings.remove("profile");
    expect(await repos.settings.get("profile", null)).toBeNull();
  });
});

describe("exercises", () => {
  let repos: Awaited<ReturnType<typeof freshRepos>>["repos"];
  beforeAll(async () => {
    ({ repos } = await freshRepos());
    await seedExercises(repos.db, DATASET);
  });

  it("returns localised text with English fallback fields", async () => {
    const en = await repos.exercises.get("Barbell_Curl");
    const fr = await repos.exercises.get("Barbell_Curl", "fr");
    const ar = await repos.exercises.get("Barbell_Curl", "ar");
    expect(en!.name).toBe("Barbell Curl");
    expect(fr!.name).toBe(DATASET.translations.fr.Barbell_Curl.name);
    expect(ar!.instructions).toEqual(DATASET.translations.ar.Barbell_Curl.instructions);
    expect(fr!.primary).toEqual(en!.primary);
    expect(await repos.exercises.get("Nope")).toBeNull();
  });

  it("filters by primary muscle and equipment", async () => {
    const rows = await repos.exercises.search({ muscles: ["biceps"], equipment: ["dumbbell"], limit: 500 });
    const expected = DATASET.exercises.filter((e) => e.primary.includes("biceps") && e.equipment === "dumbbell");
    expect(rows.map((r) => r.id).sort()).toEqual(expected.map((e) => e.id).sort());
  });

  it("searches names in the chosen language", async () => {
    const fr = DATASET.translations.fr.Barbell_Curl.name;
    const rows = await repos.exercises.search({ locale: "fr", text: fr, limit: 10 });
    expect(rows.map((r) => r.id)).toContain("Barbell_Curl");
  });

  it("counts exercises per muscle", async () => {
    const counts = await repos.exercises.countsByMuscle();
    expect(counts.chest).toBe(DATASET.exercises.filter((e) => e.primary.includes("chest")).length);
    const withBarbell = await repos.exercises.countsByMuscle(["barbell"]);
    expect(withBarbell.chest).toBeLessThan(counts.chest);
  });
});

describe("sessions › history queries", () => {
  it("returns the latest logged sets per exercise, skipping deleted and set-less sessions", async () => {
    const { repos } = await freshRepos();
    await repos.sessions.save(sampleSession({ id: "old", completedAt: "2026-12-01T10:00:00.000Z" }));
    await repos.sessions.save(
      sampleSession({ id: "new", completedAt: "2026-12-10T10:00:00.000Z", exercises: [{ id: "Push_Up", name: "Push-Up", sets: [{ reps: 20, weightKg: 0 }] }] })
    );
    await repos.sessions.save(sampleSession({ id: "deleted", completedAt: "2026-12-15T10:00:00.000Z", exercises: [{ id: "Push_Up", name: "Push-Up", sets: [{ reps: 99, weightKg: 0 }] }] }));
    await repos.sessions.remove("deleted");
    await repos.sessions.save(sampleSession({ id: "empty", completedAt: "2026-12-16T10:00:00.000Z", exercises: [{ id: "Push_Up", name: "Push-Up", sets: [] }] }));

    const prev = await repos.sessions.lastPerformance(["Push_Up", "Barbell_Bench_Press_-_Medium_Grip", "Never_Done"]);
    expect(prev).toEqual({
      Push_Up: [{ reps: 20, weightKg: 0 }],
      "Barbell_Bench_Press_-_Medium_Grip": [{ reps: 8, weightKg: 60 }, { reps: 8, weightKg: 62.5 }],
    });
    expect(await repos.sessions.lastPerformance([])).toEqual({});
    expect((await repos.sessions.historyFor(["Push_Up"])).map((s) => s.id)).toEqual(["empty", "new", "old"]);
  });
});
