// Cardio stores and screens on the real database: settings, running, restarts, saving.
import fs from "fs";
import os from "os";
import path from "path";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";
import { position } from "@/core/cardioRun";
import { repos, resetDatabaseForTests } from "@/db";
import { CardioScreen } from "@/features/cardio/CardioScreen";
import { PlanScreen } from "@/features/cardio/PlanScreen";
import { RunScreen } from "@/features/cardio/RunScreen";
import { feedback } from "@/features/session/feedback";
import { setActiveLocale } from "@/i18n";
import { useAppStore } from "@/stores/app";
import { ACTIVE_CARDIO_KEY, useCardioStore } from "@/stores/cardio";
import { useLogStore } from "@/stores/log";
import { flushAll } from "@/stores/persist";
import { PROFILE_KEY, useProfileStore } from "@/stores/profile";
import { useSessionStore } from "@/stores/session";
import { sampleSession, tinyDataset } from "@/test/helpers";
import { openNodeDb, type NodeDb } from "@/test/nodeDb";

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn(), canGoBack: jest.fn(() => true) };
let mockParams: Record<string, string> = {};
const mockKeepAwake = jest.fn();
jest.mock("expo-router", () => ({
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => mockParams,
}));
jest.mock("expo-keep-awake", () => ({ useKeepAwake: (tag: string) => mockKeepAwake(tag) }));
jest.mock("@/features/session/feedback", () => ({ feedback: { tick: jest.fn(), restOver: jest.fn(), phase: jest.fn(), setDone: jest.fn() } }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const min = 60_000;
let time = 0;
const cardio = () => useCardioStore.getState();
const text = (id: string) => {
  const flat = (c: unknown): string => (Array.isArray(c) ? c.map(flat).join("") : c === null || c === undefined || typeof c === "object" ? "" : String(c));
  return flat(screen.getByTestId(id).props.children).replace(/[\u2066\u2069]/g, "");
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
  await useAppStore.getState().boot({ open: async () => db, dataset: tinyDataset() });
  expect(useAppStore.getState().status).toBe("ready");
}

/** Moves the clock and lets the screen's 250 ms timer notice. */
const pass = async (ms: number) => {
  time += ms;
  await act(async () => {
    await new Promise((r) => setTimeout(r, 300));
  });
};

beforeEach(async () => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  mockParams = {};
  time = Date.parse("2026-12-16T10:00:00.000Z");
  jest.spyOn(Date, "now").mockImplementation(() => time);
  await boot(openNodeDb());
});

describe("persistence", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wn-cardio-"));
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("restores the profile and a running session after a force stop, at the right place", async () => {
    const file = path.join(dir, "a.db");
    let db = openNodeDb(file);
    await boot(db);
    useProfileStore.getState().update({ age: 40, machine: "row", restingHr: 999 });
    await flushAll();
    await cardio().prepare("norwegian-4x4");
    await cardio().start();
    db.close(); // no pause, no flush

    time += 16 * min;
    db = openNodeDb(file);
    await boot(db);
    expect(useProfileStore.getState().profile).toEqual({ age: 40, machine: "row" });
    expect(position(cardio().active!, time)).toMatchObject({ index: 2, phaseLeftMs: min });

    await cardio().pause();
    db.close();
    time += 500 * min;
    db = openNodeDb(file);
    await boot(db);
    expect(position(cardio().active!, time)).toMatchObject({ index: 2, phaseLeftMs: min });
    await cardio().resume();
    expect(position(cardio().active!, time + min).index).toBe(3);
    db.close();
  });

  it("forgets sessions that were never started, are damaged, or are already in the log", async () => {
    const db = openNodeDb();
    await boot(db);
    await cardio().prepare("tempo");
    await boot(db);
    expect(cardio().active).toBeNull();

    await repos().settings.set(ACTIVE_CARDIO_KEY, { id: "x", sessionId: "gone" });
    await repos().settings.set(PROFILE_KEY, "broken");
    await boot(db);
    expect(cardio().active).toBeNull();
    expect(useProfileStore.getState().profile).toEqual({});

    // Killed between saving and clearing the session.
    await cardio().prepare("tempo");
    await cardio().start();
    const active = cardio().active;
    time += 40 * min;
    await cardio().save();
    await repos().settings.set(ACTIVE_CARDIO_KEY, active);
    await boot(db);
    expect(cardio().active).toBeNull();
    expect(await repos().settings.get(ACTIVE_CARDIO_KEY, "none")).toBeNull();
    expect(await repos().sessions.count()).toBe(1);
  });

  it("saves once however often it is asked, next to untouched strength workouts", async () => {
    await useLogStore.getState().saveSession(sampleSession());
    await cardio().prepare("20-10");
    await cardio().start();
    time += 60 * min;
    const id = cardio().active!.id;
    const results = await Promise.all([cardio().save(), cardio().save(), cardio().save()]);
    expect(new Set(results.map((r) => r!.id))).toEqual(new Set([id]));
    expect(await cardio().save()).toBeNull();
    expect(await repos().sessions.count()).toBe(2);
    expect(await repos().sessions.get(id)).toMatchObject({ kind: "cardio", cardio: { sessionId: "20-10", status: "completed", machine: "walk", intervals: { done: 8, total: 8 } } });
    expect((await repos().sessions.get(id))!.cardio).not.toHaveProperty("targetHr"); // no age: no personal range
    const { synced: _synced, ...strength } = (await repos().sessions.get(sampleSession().id))!;
    expect(strength).toEqual(sampleSession());
  });

  it("keeps the session if saving fails", async () => {
    await cardio().prepare("tempo");
    await cardio().start();
    time += 40 * min;
    jest.spyOn(useLogStore.getState(), "saveSession").mockRejectedValueOnce(new Error("disk full"));
    await expect(cardio().save()).rejects.toThrow("disk full");
    expect(cardio().active).not.toBeNull();
    expect(await cardio().save()).not.toBeNull();
  });
});

