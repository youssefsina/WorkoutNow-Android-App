import { catalogCounts, exerciseCount, sameSet, workoutTitle } from "@/core/catalog";
import { DATASET } from "@/data/dataset";
import { generate } from "@/core/generator";
import type { PlannedExercise } from "@/core/types";
import * as W from "@/core/workoutSession";
import { setActiveLocale } from "@/i18n";

const plan = (over: Partial<PlannedExercise> = {}): PlannedExercise => ({
  id: "Barbell_Curl", name: "Barbell Curl", equipment: "barbell", mechanic: "isolation", level: "beginner",
  primary: ["biceps"], secondary: [], instructions: [], focus: "biceps", sets: 3, reps: "8–12", rest: 90, rir: "1–2", ...over,
});
const start = (workout = [plan(), plan({ id: "Push_Up", name: "Push-Up", sets: 2, reps: "10–15", rest: 60 })]) =>
  W.createSession({ id: "s1", title: "Arms", goal: "muscle", workout, now: Date.parse("2026-12-20T10:00:00Z") });

describe("catalog counts", () => {
  it("counts eligible exercises per equipment and per muscle for the chosen equipment", () => {
    const all = catalogCounts([]);
    expect(all.byMuscle).toEqual({});
    expect(all.byEquipment.dumbbell).toBeGreaterThan(50);
    const db = catalogCounts(["dumbbell"]);
    expect(db.byMuscle.biceps).toBeGreaterThan(0);
    expect(db.byMuscle.biceps).toBeLessThan(catalogCounts(["dumbbell", "barbell", "cable"]).byMuscle.biceps);
    expect(exerciseCount(["dumbbell"])).toBe(all.byEquipment.dumbbell);
    // Eligible = what the generator may pick: never expert or Olympic lifts.
    const total = Object.values(all.byEquipment).reduce((a, b) => a + b, 0);
    expect(total).toBe(DATASET.exercises.filter((e) => e.level !== "expert" && e.category !== "olympic weightlifting").length);
  });

  it("every muscle the picker allows can actually be generated", () => {
    const { byMuscle } = catalogCounts(["body only"]);
    for (const m of Object.keys(byMuscle)) {
      expect(generate({ equipment: ["body only"], muscles: [m], goal: "muscle", count: 3 }).missing).toEqual([]);
    }
  });

  it("names workouts after a preset or the muscles", () => {
    setActiveLocale("en");
    expect(workoutTitle(["chest", "shoulders", "triceps"])).toBe("Push");
    expect(workoutTitle(["biceps"])).toBe("Biceps");
    expect(workoutTitle(["chest", "biceps", "calves", "abdominals"])).toMatch(/\+1$/);
    expect(sameSet(["a", "b"], ["b", "a"])).toBe(true);
  });
});

