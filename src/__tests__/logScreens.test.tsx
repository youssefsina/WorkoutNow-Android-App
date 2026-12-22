// The Log tab, the history and the saved exercises on the real database.
import fs from "fs";
import os from "os";
import path from "path";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { Alert, StyleSheet, type AlertButton } from "react-native";
import { useToast } from "@/components/Toast";
import type { LoggedSession } from "@/core/types";
import { DATASET } from "@/data/dataset";
import { repos, resetDatabaseForTests } from "@/db";
import { HistoryScreen } from "@/features/log/HistoryScreen";
import { LogScreen } from "@/features/log/LogScreen";
import { SavedScreen } from "@/features/log/SavedScreen";
import { setActiveLocale, translator, type Locale } from "@/i18n";
import { useAppStore } from "@/stores/app";
import { useCardioStore } from "@/stores/cardio";
import { HISTORY_PAGE, useLogStore } from "@/stores/log";
import { useProfileStore } from "@/stores/profile";
import { useSessionStore } from "@/stores/session";
import { TRAIN_DEFAULTS, useTrainStore } from "@/stores/train";
import { sampleSession } from "@/test/helpers";
import { openNodeDb, type NodeDb } from "@/test/nodeDb";

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn(), dismissTo: jest.fn(), canGoBack: jest.fn(() => true), canDismiss: jest.fn(() => false) };
jest.mock("expo-router", () => ({
  get router() {
    return mockRouter;
  },
}));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const log = () => useLogStore.getState();
const text = (id: string) => screen.getByTestId(id).props.children;
const plain = (s: string) => s.replace(/[\u2066\u2068\u2069]/g, "").replace(/[\u00a0\u202f]/g, " ");

/** Local time in December 2026. The 22nd, a Tuesday, is today. */
const at = (day: number, hour = 9) => new Date(2026, 11, day, hour).toISOString();
const BENCH = "Barbell_Bench_Press_-_Medium_Grip";
const push = (id: string, day: number, over: Partial<LoggedSession> = {}) => sampleSession({ id, completedAt: at(day), ...over });
const rower = (id: string, day: number, over: Partial<LoggedSession> = {}) =>
  sampleSession({
    id,
    kind: "cardio",
    title: "Norwegian 4×4 · Rower",
    completedAt: at(day, 18),
    durationMin: 40,
    volumeKg: 0,
    exercises: [],
    goal: undefined,
    cardio: { sessionId: "norwegian-4x4", modality: "Rower", machine: "row", zoneMinutes: [5, 19, 0, 0, 16], status: "completed", intervals: { done: 4, total: 4 }, targetZones: [1, 2, 5], targetHr: [171, 190], kcal: 412 },
    ...over,
  });
const save = async (...sessions: LoggedSession[]) => {
  for (const s of sessions) await act(() => log().saveSession(s));
};

const alerts = () => jest.mocked(Alert.alert).mock.calls;
/** Presses a button of the confirmation that is on screen. */
const answer = async (label: string) => {
  const button = (alerts().at(-1)![2] as AlertButton[]).find((b) => b.text === label)!;
  await act(async () => button.onPress?.());
};
const open = async (id: string) => fireEvent.press(await screen.findByTestId(`session-${id}-toggle`));

/** A new process on the same database, as after a force stop. */
async function boot(db: NodeDb) {
  resetDatabaseForTests();
  setActiveLocale("en");
  useAppStore.setState({ status: "idle", error: null, locale: "en", exerciseCount: 0 });
  useLogStore.setState({ sessions: [], older: [], total: 0, favorites: [], weights: [], pendingSync: 0, hydrated: false });
  useProfileStore.setState({ profile: {}, hydrated: false });
  useCardioStore.setState({ active: null, touchedAt: 0, hydrated: false });
  useSessionStore.setState({ active: null, unit: "kg", hydrated: false });
  useTrainStore.setState({ ...TRAIN_DEFAULTS, error: null, hydrated: false });
  await useAppStore.getState().boot({ open: async () => db, dataset: DATASET });
  expect(useAppStore.getState().status).toBe("ready");
}

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "queueMicrotask", "performance"] });
  jest.setSystemTime(new Date(2026, 11, 22, 20));
  jest.clearAllMocks();
  mockRouter.canDismiss.mockReturnValue(false);
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  useToast.setState({ message: null });
  await boot(openNodeDb());
});
afterEach(() => jest.useRealTimers());

