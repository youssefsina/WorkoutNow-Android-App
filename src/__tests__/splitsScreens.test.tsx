// Following a split on the real database: the Splits tab, the card on Train, restarts, history.
import fs from "fs";
import os from "os";
import path from "path";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";
import { findSplit } from "@/core/plan";
import { SPLITS } from "@/core/splits";
import { DATASET } from "@/data/dataset";
import { repos, resetDatabaseForTests } from "@/db";
import { SplitsScreen } from "@/features/splits/SplitsScreen";
import { TrainScreen } from "@/features/train/TrainScreen";
import { setActiveLocale } from "@/i18n";
import { useAppStore } from "@/stores/app";
import { useCardioStore } from "@/stores/cardio";
import { useLogStore } from "@/stores/log";
import { flushAll } from "@/stores/persist";
import { PROFILE_KEY, useProfileStore } from "@/stores/profile";
import { useSessionStore } from "@/stores/session";
import { TRAIN_DEFAULTS, useTrainStore } from "@/stores/train";
import { useToast } from "@/components/Toast";
import { sampleSession } from "@/test/helpers";
import { openNodeDb, type NodeDb } from "@/test/nodeDb";

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn(), canGoBack: jest.fn(() => true) };
jest.mock("expo-router", () => {
  const { useEffect } = jest.requireActual("react");
  return {
    get router() {
      return mockRouter;
    },
    useFocusEffect: (cb: () => void | (() => void)) => useEffect(cb, [cb]),
  };
});
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const profile = () => useProfileStore.getState().profile;
const train = () => useTrainStore.getState();
const log = (when: Date, id: string) => act(() => useLogStore.getState().saveSession(sampleSession({ id, completedAt: when.toISOString() })));
const status = (weekday: number) => screen.queryByTestId(`plan-day-${weekday}-status`)?.props.children ?? null;

/** Presses a button of the confirmation that is on screen. */
const answer = async (label: string) => {
  const calls = jest.mocked(Alert.alert).mock.calls;
  const button = (calls[calls.length - 1][2] as AlertButton[]).find((b) => b.text === label)!;
  await act(async () => button.onPress?.());
};

/** A new process on the same database, as after a force stop. */
async function boot(db: NodeDb) {
  resetDatabaseForTests();
  setActiveLocale("en");
  useAppStore.setState({ status: "idle", error: null, locale: "en", exerciseCount: 0 });
  useLogStore.setState({ sessions: [], favorites: [], weights: [], pendingSync: 0, hydrated: false });
  useProfileStore.setState({ profile: {}, hydrated: false });
  useCardioStore.setState({ active: null, touchedAt: 0, hydrated: false });
  useSessionStore.setState({ active: null, unit: "kg", hydrated: false });
  useTrainStore.setState({ ...TRAIN_DEFAULTS, error: null, hydrated: false });
  await useAppStore.getState().boot({ open: async () => db, dataset: DATASET });
  expect(useAppStore.getState().status).toBe("ready");
}

let db: NodeDb;
beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "queueMicrotask", "performance"] });
  jest.setSystemTime(new Date(2026, 11, 22, 10)); // a Tuesday
  jest.clearAllMocks();
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  useToast.setState({ message: null });
  db = openNodeDb();
  await boot(db);
});
afterEach(() => jest.useRealTimers());