describe("active session model", () => {
  it("creates one blank set per prescribed set", () => {
    const s = start();
    expect(s.exercises.map((e) => e.sets.length)).toEqual([3, 2]);
    expect(s.current).toBe(0);
    expect(W.sessionStats(s)).toEqual({ done: 0, total: 5, volume: 0 });
  });

  it("pre-fills a typed weight into later empty sets only", () => {
    let s = start();
    s = W.updateSet(s, 0, 2, { weight: "25" });
    s = W.updateSet(s, 0, 0, { weight: "20" });
    expect(s.exercises[0].sets.map((x) => x.weight)).toEqual(["20", "20", "25"]);
  });

  it("pre-fill follows keystroke-by-keystroke typing, but never overwrites a weight typed into a later set", () => {
    let s = start();
    for (const v of ["1", "12", "12.", "12.5"]) s = W.updateSet(s, 0, 0, { weight: v });
    expect(s.exercises[0].sets.map((x) => x.weight)).toEqual(["12.5", "12.5", "12.5"]);
    s = W.updateSet(s, 0, 2, { weight: "15" }); // own value on the last set
    for (const v of ["1", "14"]) s = W.updateSet(s, 0, 0, { weight: v }); // retype the first set
    expect(s.exercises[0].sets.map((x) => x.weight)).toEqual(["14", "14", "15"]);
    s = W.toggleDone(s, 0, 1).session; // a completed set is left alone too
    s = W.updateSet(s, 0, 0, { weight: "20" });
    expect(s.exercises[0].sets.map((x) => x.weight)).toEqual(["20", "14", "15"]);
  });

  it("ticking a set without reps uses the top of the rep range; undo keeps what was typed", () => {
    let r = W.toggleDone(start(), 0, 0);
    expect(r.done).toBe(true);
    expect(r.session.exercises[0].sets[0]).toEqual({ reps: "12", weight: "", done: true });
    r = W.toggleDone(r.session, 0, 0);
    expect(r.session.exercises[0].sets[0]).toEqual({ reps: "12", weight: "", done: false });
    expect(W.targetReps("30–45 s")).toBe("45");
  });

  it("adds and removes sets but always keeps one", () => {
    let s = W.updateSet(start(), 1, 0, { weight: "10" });
    s = W.addSet(s, 1);
    expect(s.exercises[1].sets).toHaveLength(3);
    s = W.removeLastSet(W.removeLastSet(W.removeLastSet(s, 1), 1), 1);
    expect(s.exercises[1].sets).toHaveLength(1);
  });

  it("navigates within bounds and finds the next open exercise", () => {
    let s = start();
    expect(W.goTo(s, 9).current).toBe(1);
    expect(W.goTo(s, -1).current).toBe(0);
    expect(W.nextOpenExercise(s, 0)).toBe(1);
    s = W.toggleDone(W.toggleDone(s, 1, 0).session, 1, 1).session;
    expect(W.nextOpenExercise(s, 1)).toBe(0);
    for (let j = 0; j < 3; j++) s = W.toggleDone(s, 0, j).session;
    expect(W.allDone(s)).toBe(true);
    expect(W.nextOpenExercise(s, 0)).toBeNull();
  });

  it("totals running volume from completed sets", () => {
    let s = W.updateSet(start(), 0, 0, { weight: "30", reps: "10" });
    s = W.updateSet(s, 0, 1, { weight: "32,5", reps: "8" });
    expect(W.sessionStats(s).volume).toBe(0);
    s = W.toggleDone(s, 0, 0).session;
    s = W.toggleDone(s, 0, 1).session;
    expect(W.sessionStats(s)).toEqual({ done: 2, total: 5, volume: 560 });
  });

  it("finishes into a log entry with completed sets in kg", () => {
    let s = W.updateSet(start(), 0, 0, { weight: "100", reps: "5" });
    s = W.toggleDone(s, 0, 0).session;
    const kg = W.finishSession(s, "kg", Date.parse("2026-12-20T10:47:00Z"));
    expect(kg).toEqual({
      id: "s1", kind: "strength", title: "Arms", goal: "muscle", completedAt: "2026-12-20T10:47:00.000Z", durationMin: 47,
      exercises: [{ id: "Barbell_Curl", name: "Barbell Curl", focus: "biceps", sets: [{ reps: 5, weightKg: 100 }] }],
      volumeKg: 500,
    });
    const lb = W.finishSession(s, "lb", Date.parse("2026-12-20T10:00:10Z"));
    expect(lb.exercises[0].sets[0].weightKg).toBe(45.4);
    expect(lb.durationMin).toBe(1);
  });

  it("parses and formats weights", () => {
    expect(W.parseWeight("62,5")).toBe(62.5);
    expect(W.parseWeight("abc")).toBe(0);
    expect(W.parseWeight("-3")).toBe(0);
    expect(W.fmtWeight(62.5, "kg")).toBe("62.5");
    expect(W.fmtWeight(100, "lb")).toBe("220.5");
    expect(W.toKg(220.5, "lb")).toBe(100);
  });

  it("validates persisted sessions", () => {
    expect(W.isActiveSession(start())).toBe(true);
    expect(W.isActiveSession(null)).toBe(false);
    expect(W.isActiveSession({ id: "x", startedAt: 1, exercises: [{ sets: [] }] })).toBe(false);
  });
});
