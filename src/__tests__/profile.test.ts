// The shared profile: targets worked out by hand, the recommended split, and safe partial updates.
import { findSplit, recommendedSplit } from "@/core/plan";
import { bmi, bmr, goalInfo, maintenance, PROFILE_GOALS, targets, type Profile } from "@/core/profile";
import { sanitizeProfile, weeklyCardioTarget, type ProfileSettings } from "@/core/settings";
import { DATASET } from "@/data/dataset";
import { repos, resetDatabaseForTests } from "@/db";
import { chooseGoal } from "@/features/me/actions";
import { DICTS, setActiveLocale } from "@/i18n";
import { useAppStore } from "@/stores/app";
import { useLogStore } from "@/stores/log";
import { flushAll } from "@/stores/persist";
import { PROFILE_KEY, useProfileStore } from "@/stores/profile";
import { useSessionStore } from "@/stores/session";
import { TRAIN_DEFAULTS, useTrainStore } from "@/stores/train";
import { openNodeDb, type NodeDb } from "@/test/nodeDb";

jest.mock("expo-router", () => ({ router: { push: jest.fn(), navigate: jest.fn() } }));

const man: Profile = { sex: "male", age: 30, heightCm: 180, weightKg: 80, activity: "moderate" };
const woman: Profile = { sex: "female", age: 40, heightCm: 165, weightKg: 60, activity: "sedentary" };

describe("daily targets", () => {
  it("follow Mifflin–St Jeor and the activity factor", () => {
    expect(bmr(man)).toBe(1780); // 800 + 1125 − 150 + 5
    expect(maintenance(man)).toBe(2759); // × 1.55
    expect(bmr(woman)).toBe(1270); // 600 + 1031.25 − 200 − 161
    expect(maintenance(woman)).toBe(1524); // × 1.2
    expect(maintenance({ ...man, activity: undefined })).toBe(2448); // light, × 1.375
  });

  it("adjust for every goal", () => {
    const by = (goal: Profile["goal"]) => {
      const t = targets({ ...man, goal, daysPerWeek: 4 });
      return [t.calories, t.protein, t.cardioMin, t.strengthDays, t.pace];
    };
    expect(by("lose")).toEqual([2260, [128, 176], 250, 4, [-0.8, -0.4]]);
    expect(by("muscle")).toEqual([3060, [128, 176], 150, 4, [0.2, 0.4]]);
    expect(by("strength")).toEqual([2960, [128, 176], 150, 4, null]);
    expect(by("endurance")).toEqual([2760, [96, 128], 300, 2, null]);
    expect(by("health")).toEqual([2760, [96, 128], 150, 4, null]);
    expect(by(undefined)).toEqual(by("health"));
  });

  it("never go below the floor for losing weight without supervision", () => {
    expect(targets({ ...woman, goal: "lose" }).calories).toBe(1200);
    expect(targets({ sex: "male", age: 70, heightCm: 160, weightKg: 50, activity: "sedentary", goal: "lose" }).calories).toBe(1500);
  });

  it("are left out, not guessed, while something is missing", () => {
    for (const key of ["sex", "age", "heightCm", "weightKg"] as const) expect([key, targets({ ...man, [key]: undefined }).calories]).toEqual([key, null]);
    expect(targets({ ...man, weightKg: undefined })).toMatchObject({ protein: null, pace: null });
    expect(targets({ weightKg: 80 }).protein).toEqual([96, 128]);
    expect(bmi({ weightKg: 80 })).toBeNull();
    expect(bmi(man)).toEqual({ value: 24.7, label: "Healthy range" });
  });
});

describe("recommended split", () => {
  it.each([
    [{ daysPerWeek: 2 }, "full-body"],
    [{ daysPerWeek: 3, experience: "advanced" }, "full-body"],
    [{ daysPerWeek: 4 }, "upper-lower"],
    [{ daysPerWeek: 5 }, "ppl-ul"],
    [{ daysPerWeek: 5, experience: "beginner" }, "upper-lower"],
    [{ daysPerWeek: 6, experience: "intermediate" }, "ppl"],
    [{ daysPerWeek: 6, experience: "advanced" }, "arnold"],
    [{ experience: "beginner" }, "full-body"],
  ] as [Profile, string][])("%j → %s", (p, id) => {
    expect(recommendedSplit(p)).toBe(findSplit(id));
  });

  it("waits until the training days or the experience are known", () => {
    expect(recommendedSplit({ goal: "muscle", weightKg: 80 })).toBeUndefined();
  });
});

describe("goals", () => {
  it("have a name and a description in every language", () => {
    expect(PROFILE_GOALS.map((g) => g.key)).toEqual(["lose", "muscle", "strength", "endurance", "health"]);
    expect(PROFILE_GOALS.map((g) => g.label)).toEqual(["Lose weight", "Build muscle", "Get stronger", "Improve endurance", "Stay fit & healthy"]);
    for (const dict of Object.values(DICTS)) for (const g of PROFILE_GOALS) expect(Object.values(dict.profile.goals[g.key]).every(Boolean)).toBe(true);
  });
});

