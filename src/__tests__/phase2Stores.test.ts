// Train flow and workout session stores, including persistence across an app restart.
import fs from "fs";
import os from "os";
import path from "path";
import { DATASET } from "@/data/dataset";
import { repos, resetDatabaseForTests } from "@/db";
import { setActiveLocale } from "@/i18n";
import { useAppStore } from "@/stores/app";
import { useLogStore } from "@/stores/log";
import { flushAll } from "@/stores/persist";
import { ACTIVE_SESSION_KEY, restLeft, useSessionStore } from "@/stores/session";
import { TRAIN_DEFAULTS, TRAIN_STATE_KEY, useTrainStore } from "@/stores/train";
import { openNodeDb, type NodeDb } from "@/test/nodeDb";

const resetStores = () => {
  resetDatabaseForTests();
  setActiveLocale("en");
  useAppStore.setState({ status: "idle", error: null, locale: "en", exerciseCount: 0 });
  useLogStore.setState({ sessions: [], favorites: [], weights: [], pendingSync: 0, hydrated: false });
  useTrainStore.setState({ ...TRAIN_DEFAULTS, error: null, hydrated: false });
  useSessionStore.setState({ active: null, restUntil: null, restTotal: 0, unit: "kg", previous: {}, hydrated: false });
};

async function bootWith(db: NodeDb) {
  resetStores();
  await useAppStore.getState().boot({ open: async () => db, dataset: DATASET });
  expect(useAppStore.getState().status).toBe("ready");
}

const buildArms = () => {
  const t = useTrainStore.getState();
  t.setEquipment(["dumbbell", "barbell", "cable"]);
  t.setMuscles(["biceps", "triceps"]);
  t.setCount(4);
  expect(useTrainStore.getState().build()).toBe(true);
};

describe("train store", () => {
  beforeEach(async () => bootWith(openNodeDb()));

  it("explains why it can't build", () => {
    expect(useTrainStore.getState().build()).toBe(false);
    expect(useTrainStore.getState().error).toMatch(/at least one/);
    // Find a muscle with no exercises for one piece of equipment.
    const { MUSCLES } = jest.requireActual("@/core/muscles");
    const { catalogCounts } = jest.requireActual("@/core/catalog");
    const eq = "exercise ball";
    const muscle = MUSCLES.map((m: { key: string }) => m.key).find((k: string) => !catalogCounts([eq]).byMuscle[k]);
    expect(muscle).toBeDefined();
    useTrainStore.getState().setEquipment([eq]);
    useTrainStore.getState().setMuscles([muscle]);
    expect(useTrainStore.getState().build()).toBe(false);
    expect(useTrainStore.getState().missing).toEqual([muscle]);
    expect(useTrainStore.getState().error).toMatch(/No exercises match/);
  });

  it("builds a workout on-device that fits the equipment and goal", () => {
    buildArms();
    const { workout, step } = useTrainStore.getState();
    expect(step).toBe(2);
    expect(workout.length).toBeGreaterThanOrEqual(2);
    for (const e of workout) {
      expect(["dumbbell", "barbell", "cable"]).toContain(e.equipment);
      expect(["biceps", "triceps"]).toContain(e.focus);
    }
  });

  it("rebuilds when the goal or count changes", () => {
    buildArms();
    useTrainStore.getState().setGoal("strength");
    expect(useTrainStore.getState().workout[0].reps).toMatch(/^[3-6]/);
    useTrainStore.getState().setCount(99);
    expect(useTrainStore.getState().count).toBe(12);
    useTrainStore.getState().setCount(0);
    expect(useTrainStore.getState().count).toBe(3);
  });

  it("swaps, lists alternatives, replaces, reorders and removes", () => {
    buildArms();
    const before = useTrainStore.getState().workout.map((e) => e.id);
    expect(useTrainStore.getState().swap(0)).toBe(true);
    const after = useTrainStore.getState().workout;
    expect(after[0].id).not.toBe(before[0]);
    expect(after[0].focus).toBe(useTrainStore.getState().workout[0].focus);
    expect(new Set(after.map((e) => e.id)).size).toBe(after.length);

    const alts = useTrainStore.getState().alternatives(1);
    expect(alts.length).toBeGreaterThan(0);
    expect(alts.map((a) => a.id)).not.toContain(after[1].id);
    useTrainStore.getState().replaceAt(1, alts[0]);
    expect(useTrainStore.getState().workout[1].id).toBe(alts[0].id);

    useTrainStore.getState().move(0, 1);
    expect(useTrainStore.getState().workout[1].id).toBe(after[0].id);
    useTrainStore.getState().removeAt(0);
    expect(useTrainStore.getState().workout).toHaveLength(after.length - 1);
    expect(useTrainStore.getState().swap(99)).toBe(false);
  });

  it("says when there is no other option to swap in", () => {
    useTrainStore.getState().setEquipment(["e-z curl bar"]);
    useTrainStore.getState().setMuscles(["forearms"]);
    useTrainStore.getState().build();
    const n = useTrainStore.getState().alternatives(0).length;
    if (n === 0) expect(useTrainStore.getState().swap(0)).toBe(false);
  });
});