describe("plan storage", () => {
  it("restores the plan and its start date after the app is killed, on a later day too", async () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "wn-plan-")), "app.db");
    await boot(openNodeDb(file));
    useProfileStore.getState().followPlan("upper-lower");
    await flushAll();
    jest.setSystemTime(new Date(2026, 11, 31, 10)); // Thursday of the next week
    await boot(openNodeDb(file));
    expect(profile()).toEqual({ plan: "upper-lower", planSince: "2026-12-22" });

    await render(<SplitsScreen />);
    expect(screen.getByTestId("plan-since").props.children).toBe("Week 2 · since 22 Dec");
    expect([0, 1, 2, 3, 4].map(status)).toEqual(["Missed", "Missed", null, "Today", null]);
  });

  it("changes only the plan: other settings and the unit stay", async () => {
    const mine = { age: 31, restingHr: 55, maxHr: 190, weightKg: 72, fitness: "trained", machine: "bike", cardioTarget: 210, cardioMinutes: { zone2: 40 } } as const;
    useSessionStore.setState({ unit: "lb" });
    useProfileStore.getState().update(mine);
    useProfileStore.getState().followPlan("ppl");
    expect(profile()).toEqual({ ...mine, plan: "ppl", planSince: "2026-12-22" });
    useProfileStore.getState().update({ age: 32 });
    expect(profile()).toMatchObject({ age: 32, plan: "ppl", planSince: "2026-12-22" });
    useProfileStore.getState().stopPlan();
    expect(profile()).toEqual({ ...mine, age: 32 });
    expect(useSessionStore.getState().unit).toBe("lb");
    // One record, without leftovers.
    await flushAll();
    expect(await repos().settings.get(PROFILE_KEY, null)).toEqual({ ...mine, age: 32 });
  });

  it("following the same plan again keeps its start date; a new one starts today", () => {
    const { followPlan } = useProfileStore.getState();
    followPlan("ppl");
    jest.setSystemTime(new Date(2027, 0, 5));
    followPlan("ppl");
    expect(profile().planSince).toBe("2026-12-22");
    followPlan("arnold");
    expect(profile()).toEqual({ plan: "arnold", planSince: "2027-01-05" });
  });

  it("ignores a damaged plan", async () => {
    await repos().settings.set(PROFILE_KEY, { plan: "gone", planSince: "soon", age: 40 });
    await boot(db);
    expect(profile()).toEqual({ age: 40 });
    await render(<SplitsScreen />);
    expect(screen.queryByTestId("plan-week")).toBeNull();
  });
});