describe("Cardio tab", () => {
  it("updates the maximum and the zones as the profile is filled in", async () => {
    await render(<CardioScreen />);
    expect(text("hr-max")).toBe("—");
    expect(text("zone-2-range")).toBe("—");
    await fireEvent.changeText(screen.getByTestId("field-age"), "30");
    expect(text("hr-max")).toBe("187");
    expect(text("zone-2-range")).toBe("112–131");
    await fireEvent.changeText(screen.getByTestId("field-resting"), "60");
    expect(text("zone-2-range")).toBe("136–149");
    expect(text("zone-method")).toMatch(/Karvonen/);
    await fireEvent.changeText(screen.getByTestId("field-max"), "200");
    expect(text("hr-max")).toBe("200");
    expect(text("hr-source")).toMatch(/Measured/);
    await fireEvent.changeText(screen.getByTestId("field-max"), "");
    expect(text("hr-max")).toBe("187");
  });

  it("explains an invalid entry and doesn't use it", async () => {
    await render(<CardioScreen />);
    const age = screen.getByTestId("field-age");
    await fireEvent(age, "focus");
    await fireEvent.changeText(age, "5");
    expect(screen.queryByTestId("field-age-error")).toBeNull(); // not while typing
    await fireEvent(age, "blur");
    expect(text("field-age-error")).toBe("Enter 10–100");
    expect(text("hr-max")).toBe("—");
  });

  it("adjusts the weekly target and shows this week's minutes", async () => {
    await useLogStore.getState().saveSession(sampleSession({ id: "c", kind: "cardio", exercises: [], completedAt: new Date(time).toISOString(), cardio: { sessionId: "zone2", modality: "Bike", zoneMinutes: [5, 30, 0, 10, 0] } }));
    await render(<CardioScreen />);
    expect(text("week-minutes")).toBe("50");
    expect(text("week-target")).toBe("150 min");
    await fireEvent.press(screen.getByTestId("target-more"));
    expect(text("week-target")).toBe("180 min");
    await fireEvent.press(screen.getByTestId("target-less"));
    expect(useProfileStore.getState().profile.cardioTarget).toBeUndefined();
  });

  it("opens every protocol", async () => {
    await render(<CardioScreen />);
    for (const id of ["zone2", "norwegian-4x4", "threshold", "tempo", "sprint", "20-10", "recovery"]) {
      await fireEvent.press(screen.getByTestId(`session-${id}`));
      expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: "/cardio-plan/[id]", params: { id } });
    }
  });
});

describe("plan", () => {
  it("saves length, machine and fitness, and starts with them", async () => {
    mockParams = { id: "zone2" };
    await render(<PlanScreen />);
    expect(text("plan-total")).toBe("45 min");
    await fireEvent.press(screen.getByTestId("minutes-60"));
    expect(text("plan-total")).toBe("60 min");
    await fireEvent.press(screen.getByTestId("machine-bike"));
    await fireEvent.press(screen.getByTestId("fitness-trained"));
    expect(screen.getAllByText(/W\/kg/).length).toBeGreaterThan(0);
    await fireEvent.changeText(screen.getByTestId("field-weight"), "70");
    expect(screen.queryByText(/W\/kg/)).toBeNull();
    expect(text("plan-kcal")).toMatch(/≈ \d+ kcal/);
    expect(useProfileStore.getState().profile).toEqual({ cardioMinutes: { zone2: 60 }, machine: "bike", fitness: "trained", weightKg: 70 });

    await fireEvent.press(screen.getByTestId("start-cardio"));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/cardio-run"));
    expect(cardio().active).toMatchObject({ sessionId: "zone2", minutes: 60, machine: "bike", startedAt: null });
  });

  it("takes the weight in pounds when that is the unit", async () => {
    useSessionStore.setState({ unit: "lb" });
    mockParams = { id: "tempo" };
    await render(<PlanScreen />);
    await fireEvent.changeText(screen.getByTestId("field-weight"), "165");
    expect(useProfileStore.getState().profile.weightKg).toBeCloseTo(74.84, 2);
    await fireEvent(screen.getByTestId("field-weight"), "blur");
    expect(screen.getByTestId("field-weight").props.value).toBe("165");
  });

  it("asks before replacing a running session", async () => {
    await cardio().prepare("tempo");
    await cardio().start();
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    mockParams = { id: "recovery" };
    await render(<PlanScreen />);
    await fireEvent.press(screen.getByTestId("start-cardio"));
    expect(cardio().active!.sessionId).toBe("tempo");
    await act(async () => alert.mock.calls[0][2]![1].onPress!());
    expect(cardio().active!.sessionId).toBe("recovery");
  });
});