describe("dashboard", () => {
  it("sums up a mixed history", async () => {
    await save(push("a", 22), rower("b", 21), push("c", 17, { volumeKg: 2000 }), push("d", 8), rower("e", 1));
    await render(<LogScreen />);
    expect((await screen.findByTestId("week-sessions")).props.children).toBe("2");
    expect(text("streak")).toBe("4-week streak");
    expect(text("volume")).toBe("3,610");
    expect(text("cardio-week")).toBe("40");
    expect(text("cardio-week-detail")).toBe("This week · 51/150 WHO min");
    expect(text("training-days")).toBe("5 training days");
    expect(text("open-history-count")).toBe("5 sessions");
    expect(screen.queryByTestId("see-history")).toBeNull();
    // Newest first, both kinds together.
    const recent = within(screen.getByTestId("recent")).getAllByTestId(/^session-.-meta$/).map((x) => x.props.testID);
    expect(recent).toEqual(["a", "b", "c", "d", "e"].map((id) => `session-${id}-meta`));
    expect(text("session-a-meta")).toBe("Today · 45 min · 3 sets");
    expect(text("session-b-meta")).toBe("Yesterday · 40 min");
  });

  it("works without any history", async () => {
    await render(<LogScreen />);
    expect((await screen.findByTestId("week-sessions")).props.children).toBe("0");
    expect(text("streak")).toBe("Start a streak this week");
    expect([text("volume"), text("cardio-week"), text("day-empty")]).toEqual(["0", "0", "No session"]);
    expect(text("open-history-count")).toBe("No sessions yet");
    expect(screen.getByTestId("records-empty")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("empty-train"));
    await fireEvent.press(screen.getByTestId("empty-cardio"));
    expect(mockRouter.navigate.mock.calls).toEqual([["/"], ["/cardio"]]);
  });

  it("updates by itself when a workout and a cardio session are saved", async () => {
    await render(<LogScreen />);
    await screen.findByTestId("history-empty");
    await save(push("a", 22));
    await waitFor(() => expect(text("week-sessions")).toBe("1"));
    expect([text("volume"), text("cardio-week"), text("streak")]).toEqual(["1,610", "0", "1-week streak"]);
    expect(plain(text(`record-${BENCH}-lift`))).toBe("62.5 kg × 8 · 22 Dec");
    await save(rower("b", 22));
    await waitFor(() => expect(text("week-sessions")).toBe("2"));
    expect([text("volume"), text("cardio-week"), text("training-days")]).toEqual(["1,610", "40", "1 training day"]);
    expect(within(screen.getByTestId("day-2026-12-22")).getByTestId("dot-both")).toBeTruthy();
  });

  it("counts nothing for a workout or cardio session that is running or discarded", async () => {
    await render(<LogScreen />);
    await screen.findByTestId("history-empty");
    await act(async () => {
      await useSessionStore.getState().start("Push", "muscle", []);
      await useCardioStore.getState().prepare("zone2", 30);
      await useCardioStore.getState().start();
    });
    jest.setSystemTime(new Date(2026, 11, 22, 20, 20));
    await act(async () => {
      await useSessionStore.getState().discard();
      await useCardioStore.getState().discard();
    });
    expect([text("week-sessions"), text("volume"), text("cardio-week")]).toEqual(["0", "0", "0"]);
    expect(await repos().sessions.count()).toBe(0);
  });

  it("starts a new week by itself at midnight on Monday", async () => {
    await save(push("a", 22));
    await render(<LogScreen />);
    expect((await screen.findByTestId("week-sessions")).props.children).toBe("1");
    jest.setSystemTime(new Date(2026, 11, 28, 0, 0, 5));
    await act(async () => jest.advanceTimersByTime(60_000));
    await waitFor(() => expect(text("week-sessions")).toBe("0"));
    expect(text("streak")).toBe("1-week streak");
    expect(text("volume")).toBe("1,610"); // still within 7 days
    expect(plain(text("session-a-meta"))).toBe("Tuesday · 45 min · 3 sets");
  });

  it("follows the weight unit without saving anything again", async () => {
    await save(push("a", 22));
    await render(<LogScreen />);
    await screen.findByTestId("volume");
    await open("a");
    expect(plain(text("session-a-sets-0"))).toBe("60 kg × 8 · 62.5 kg × 8");
    await act(() => useSessionStore.getState().setUnit("lb"));
    expect(text("volume")).toBe("3,549");
    expect(plain(text("session-a-sets-0"))).toBe("132.3 lb × 8 · 137.8 lb × 8");
    expect(plain(text(`record-${BENCH}-lift`))).toBe("137.8 lb × 8 · 22 Dec");
    expect(plain(text(`record-${BENCH}-e1rm`))).toBe("175 lb");
    expect((await repos().sessions.get("a"))!.volumeKg).toBe(1610);
  });

  it("is the same after the app is killed", async () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "wn-log-")), "app.db");
    await boot(openNodeDb(file));
    await save(push("a", 22), rower("b", 21), push("c", 14));
    await act(() => log().removeSession("a"));
    await act(() => log().toggleFavorite({ id: BENCH, name: "Barbell Bench Press - Medium Grip" }));
    await boot(openNodeDb(file));
    await render(<LogScreen />);
    expect((await screen.findByTestId("week-sessions")).props.children).toBe("1");
    expect([text("streak"), text("volume"), text("open-history-count"), text("open-saved-count")]).toEqual(["2-week streak", "0", "2 sessions", "1 exercise"]);
  });

  it("offers a retry when the history can't be read", async () => {
    const broken = jest.spyOn(repos().sessions, "topLifts").mockRejectedValueOnce(new Error("disk I/O error"));
    await render(<LogScreen />);
    expect(await screen.findByText("disk I/O error")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("log-retry"));
    expect(await screen.findByTestId("week-sessions")).toBeTruthy();
    expect(screen.queryByTestId("log-error")).toBeNull();
    broken.mockRestore();
  });
});