describe("session store", () => {
  beforeEach(async () => {
    await bootWith(openNodeDb());
    buildArms();
  });

  it("starts a workout, tracks sets and runs the rest timer", async () => {
    const { workout } = useTrainStore.getState();
    await useSessionStore.getState().start("Arms", "muscle", workout);
    const s = useSessionStore.getState();
    expect(s.active!.exercises).toHaveLength(workout.length);
    s.updateSet(0, 0, { weight: "20", reps: "10" });
    expect(useSessionStore.getState().active!.exercises[0].sets[1].weight).toBe("20");
    expect(s.toggleDone(0, 0)).toBe(true);
    const st = useSessionStore.getState();
    expect(restLeft(st.restUntil)).toBe(workout[0].rest);
    expect(st.restTotal).toBe(workout[0].rest);
    st.addRest(15);
    expect(useSessionStore.getState().restTotal).toBe(workout[0].rest + 15);
    st.addRest(-10_000);
    expect(restLeft(useSessionStore.getState().restUntil)).toBe(0);
    st.stopRest();
    expect(useSessionStore.getState().restUntil).toBeNull();
  });

  it("moves to the next exercise once every set of the current one is done", async () => {
    await useSessionStore.getState().start("Arms", "muscle", useTrainStore.getState().workout);
    const n = useSessionStore.getState().active!.exercises[0].sets.length;
    for (let j = 0; j < n; j++) useSessionStore.getState().toggleDone(0, j);
    expect(useSessionStore.getState().active!.current).toBe(1);
  });

  it("does not start a rest after the very last set", async () => {
    await useSessionStore.getState().start("One", "muscle", useTrainStore.getState().workout.slice(0, 1));
    const n = useSessionStore.getState().active!.exercises[0].sets.length;
    for (let j = 0; j < n - 1; j++) useSessionStore.getState().toggleDone(0, j);
    useSessionStore.getState().stopRest();
    useSessionStore.getState().toggleDone(0, n - 1);
    expect(useSessionStore.getState().restUntil).toBeNull();
  });

  it("finishes: saves the full session, queues it for sync and reports personal records", async () => {
    const workout = useTrainStore.getState().workout;
    const ex = workout[0];
    // A previous, lighter session of the same exercise.
    await useLogStore.getState().saveSession({
      id: "earlier", kind: "strength", title: "Old", completedAt: "2026-01-01T10:00:00.000Z", durationMin: 30, volumeKg: 200,
      exercises: [{ id: ex.id, name: ex.name, sets: [{ reps: 10, weightKg: 20 }] }],
    });

    await useSessionStore.getState().start("Arms", "muscle", workout);
    expect(useSessionStore.getState().previous[ex.id]).toEqual([{ reps: 10, weightKg: 20 }]);
    useSessionStore.getState().updateSet(0, 0, { weight: "30", reps: "10" });
    useSessionStore.getState().toggleDone(0, 0);

    const result = await useSessionStore.getState().finish();
    expect(result!.records.map((r) => r.id)).toEqual([ex.id]);
    expect(useSessionStore.getState().active).toBeNull();
    const saved = await repos().sessions.get(result!.session.id);
    expect(saved!.exercises).toEqual([{ id: ex.id, name: ex.name, focus: ex.focus, sets: [{ reps: 10, weightKg: 30 }] }]);
    expect(saved!.volumeKg).toBe(300);
    expect(useLogStore.getState().sessions[0].id).toBe(result!.session.id);
    expect(await repos().syncQueue.get("session", result!.session.id)).toMatchObject({ op: "upsert" });
    expect(await repos().settings.get(ACTIVE_SESSION_KEY, null)).toMatchObject({ active: null });
  });

  it("converts pounds to kilograms when saving and remembers the unit", async () => {
    await useSessionStore.getState().setUnit("lb");
    await useSessionStore.getState().start("Arms", "muscle", useTrainStore.getState().workout);
    useSessionStore.getState().updateSet(0, 0, { weight: "100", reps: "5" });
    useSessionStore.getState().toggleDone(0, 0);
    const r = await useSessionStore.getState().finish();
    expect(r!.session.exercises[0].sets[0].weightKg).toBe(45.4);
    expect(await repos().settings.get("unit", "kg")).toBe("lb");
  });

  it("discards without saving", async () => {
    await useSessionStore.getState().start("Arms", "muscle", useTrainStore.getState().workout);
    useSessionStore.getState().toggleDone(0, 0);
    await useSessionStore.getState().discard();
    expect(useSessionStore.getState().active).toBeNull();
    expect(await repos().sessions.count()).toBe(1 - 1);
  });
});