describe("runner", () => {
  it("starts, pauses, resumes and skips, with cues and the screen kept on only while running", async () => {
    useProfileStore.getState().update({ age: 30 });
    await cardio().prepare("norwegian-4x4");
    await render(<RunScreen />);
    expect(text("phase-left")).toBe("10:00");
    expect(mockKeepAwake).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("cardio-toggle"));
    expect(feedback.phase).toHaveBeenCalledTimes(1);
    expect(mockKeepAwake).toHaveBeenCalledWith("cardio");

    await fireEvent.press(screen.getByTestId("cardio-skip"));
    expect(text("phase-label")).toBe("Interval 1/4");
    expect(text("phase-left")).toBe("4:00");
    expect(text("block-of")).toBe("Block 2 of 9");
    expect(text("cardio-target")).toMatch(/168–187 bpm/);
    expect(text("next-block")).toMatch(/^Next: Active recovery · Z2/);
    expect(feedback.phase).toHaveBeenCalledTimes(2);

    await fireEvent.press(screen.getByTestId("cardio-toggle"));
    expect(text("cardio-target")).toBe("Paused");
    await pass(30 * min);
    expect(text("phase-left")).toBe("4:00");
    await fireEvent.press(screen.getByTestId("cardio-toggle"));
    await pass(1500);
    expect(text("phase-left")).toBe("3:59");
    await pass(2 * min - 1500);
    expect(screen.getByTestId("playhead", { includeHiddenElements: true })).toHaveStyle({ start: "50%" }); // half-way through this block, not the session
  });

  it("ticks before a change but stays quiet about blocks that passed in the background", async () => {
    await cardio().prepare("norwegian-4x4");
    await cardio().start();
    await render(<RunScreen />);
    await pass(10 * min - 2500); // suspended, back 2.5 s before the interval
    expect(feedback.phase).not.toHaveBeenCalled();
    expect(feedback.tick).toHaveBeenCalledTimes(1);
    await pass(1500);
    await pass(1200);
    expect(feedback.phase).toHaveBeenCalledTimes(1);
    await pass(8 * min);
    expect(text("phase-label")).toBe("Interval 2/4");
    expect(feedback.phase).toHaveBeenCalledTimes(1);
  });

  it("finishes early, keeps going, then saves", async () => {
    await cardio().prepare("tempo");
    await cardio().start();
    await render(<RunScreen />);
    await fireEvent.press(screen.getByTestId("cardio-finish"));
    expect(screen.getByTestId("save-cardio")).toBeDisabled();
    await fireEvent.press(screen.getByTestId("cardio-keep-going"));
    await pass(12 * min);
    await fireEvent.press(screen.getByTestId("cardio-finish"));
    expect(text("cardio-minutes")).toBe("12");
    await fireEvent.press(screen.getByTestId("save-cardio"));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(useLogStore.getState().sessions).toMatchObject([{ durationMin: 12, cardio: { status: "partial" } }]);
    expect(screen.queryByTestId("cardio-empty")).toBeNull();
  });

  it("shows the summary when the plan ends, and discards only after confirming", async () => {
    await cardio().prepare("recovery", 15);
    await cardio().start();
    time += 15 * min - 500;
    await render(<RunScreen />);
    await pass(700);
    expect(screen.getByText("Session complete")).toBeTruthy();
    expect(feedback.restOver).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("cardio-keep-going")).toBeNull();
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await fireEvent.press(screen.getByTestId("discard-cardio"));
    expect(cardio().active).not.toBeNull();
    await act(async () => alert.mock.calls[0][2]![1].onPress!());
    expect(cardio().active).toBeNull();
    expect(await repos().sessions.count()).toBe(0);
  });

  it("follows the language while running, and lays out right to left in Arabic", async () => {
    await cardio().prepare("norwegian-4x4");
    await cardio().start();
    await cardio().skip();
    await act(async () => useAppStore.getState().setLocale("ar"));
    await render(<RunScreen />);
    expect(text("phase-label")).toBe("فترة 1/4");
    expect(screen.getByTestId("screen-cardio-run")).toHaveStyle({ direction: "rtl" });
  });

  it("explains itself when nothing is running", async () => {
    await render(<RunScreen />);
    expect(screen.getByTestId("cardio-empty")).toBeTruthy();
  });
});