describe("training calendar", () => {
  it("shows a day when it is tapped, stepped to, or adjusted with a screen reader", async () => {
    await save(push("a", 21), rower("b", 21), push("c", 18));
    await render(<LogScreen />);
    expect((await screen.findByTestId("day-date")).props.children).toBe("Today · 22 December");
    expect(screen.getByTestId("day-empty")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("day-2026-12-21"));
    await waitFor(() => expect(text("day-date")).toBe("Monday 21 December"));
    expect([text("day-session-0"), text("day-session-1")].map(plain)).toEqual(["Push · 45 min", "Norwegian 4×4 · Rower · 40 min"]);

    await fireEvent.press(screen.getByTestId("day-prev"));
    await waitFor(() => expect(text("day-date")).toBe("Sunday 20 December"));
    const grid = screen.getByTestId("calendar-grid");
    await fireEvent(grid, "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
    await fireEvent(grid, "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
    await waitFor(() => expect(plain(screen.getByTestId("calendar-grid").props.accessibilityValue.text)).toBe("Friday 18 December. Push · 45 min"));
    await fireEvent(grid, "accessibilityAction", { nativeEvent: { actionName: "increment" } });
    await waitFor(() => expect(text("day-date")).toBe("Saturday 19 December"));
  });

  it("goes back 13 weeks and no further than today", async () => {
    await render(<LogScreen />);
    await screen.findByTestId("calendar");
    expect(screen.getByTestId("day-next").props.accessibilityState).toEqual({ disabled: true });
    await fireEvent.press(screen.getByTestId("day-2026-12-23")); // tomorrow
    expect(text("day-date")).toBe("Today · 22 December");
    await fireEvent.press(screen.getByTestId("day-2026-09-28"));
    await waitFor(() => expect(text("day-date")).toBe("Monday 28 September"));
    expect(screen.getByTestId("day-prev").props.accessibilityState).toEqual({ disabled: true });
  });
});

describe("session details", () => {
  it("shows the sets of a workout", async () => {
    await save(push("a", 22));
    await render(<HistoryScreen />);
    expect(screen.queryByTestId("session-a-details")).toBeNull();
    await open("a");
    const details = within(await screen.findByTestId("session-a-details"));
    expect(details.getByText("Barbell Bench Press")).toBeTruthy();
    expect(plain(text("session-a-sets-1"))).toBe("15 reps");
    expect(details.getByText("Chest")).toBeTruthy();
    expect(plain(details.getByText(/1,610/).props.children)).toBe("1,610 kg");
    await open("a");
    await waitFor(() => expect(screen.queryByTestId("session-a-details")).toBeNull());
  });

  it("shows the protocol, machine, zones and calories of a cardio session", async () => {
    await save(rower("b", 21));
    await render(<HistoryScreen />);
    await open("b");
    const details = within(await screen.findByTestId("session-b-details"));
    const shown = details.getAllByText(/./).map((x) => plain([x.props.children].flat().join("")));
    expect(shown).toEqual(expect.arrayContaining(["Norwegian 4×4", "Rower", "40 min", "4/4", "Z5", "171–190 bpm", "≈ 412 kcal (estimate)", "16′"]));
    expect(shown).not.toContain("Ended early");
  });

  it("copes with cardio saved by the web app, ended early, or without details", async () => {
    await save(
      rower("web", 21, { title: "Zone 2 · Bike", cardio: { sessionId: "zone2", modality: "Bike", zoneMinutes: [10, 30, 0, 0, 0] } }),
      rower("early", 20, { durationMin: 12, cardio: { ...rower("x", 1).cardio!, status: "partial", plannedSec: 2580, kcal: undefined, intervals: { done: 1, total: 4 } } }),
      rower("bare", 19, { title: "Old run", cardio: undefined })
    );
    await render(<HistoryScreen />);
    for (const id of ["web", "early", "bare"]) await open(id);
    expect(within(screen.getByTestId("session-web-details")).queryByText("Calories")).toBeNull();
    const early = within(screen.getByTestId("session-early-details"));
    expect(early.getByText("Ended early")).toBeTruthy();
    expect(early.getByText("12 min of 43 min planned")).toBeTruthy();
    expect(screen.getByText("Old run")).toBeTruthy();
  });
});

describe("deleting", () => {
  it("asks first, deletes only that session, and updates every number", async () => {
    await act(() => log().toggleFavorite({ id: BENCH, name: "Barbell Bench Press - Medium Grip" }));
    await act(() => log().logWeight("2026-12-20", 72));
    useProfileStore.getState().followPlan("ppl");
    const heavy = push("heavy", 22, { volumeKg: 500, exercises: [{ id: BENCH, name: "Barbell Bench Press", sets: [{ reps: 5, weightKg: 100 }] }] });
    await save(heavy, push("a", 21), rower("b", 21));
    await render(<LogScreen />);
    await waitFor(() => expect(plain(text(`record-${BENCH}-lift`))).toBe("100 kg × 5 · 22 Dec"));

    await open("heavy");
    await fireEvent.press(await screen.findByTestId("session-heavy-delete"));
    expect(alerts()[0][0]).toBe("Delete this session?");
    expect(plain(alerts()[0][1]!)).toContain("Push · 22 Dec");
    expect(log().total).toBe(3); // not before the answer
    await answer("Cancel");
    expect(log().total).toBe(3);

    await fireEvent.press(screen.getByTestId("session-heavy-delete"));
    await answer("Delete");
    await waitFor(() => expect(text("week-sessions")).toBe("2"));
    expect(screen.queryByTestId("session-heavy")).toBeNull();
    expect(text("volume")).toBe("1,610");
    expect(plain(text(`record-${BENCH}-lift`))).toBe("62.5 kg × 8 · 21 Dec");
    expect(useToast.getState().message).toBe("Session deleted");
    // Everything else is still there.
    expect(log().sessions.map((s) => s.id)).toEqual(["b", "a"]);
    expect((await repos().sessions.get("a"))!.exercises).toHaveLength(2);
    expect(log().favorites).toHaveLength(1);
    expect(log().weights).toHaveLength(1);
    expect(useProfileStore.getState().profile.plan).toBe("ppl");
  });

  it("does nothing the second time", async () => {
    await save(push("a", 22), push("b", 21));
    await render(<HistoryScreen />);
    await open("a");
    const del = await screen.findByTestId("session-a-delete");
    await fireEvent.press(del);
    await fireEvent.press(del);
    await answer("Delete");
    useToast.setState({ message: null });
    await answer("Delete");
    expect(log().total).toBe(1);
    expect(useToast.getState().message).toBeNull();
    expect((await repos().syncQueue.get("session", "a"))!.op).toBe("delete");
  });

  it("keeps the session and says so when it fails", async () => {
    await save(push("a", 22));
    await render(<HistoryScreen />);
    await open("a");
    const broken = jest.spyOn(repos().sessions, "remove").mockRejectedValueOnce(new Error("locked"));
    await fireEvent.press(await screen.findByTestId("session-a-delete"));
    await answer("Delete");
    expect(useToast.getState().message).toBe("Couldn't delete the session. Try again.");
    expect(screen.getByTestId("session-a")).toBeTruthy();
    broken.mockRestore();
  });
});

describe("long histories", () => {
  /** One session a day going back from today, straight into the database. */
  const years = async (count: number) => {
    for (let i = 0; i < count; i++) {
      const s = sampleSession({ id: `h${i}`, completedAt: new Date(2026, 11, 22 - i, 9).toISOString(), exercises: [{ id: "Push_Up", name: "Push-Up", sets: [{ reps: 5, weightKg: i }] }] });
      await repos().sessions.save(s);
    }
    await act(() => log().hydrate());
  };

  it("loads older sessions while scrolling, and counts all of them on the dashboard", async () => {
    await years(HISTORY_PAGE + 30);
    expect(log().sessions).toHaveLength(HISTORY_PAGE);
    const history = await render(<HistoryScreen />);
    expect(text("screen-history-count")).toBe("130 sessions");
    const list = () => screen.getByTestId("history-list").props.data as LoggedSession[];
    await act(async () => screen.getByTestId("history-list").props.onEndReached());
    await waitFor(() => expect(list()).toHaveLength(130));
    expect(list().map((s) => s.id)).toEqual(Array.from({ length: 130 }, (_, i) => `h${i}`));
    // Nothing more to load.
    await act(() => log().loadOlder());
    expect(list()).toHaveLength(130);

    // Deleting from the loaded part and from the older part leaves neither gaps nor repeats.
    await act(() => log().removeSession("h3"));
    await act(() => log().removeSession("h120"));
    expect(list().map((s) => s.id)).toEqual(Array.from({ length: 130 }, (_, i) => `h${i}`).filter((id) => id !== "h3" && id !== "h120"));
    await history.unmount();

    await render(<LogScreen />);
    expect((await screen.findByTestId("streak")).props.children).toBe("20-week streak"); // Monday 10 August to 21 December
    // The record is older than anything the store keeps in memory.
    expect(plain(text("record-Push_Up-lift"))).toBe("129 kg × 5 · 15 Aug");
    await fireEvent.press(screen.getByTestId("see-history"));
    expect(mockRouter.push).toHaveBeenCalledWith("/history");
  });

  it("lists the eight strongest records, and the rest on demand", async () => {
    await save(push("a", 22, { exercises: Array.from({ length: 11 }, (_, i) => ({ id: `ex${i}`, name: `Lift ${i}`, sets: [{ reps: 5, weightKg: 10 + i }] })) }));
    await render(<LogScreen />);
    await screen.findByTestId("records");
    const shown = () => screen.getAllByTestId(/^record-ex\d+$/).map((r) => r.props.testID);
    expect(shown()).toEqual([10, 9, 8, 7, 6, 5, 4, 3].map((i) => `record-ex${i}`));
    await fireEvent.press(screen.getByText("Show all 11"));
    await waitFor(() => expect(shown()).toHaveLength(11));
    await fireEvent.press(screen.getByText("Show less"));
    await waitFor(() => expect(shown()).toHaveLength(8));
  });
});

describe("saved exercises", () => {
  const PULL = "Pullups";

  it("lists them with their muscle, opens the exercise, and removes one for good", async () => {
    await act(() => log().toggleFavorite({ id: BENCH, name: "Barbell Bench Press - Medium Grip" }));
    jest.advanceTimersByTime(1000);
    await act(() => log().toggleFavorite({ id: PULL, name: "Pullups", focus: "lats" }));
    await render(<SavedScreen />);
    expect(text("screen-saved-count")).toBe("2 exercises");
    expect(within(screen.getByTestId(`saved-${PULL}`)).getByText("Lats")).toBeTruthy();
    // Saved outside a workout: the muscle comes from the library.
    expect(within(screen.getByTestId(`saved-${BENCH}`)).getByText("Chest")).toBeTruthy();
    await fireEvent.press(screen.getByTestId(`saved-${BENCH}-open`));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/exercise/[id]", params: { id: BENCH } });

    const heart = screen.getByLabelText("Remove Pullups from saved");
    await fireEvent.press(heart);
    await waitFor(() => expect(screen.queryByTestId(`saved-${PULL}`)).toBeNull());
    await act(() => log().removeFavorite(PULL)); // a second quick tap doesn't save it again
    expect((await repos().favorites.list()).map((f) => f.id)).toEqual([BENCH]);
    expect(useToast.getState().message).toBe("Removed from saved");
  });

  it("leads back to Train while there are none", async () => {
    mockRouter.canDismiss.mockReturnValue(true);
    await render(<SavedScreen />);
    expect(screen.getByTestId("saved-empty")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("empty-train"));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/");
    await fireEvent.press(screen.getByTestId("back"));
    expect(mockRouter.back).toHaveBeenCalled();
  });
});

describe("languages", () => {
  const use = (locale: Locale) => {
    setActiveLocale(locale);
    useAppStore.setState({ locale });
  };

  it.each(["fr", "ar"] as const)("is fully translated in %s", async (locale) => {
    await save(push("a", 22), rower("b", 21, { cardio: { ...rower("x", 1).cardio!, status: "partial", plannedSec: 2580 } }));
    await act(() => log().toggleFavorite({ id: BENCH, name: "Barbell Bench Press - Medium Grip" }));
    use(locale);
    const t = translator(locale);
    await render(<LogScreen />);
    await screen.findByTestId("calendar");
    await open("a");
    await open("b");
    const all = screen.getAllByText(/./).map((x) => [x.props.children].flat(3).filter((c) => typeof c === "string").join(""));
    expect(all).toEqual(expect.arrayContaining([t("mobile.log.weeks"), t("mobile.log.recent"), t("me.records"), t("log.streak", { count: 1 }), t("mobile.log.endedEarly"), t("mobile.log.muscles")]));
    // English words that would show through if a string or a name were missed. "Push" is the user's own title.
    const english = /\b(session|week|today|yesterday|strength|both|volume lifted|saved|delete|personal|bench|press|rower|monday|december|set|sets|reps|estimate)\b/i;
    expect(all.filter((s) => english.test(s))).toEqual([]);
  });

  it("lays Arabic out from right to left, with weights and ranges kept left to right", async () => {
    await save(push("a", 22), rower("b", 21));
    use("ar");
    await render(<HistoryScreen />);
    expect(StyleSheet.flatten(screen.getByTestId("screen-history").props.style).direction).toBe("rtl");
    await open("a");
    expect(text("session-a-sets-0")).toContain("\u206660 kg × 8\u2069");
    await open("b");
    expect(screen.getByText(/\u2066171–190\u2069/)).toBeTruthy();
    // An English title must not turn the Arabic line around it left to right.
    await render(<LogScreen />);
    expect((await screen.findByTestId("day-session-0")).props.children).toBe("\u2068Push\u2069 · 45 دقيقة");
  });
});