describe("stored profile", () => {
  let db: NodeDb;
  const boot = async () => {
    resetDatabaseForTests();
    useAppStore.setState({ status: "idle", error: null, locale: "en", exerciseCount: 0 });
    useProfileStore.setState({ profile: {}, hydrated: false });
    useSessionStore.setState({ active: null, unit: "kg", hydrated: false });
    useTrainStore.setState({ ...TRAIN_DEFAULTS, error: null, hydrated: false });
    useLogStore.setState({ sessions: [], older: [], total: 0, favorites: [], weights: [], pendingSync: 0, hydrated: false });
    await useAppStore.getState().boot({ open: async () => db, dataset: DATASET });
  };
  const profile = () => useProfileStore.getState().profile;
  const update = (p: Partial<ProfileSettings>) => useProfileStore.getState().update(p);
  const log = () => useLogStore.getState();

  /** Everything the other tabs keep in the profile. */
  const others: ProfileSettings = {
    restingHr: 55, maxHr: 188, fitness: "trained", vo2max: 52, machine: "row", cardioTarget: 210, cardioMinutes: { "zone2-base": 60 }, plan: "ppl", planSince: "2026-12-01", onboarded: true,
  };

  beforeEach(async () => {
    setActiveLocale("en");
    db = openNodeDb();
    await boot();
  });

  it("keeps every setting of the other tabs when personal details change", async () => {
    update(others);
    useSessionStore.getState().setUnit("lb");
    const changes: Partial<ProfileSettings>[] = [{ age: 41 }, { heightCm: 172 }, { weightKg: 77.11 }, { targetWeightKg: 70 }, { sex: "female" }, { experience: "advanced" }, { daysPerWeek: 5 }, { activity: "very" }];
    for (const c of changes) {
      update(c);
      expect(profile()).toMatchObject(others);
    }
    chooseGoal("lose");
    await log().logWeight("2026-12-20", 76);
    await log().removeWeight("2026-12-20");
    expect(profile()).toEqual({ ...others, ...Object.assign({}, ...changes), goal: "lose", weightKg: 76 });

    // One record, there after a restart, with the unit beside it.
    await flushAll();
    await boot();
    expect(profile()).toEqual({ ...others, ...Object.assign({}, ...changes), goal: "lose", weightKg: 76 });
    expect(useSessionStore.getState().unit).toBe("lb");
    expect(await db.getAllAsync("SELECT key FROM settings WHERE key = ?", [PROFILE_KEY])).toHaveLength(1);
    // The target the user chose stays when the goal suggests another one.
    expect(weeklyCardioTarget(profile())).toBe(210);
  });

  it("clears only the field that is emptied, and drops impossible values", () => {
    update({ ...man, ...others });
    update({ heightCm: undefined });
    expect(profile()).toEqual(sanitizeProfile({ ...man, ...others, heightCm: undefined }));
    expect(profile().heightCm).toBeUndefined();
    update({ weightKg: 900, age: 5 });
    expect(profile().weightKg).toBeUndefined();
    expect(profile().sex).toBe("male");
  });

  it("the newest weigh-in is the weight in the profile", async () => {
    await log().logWeight("2026-12-10", 82);
    expect(profile().weightKg).toBe(82);
    await log().logWeight("2026-12-20", 80.5);
    expect(profile().weightKg).toBe(80.5);
    // Adding or deleting an older one changes the history, not the present.
    update({ weightKg: 80 });
    await log().logWeight("2026-12-15", 81);
    await log().removeWeight("2026-12-10");
    expect(profile().weightKg).toBe(80);
    await log().removeWeight("2026-12-20");
    expect(profile().weightKg).toBe(81);
    // Deleting the last one leaves the weight known.
    await log().removeWeight("2026-12-15");
    expect(profile().weightKg).toBe(81);
    expect(log().weights).toEqual([]);
  });

  it("has one entry per day, sorted by date, however often it is saved", async () => {
    await Promise.all([81, 81, 81].map((kg) => log().logWeight("2026-12-20", kg)));
    await log().logWeight("2026-12-18", 82);
    await log().logWeight("2026-12-20", 80.9);
    expect(log().weights).toEqual([
      { date: "2026-12-18", kg: 82 },
      { date: "2026-12-20", kg: 80.9 },
    ]);
    expect(await repos().weights.list()).toEqual(log().weights);
  });

  it("the goal sets the sets and reps in Train, without touching a prepared split day", () => {
    const train = () => useTrainStore.getState();
    chooseGoal("strength");
    expect(train().goal).toBe("strength");
    expect(profile()).toEqual({ goal: "strength", onboarded: true });

    useTrainStore.setState({ equipment: ["barbell", "dumbbell"], muscles: ["chest", "lats"] });
    train().build();
    train().setStep(1);
    chooseGoal("endurance");
    expect(train().goal).toBe(goalInfo("endurance")!.train);
    expect(train().step).toBe(1);
    expect(train().workout.length).toBeGreaterThan(0);

    // Losing weight and building muscle train the same way: the workout stays.
    chooseGoal("lose");
    const workout = train().workout;
    chooseGoal("muscle");
    expect(train().workout).toBe(workout);

    train().loadPlan({ ...findSplit("upper-lower")!.days[0] });
    const day = train().workout;
    chooseGoal("endurance");
    expect(train().workout).toBe(day);
    expect(train().goal).toBe("strength");
  });
});