describe("persistence across an app restart", () => {
  let dir: string;
  let file: string;
  const dbs: NodeDb[] = [];
  const open = () => {
    const d = openNodeDb(file);
    dbs.push(d);
    return d;
  };
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "wn2-"));
    file = path.join(dir, "workoutnow.db");
  });
  afterEach(() => {
    dbs.splice(0).forEach((d) => d.close());
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("restores the Train flow and an unfinished workout, including typed values and the rest timer", async () => {
    await bootWith(open());
    buildArms();
    const workout = useTrainStore.getState().workout;
    await useSessionStore.getState().start("Arms", "muscle", workout);
    useSessionStore.getState().updateSet(0, 0, { weight: "22.5", reps: "9" });
    useSessionStore.getState().toggleDone(0, 0);
    useSessionStore.getState().updateSet(0, 1, { weight: "25" }); // still typing: debounced write
    await flushAll(); // what the app does when it goes to the background
    expect(await repos().settings.get(TRAIN_STATE_KEY, null)).toMatchObject({ step: 2, muscles: ["biceps", "triceps"] });
    dbs.splice(0).forEach((d) => d.close()); // app killed

    await bootWith(open());
    const train = useTrainStore.getState();
    expect(train.step).toBe(2);
    expect(train.workout.map((e) => e.id)).toEqual(workout.map((e) => e.id));
    const s = useSessionStore.getState();
    expect(s.active!.title).toBe("Arms");
    expect(s.active!.exercises[0].sets.slice(0, 2)).toEqual([
      { weight: "22.5", reps: "9", done: true },
      { weight: "25", reps: "", done: false },
    ]);
    expect(restLeft(s.restUntil)).toBeGreaterThan(0);
  });

  it("ignores a corrupted saved session instead of crashing", async () => {
    await bootWith(open());
    await repos().settings.set(ACTIVE_SESSION_KEY, { active: { id: 1, exercises: "nope" }, restUntil: null, restTotal: 0 });
    await repos().settings.set(TRAIN_STATE_KEY, { step: 7, count: 500 });
    dbs.splice(0).forEach((d) => d.close());
    await bootWith(open());
    expect(useSessionStore.getState().active).toBeNull();
    expect(useTrainStore.getState()).toMatchObject({ step: 0, count: 12 });
  });

  it("doesn't offer a workout that was saved just before the app was killed", async () => {
    await bootWith(open());
    buildArms();
    await useSessionStore.getState().start("Arms", "muscle", useTrainStore.getState().workout);
    useSessionStore.getState().updateSet(0, 0, { weight: "20", reps: "8" });
    useSessionStore.getState().toggleDone(0, 0);
    await flushAll();
    const unfinished = await repos().settings.get(ACTIVE_SESSION_KEY, null);
    await useSessionStore.getState().finish();
    await repos().settings.set(ACTIVE_SESSION_KEY, unfinished); // the clearing never reached the disk
    dbs.splice(0).forEach((d) => d.close());

    await bootWith(open());
    expect(useSessionStore.getState().active).toBeNull();
    expect(useLogStore.getState().total).toBe(1);
    expect(await repos().settings.get(ACTIVE_SESSION_KEY, null)).toMatchObject({ active: null });
  });

  it("writes a change again after a failed write", async () => {
    await bootWith(open());
    buildArms();
    await useSessionStore.getState().start("Arms", "muscle", useTrainStore.getState().workout);
    const set = jest.spyOn(repos().settings, "set").mockRejectedValue(new Error("disk full"));
    useSessionStore.getState().updateSet(0, 0, { weight: "20", reps: "8" });
    useSessionStore.getState().toggleDone(0, 0); // doesn't throw: the set is safe in memory
    await flushAll();
    expect(set).toHaveBeenCalled();
    set.mockRestore();
    await flushAll();
    dbs.splice(0).forEach((d) => d.close());

    await bootWith(open());
    expect(useSessionStore.getState().active!.exercises[0].sets[0]).toEqual({ weight: "20", reps: "8", done: true });
  });
});