describe("Splits tab", () => {
  it("shows all six splits in full, and filters them by days per week", async () => {
    await render(<SplitsScreen />);
    for (const s of SPLITS) {
      const card = within(screen.getByTestId(`split-${s.id}`));
      expect(card.getByText(s.name)).toBeTruthy();
      expect(card.getByText(s.best)).toBeTruthy();
      expect(card.getByText(new RegExp(`^${s.daysPerWeek} days · `))).toBeTruthy();
      expect(card.getAllByLabelText(/^\w+day: Rest$/)).toHaveLength(7 - s.daysPerWeek);
      s.days.forEach((_, i) => expect(card.getByTestId(`day-${s.id}-${i}`)).toBeTruthy());
    }
    expect(screen.getByLabelText("Tuesday: Shoulders & Arms")).toBeTruthy();
    expect(screen.getByText("Shoulders, Biceps, Triceps and Forearms · Muscle · 7 exercises")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("filter-5"));
    expect(SPLITS.filter((s) => screen.queryByTestId(`split-${s.id}`)).map((s) => s.id)).toEqual(["ppl-ul", "body-part"]);
    await fireEvent.press(screen.getByTestId("filter-0"));
    expect(screen.getByTestId("split-arnold")).toBeTruthy();
  });

  it.each(SPLITS.map((s) => s.id))("follows %s and shows its week", async (id) => {
    await render(<SplitsScreen />);
    expect(screen.queryByTestId("plan-week")).toBeNull();
    await fireEvent.press(screen.getByTestId(`follow-${id}`));
    expect(profile()).toEqual({ plan: id, planSince: "2026-12-22" });
    expect(screen.getByTestId("plan-name").props.children).toBe(findSplit(id)!.name);
    expect(screen.getByTestId("plan-since").props.children).toBe("Week 1 · since 22 Dec");
    expect(screen.getByTestId(`current-${id}`)).toBeTruthy();
    expect(screen.getAllByText("Your plan")).toHaveLength(1);
    expect(status(0)).toBe("Before you started");
    expect(status(1)).toBe("Today");
    expect(useToast.getState().message).toBe(`You're following ${findSplit(id)!.name}`);
    // First choice: nothing to confirm.
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it("asks before changing or stopping a plan", async () => {
    useProfileStore.getState().followPlan("ppl");
    await render(<SplitsScreen />);
    await fireEvent.press(screen.getByTestId("follow-arnold"));
    expect(Alert.alert).toHaveBeenLastCalledWith("Switch to Chest-Back / Shoulders-Arms / Legs?", expect.stringContaining("Push / Pull / Legs"), expect.any(Array));
    await answer("Cancel");
    expect(profile().plan).toBe("ppl");
    await answer("Switch");
    expect(profile().plan).toBe("arnold");

    await fireEvent.press(screen.getByTestId("stop-plan"));
    await answer("Cancel");
    expect(profile().plan).toBe("arnold");
    await fireEvent.press(screen.getByTestId("follow-arnold")); // "Following" stops it too, as on the web
    await answer("Stop");
    expect(profile()).toEqual({});
    expect(screen.queryByTestId("plan-week")).toBeNull();
  });

  it("marks days as done from the training history, once", async () => {
    jest.setSystemTime(new Date(2026, 11, 21, 8));
    useProfileStore.getState().followPlan("ppl");
    jest.setSystemTime(new Date(2026, 11, 23, 20));
    await log(new Date(2026, 11, 21, 23, 50), "mon");
    await render(<SplitsScreen />);
    expect([0, 1, 2, 3].map(status)).toEqual(["Done", "Missed", "Today", null]);
    expect(screen.getByTestId("plan-progress").props.children).toBe("1 of 6 workouts");

    await log(new Date(2026, 11, 23, 7), "wed-1");
    expect(status(2)).toBe("Today · Done");
    await log(new Date(2026, 11, 23, 19), "wed-2");
    await act(() => useLogStore.getState().saveSession(sampleSession({ id: "run", kind: "cardio", completedAt: new Date(2026, 11, 22, 9).toISOString() })));
    expect(screen.getByTestId("plan-progress").props.children).toBe("2 of 6 workouts");
    expect(status(1)).toBe("Missed");
  });

  it("moves to the next day at midnight while it is open", async () => {
    useProfileStore.getState().followPlan("ppl");
    jest.setSystemTime(new Date(2026, 11, 22, 23, 59, 50));
    await render(<SplitsScreen />);
    expect(status(1)).toBe("Today");
    await act(async () => jest.advanceTimersByTime(30_000));
    expect([1, 2].map(status)).toEqual(["Missed", "Today"]);
  });

  it("recommends a split only when the profile says how often the user trains", async () => {
    await render(<SplitsScreen />);
    expect(screen.queryByText("Recommended for you")).toBeNull();
    await act(async () => useProfileStore.getState().update({ daysPerWeek: 5, experience: "intermediate" }));
    expect(screen.getByTestId("recommended-ppl-ul")).toBeTruthy();
    expect(screen.getAllByText("Recommended for you")).toHaveLength(1);
  });
});

describe("Splits into Train", () => {
  it("opens a day as a built workout when equipment is chosen", async () => {
    useTrainStore.setState({ equipment: ["dumbbell", "barbell"] });
    await render(<SplitsScreen />);
    await fireEvent.press(screen.getByTestId("strip-arnold-4"));
    expect(mockRouter.navigate).toHaveBeenCalledWith("/");
    expect(train()).toMatchObject({ step: 2, title: "Shoulders & Arms", goal: "muscle", count: 7, muscles: ["shoulders", "biceps", "triceps", "forearms"], equipment: ["dumbbell", "barbell"], error: null });
    expect(train().workout).toHaveLength(7);
    expect(train().workout.every((e) => ["dumbbell", "barbell"].includes(e.equipment))).toBe(true);
    // Rest days do nothing.
    await fireEvent.press(screen.getByTestId("strip-arnold-6"));
    expect(mockRouter.navigate).toHaveBeenCalledTimes(1);
  });

  it("asks for equipment first, then builds and starts the split day with the usual steps", async () => {
    useProfileStore.getState().followPlan("upper-lower");
    await render(<TrainScreen />);
    expect(screen.getByTestId("today-card-title").props.children).toBe("Lower A · Heavy");
    expect(screen.getByTestId("today-card-detail").props.children).toBe("Quads, Hamstrings, Glutes, Calves and Abs · 5 exercises");
    expect(screen.getByText("Today · ULUL")).toBeTruthy();
    expect(screen.queryByText("Free · open source · no account needed")).toBeNull();
    await fireEvent.press(screen.getByTestId("today-build"));
    expect(train()).toMatchObject({ step: 0, workout: [], muscles: ["quadriceps", "hamstrings", "glutes", "calves", "abdominals"] });
    expect(screen.getByText("Then we'll build Lower A · Heavy.")).toBeTruthy();
    expect(screen.getByText("Split day · Lower A · Heavy")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("equipment-dumbbell"));
    await fireEvent.press(screen.getByTestId("next-muscles"));
    await fireEvent.press(screen.getByTestId("build"));
    expect(train()).toMatchObject({ step: 2, goal: "strength", count: 5 });
    await fireEvent.press(screen.getByTestId("start-workout"));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith("/session"));
    expect(useSessionStore.getState().active!.title).toBe("Lower A · Heavy");
  });

  it("shows today as done after the workout is finished and saved", async () => {
    useProfileStore.getState().followPlan("upper-lower");
    useTrainStore.setState({ equipment: ["dumbbell"] });
    await render(<TrainScreen />);
    await fireEvent.press(screen.getByTestId("today-build"));
    await fireEvent.press(screen.getByTestId("start-workout"));
    await waitFor(() => expect(useSessionStore.getState().active).toBeTruthy());
    await act(async () => useSessionStore.getState().toggleDone(0, 0));
    await act(async () => void (await useSessionStore.getState().finish()));
    expect(useLogStore.getState().sessions.map((s) => s.title)).toEqual(["Lower A · Heavy"]);
    expect(screen.getByTestId("today-card-title").props.children).toBe("Done for today");
    expect(screen.getByTestId("today-card-detail").props.children).toBe("Next: Upper B · Volume on Thursday");
    expect(screen.queryByTestId("today-build")).toBeNull();
  });

  it("offers cardio on a rest day", async () => {
    useProfileStore.getState().followPlan("full-body");
    await render(<TrainScreen />);
    expect(screen.getByTestId("today-card-title").props.children).toBe("Rest day");
    expect(screen.getByTestId("today-card-detail").props.children).toContain("Next: Full Body B.");
    await fireEvent.press(screen.getByTestId("today-cardio"));
    expect(mockRouter.navigate).toHaveBeenCalledWith("/cardio");
  });

  it("choosing muscles by hand drops the split day's title", async () => {
    useTrainStore.setState({ equipment: ["dumbbell"] });
    train().loadPlan({ ...findSplit("ppl")!.days[0], name: "Push A" });
    train().toggleMuscle("biceps");
    expect(train().title).toBeNull();
  });

  it("without a plan, points to the splits until the card is dismissed for good", async () => {
    await render(<TrainScreen />);
    expect(screen.getByText("Plan your week")).toBeTruthy();
    expect(screen.getByText("What can you train with?")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("plan-prompt-open"));
    expect(mockRouter.navigate).toHaveBeenCalledWith("/splits");
    await fireEvent.press(screen.getByTestId("plan-prompt-dismiss"));
    expect(screen.queryByTestId("plan-prompt")).toBeNull();
    await flushAll();
    await boot(db);
    expect(profile()).toEqual({ onboarded: true });
  });

  it("keeps a workout in progress when another day is opened", async () => {
    useTrainStore.setState({ equipment: ["dumbbell"], muscles: ["biceps"] });
    train().build();
    await useSessionStore.getState().start("Old one", "muscle", train().workout);
    await render(<SplitsScreen />);
    await fireEvent.press(screen.getByTestId("day-ppl-0"));
    expect(useSessionStore.getState().active!.title).toBe("Old one");
    expect(train().title).toBe("Push A");
  });
});

describe("languages", () => {
  it.each([
    ["fr", "Bas A · Lourd", "Semaine 1 · depuis le 22 déc.", "Aujourd'hui"],
    ["ar", "سفلي أ · ثقيل", "الأسبوع 1 · منذ 22 ديسمبر", "اليوم"],
  ] as const)("shows the plan in %s", async (locale, day, since, today) => {
    useProfileStore.getState().followPlan("upper-lower");
    await act(() => useAppStore.getState().setLocale(locale));
    await render(<SplitsScreen />);
    expect(screen.getByTestId("plan-since").props.children).toBe(since);
    expect(within(screen.getByTestId("plan-day-1")).getByText(day)).toBeTruthy();
    expect(status(1)).toBe(today);
    expect(screen.queryByText(/splits\.|mobile\./)).toBeNull();
    await render(<TrainScreen />);
    expect(screen.getByTestId("today-card-title").props.children).toBe(day);
  });
});
