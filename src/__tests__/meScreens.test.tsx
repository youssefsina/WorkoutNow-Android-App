// The Me tab and the profile editor on the real database.
import fs from "fs";
import os from "os";
import path from "path";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { shareAsync } from "expo-sharing";
import { printToFileAsync } from "expo-print";
import { Alert, type AlertButton } from "react-native";
import { useToast } from "@/components/Toast";
import { DATASET } from "@/data/dataset";
import { resetDatabaseForTests } from "@/db";
import { CardioScreen } from "@/features/cardio/CardioScreen";
import { LogScreen } from "@/features/log/LogScreen";
import { MeScreen } from "@/features/me/MeScreen";
import { ProfileScreen } from "@/features/me/ProfileScreen";
import { SplitsScreen } from "@/features/splits/SplitsScreen";
import { TrainScreen } from "@/features/train/TrainScreen";
import { setActiveLocale } from "@/i18n";
import { useAppStore } from "@/stores/app";
import { useLogStore } from "@/stores/log";
import { flushAll } from "@/stores/persist";
import { useProfileStore } from "@/stores/profile";
import { useSessionStore } from "@/stores/session";
import { TRAIN_DEFAULTS, useTrainStore } from "@/stores/train";
import { sampleSession } from "@/test/helpers";
import { openNodeDb, type NodeDb } from "@/test/nodeDb";

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn(), canGoBack: jest.fn(() => true) };
jest.mock("expo-router", () => ({
  get router() {
    return mockRouter;
  },
  useFocusEffect: jest.fn(),
}));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
const profile = () => useProfileStore.getState().profile;
const update = (p: Parameters<ReturnType<typeof useProfileStore.getState>["update"]>[0]) => act(async () => useProfileStore.getState().update(p));
const log = () => useLogStore.getState();
const plain = (s: string) => s.replace(/[\u2066-\u2069]/g, "").replace(/[\u00a0\u202f]/g, " ");
const text = (id: string) => plain([screen.getByTestId(id).props.children].flat().join(""));
const press = async (id: string) => fireEvent.press(screen.getByTestId(id));
const type = async (id: string, value: string) => {
  await fireEvent(screen.getByTestId(id), "focus");
  await fireEvent.changeText(screen.getByTestId(id), value);
};
const alerts = () => jest.mocked(Alert.alert).mock.calls;
const answer = async (label: string) => {
  const button = (alerts().at(-1)![2] as AlertButton[]).find((b) => b.text === label)!;
  await act(async () => button.onPress?.());
};

async function boot(db: NodeDb) {
  resetDatabaseForTests();
  setActiveLocale("en");
  useAppStore.setState({ status: "idle", error: null, locale: "en", exerciseCount: 0 });
  useLogStore.setState({ sessions: [], older: [], total: 0, favorites: [], weights: [], pendingSync: 0, hydrated: false });
  useProfileStore.setState({ profile: {}, hydrated: false });
  useSessionStore.setState({ active: null, unit: "kg", hydrated: false });
  useTrainStore.setState({ ...TRAIN_DEFAULTS, error: null, hydrated: false });
  await useAppStore.getState().boot({ open: async () => db, dataset: DATASET });
}

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "queueMicrotask", "performance"] });
  jest.setSystemTime(new Date(2026, 11, 22, 20));
  jest.clearAllMocks();
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  useToast.setState({ message: null });
  await boot(openNodeDb());
});
afterEach(() => jest.useRealTimers());

const FULL = { goal: "lose", sex: "male", age: 30, heightCm: 180, weightKg: 80, activity: "moderate", experience: "intermediate", daysPerWeek: 4 } as const;

describe("without a profile", () => {
  it("asks for what is missing and shows no made-up numbers", async () => {
    await render(<MeScreen />);
    expect(text("current-goal")).toBe("Not set yet");
    for (const tile of ["weight", "height", "age", "experience", "days"]) expect(screen.getByTestId(`tile-${tile}-missing`)).toBeTruthy();
    expect([text("tile-bmi-value"), text("target-calories"), text("target-protein")]).toEqual(["—", "—", "—"]);
    expect(text("targets-missing-list")).toBe("Add your sex, age, height and weight to calculate calories and protein.");
    expect(screen.getByText(/this assumes 3 training days a week/)).toBeTruthy();
    expect(screen.getByTestId("plan-hint")).toBeTruthy();
    expect(screen.queryByTestId("follow-recommended")).toBeNull();
    expect([text("weight-latest"), screen.getByTestId("weight-empty") && "empty"]).toEqual(["—", "empty"]);
    expect(await screen.findByTestId("records-empty")).toBeTruthy();
    for (const id of ["edit-profile", "tile-weight", "complete-profile", "plan-complete"]) await press(id);
    expect(mockRouter.push.mock.calls).toEqual(Array(4).fill(["/profile"]));
  });

  it("asks only for what is still missing", async () => {
    await update({ sex: "female", weightKg: 60, age: 30 });
    await render(<MeScreen />);
    expect(text("targets-missing-list")).toBe("Add your height to calculate calories.");
    expect(text("target-protein")).toBe("72–96");
  });

  it("Train leads here to set a goal, until that is dismissed or done", async () => {
    const train = await render(<TrainScreen />);
    expect(screen.getByText("Set your goal")).toBeTruthy();
    await press("goal-prompt-open");
    expect(mockRouter.navigate).toHaveBeenCalledWith("/me");
    await train.unmount();
    await render(<MeScreen />);
    await press("profile-goal-muscle");
    await render(<TrainScreen />);
    expect(screen.queryByTestId("goal-prompt")).toBeNull();
  });
});

describe("dashboard", () => {
  it("shows the profile, and works everything out again when it changes", async () => {
    await update(FULL);
    await render(<MeScreen />);
    expect(text("current-goal")).toBe("Lose weight");
    expect(["weight", "height", "age", "bmi", "experience", "days"].map((k) => text(`tile-${k}-value`))).toEqual(["80.0 kg", "180 cm", "30 yrs", "24.7", "Some", "4 days"]);
    expect(["calories", "protein", "cardio", "strength"].map((k) => text(`target-${k}`))).toEqual(["2,260", "128–176", "250", "4"]);
    expect(screen.queryByTestId("targets-missing")).toBeNull();
    expect(screen.queryByText(/this assumes/)).toBeNull();
    expect(screen.getByText("Estimates, not medical advice.")).toBeTruthy();

    await press("profile-goal-muscle");
    expect(profile().goal).toBe("muscle");
    expect(["calories", "cardio"].map((k) => text(`target-${k}`))).toEqual(["3,060", "150"]);
    await update({ weightKg: 90 });
    expect(["calories", "protein"].map((k) => text(`target-${k}`))).toEqual(["3,210", "144–198"]);
  });

  it("explains the calories in the user's unit, and when they can't go lower", async () => {
    await update(FULL);
    await render(<MeScreen />);
    expect(screen.getByText(/500 kcal under maintenance, for roughly 0.5 kg a week/)).toBeTruthy();
    await act(async () => useSessionStore.getState().setUnit("lb"));
    expect(screen.getByText(/500 kcal under maintenance, for roughly 1 lb a week/)).toBeTruthy();
    await update({ sex: "female", weightKg: 50, heightCm: 155, age: 60, activity: "sedentary" });
    expect(text("target-calories")).toBe("1,200");
    expect(screen.getByText(/^Set to 1,200 kcal, the least advised without medical supervision/)).toBeTruthy();
    expect(screen.queryByText(/500 kcal under/)).toBeNull();
  });

  it("shows the cardio target the user chose, as Cardio does", async () => {
    await update({ ...FULL, cardioTarget: 210 });
    await render(<MeScreen />);
    expect(text("target-cardio")).toBe("210");
    expect(screen.getByText("This is your own cardio target. 250 min is suggested for your goal.")).toBeTruthy();
    await render(<CardioScreen />);
    expect(text("week-target")).toBe("210 min");
    expect(screen.getByTestId("field-age").props.value).toBe("30");
  });

  it("recommends a split, says why, and follows it through the plan of the Splits tab", async () => {
    await update(FULL);
    const me = await render(<MeScreen />);
    expect(text("plan-recommended")).toBe("Upper / Lower");
    expect(text("plan-reason")).toBe("Based on 4 days a week and your experience (1–3 years). Every muscle 2× / week.");
    await press("follow-recommended");
    expect(profile()).toMatchObject({ ...FULL, plan: "upper-lower", planSince: "2026-12-22" });
    expect(screen.queryByTestId("follow-recommended")).toBeNull();
    expect(text("plan-following")).toContain("You follow Upper / Lower, 4 days a week.");

    // Other preferences, another recommendation. Switching asks first, because the plan starts over.
    await update({ daysPerWeek: 6, experience: "advanced" });
    expect(text("plan-recommended")).toBe("Chest-Back / Shoulders-Arms / Legs");
    await press("follow-recommended");
    expect(profile().plan).toBe("upper-lower");
    await answer("Switch");
    expect(profile().plan).toBe("arnold");
    await me.unmount();
    await render(<SplitsScreen />);
    expect(screen.getByTestId("plan-since")).toBeTruthy();
    expect(screen.getAllByText("Chest-Back / Shoulders-Arms / Legs").length).toBeGreaterThan(0);
  });

  it("shows the top records of the Log, which has them all", async () => {
    const lift = (id: string, kg: number) => ({ id, name: id, sets: [{ reps: 1, weightKg: kg }] });
    await act(() => log().saveSession(sampleSession({ completedAt: new Date(2026, 11, 20).toISOString(), exercises: [lift("a", 60), lift("b", 100), lift("c", 80), lift("d", 40)] })));
    const me = await render(<MeScreen />);
    await screen.findByTestId("record-b");
    expect(within(screen.getByTestId("records")).getAllByTestId(/^record-.$/).map((x) => x.props.testID)).toEqual(["record-b", "record-c", "record-a"]);
    expect(text("record-b-e1rm")).toBe("100 kg");
    await press("all-records");
    expect(mockRouter.navigate).toHaveBeenCalledWith("/log");
    await me.unmount();
    await render(<LogScreen />);
    expect(await screen.findByTestId("record-d")).toBeTruthy();
  });
});

describe("editing", () => {
  it("saves every detail as it is typed, and nothing else", async () => {
    const others = { restingHr: 55, maxHr: 188, machine: "row", cardioTarget: 210, plan: "ppl", planSince: "2026-12-01" } as const;
    await update(others);
    await render(<ProfileScreen />);
    await press("sex-male");
    await type("edit-age", "30");
    await type("edit-height", "180");
    await type("edit-weight", "80.5");
    await press("experience-intermediate");
    await press("days-4");
    await press("activity-moderate");
    expect(profile()).toEqual({ ...others, sex: "male", age: 30, heightCm: 180, weightKg: 80.5, experience: "intermediate", daysPerWeek: 4, activity: "moderate" });
    expect(screen.queryByTestId("edit-target")).toBeNull();
    await update({ goal: "lose" });
    await type("edit-target", "75");
    expect(profile().targetWeightKg).toBe(75);
    await press("profile-done");
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("explains an invalid entry and keeps the last good value", async () => {
    await update({ heightCm: 180, age: 30 });
    await render(<ProfileScreen />);
    await type("edit-height", "17");
    expect(profile().heightCm).toBe(180); // still typing
    expect(screen.queryByTestId("edit-height-error")).toBeNull();
    await fireEvent(screen.getByTestId("edit-height"), "blur");
    expect(text("edit-height-error")).toBe("Enter 100–250");
    expect(profile().heightCm).toBe(180);
    await type("edit-height", "175");
    expect(profile().heightCm).toBe(175);
    expect(screen.queryByTestId("edit-height-error")).toBeNull();
    await type("edit-age", "");
    expect(profile().age).toBeUndefined();
    await type("edit-age", "abc-٣٥"); // letters are ignored, Arabic digits understood
    expect(profile().age).toBe(35);
  });

  it("takes and shows pounds, and stores the same weight", async () => {
    await render(<ProfileScreen />);
    await press("unit-lb");
    expect(useSessionStore.getState().unit).toBe("lb");
    await type("edit-weight", "180");
    await fireEvent(screen.getByTestId("edit-weight"), "blur");
    expect(screen.getByTestId("edit-weight").props.value).toBe("180");
    expect(profile().weightKg).toBe(81.65);
    await type("edit-weight", "25");
    await fireEvent(screen.getByTestId("edit-weight"), "blur");
    expect(text("edit-weight-error")).toBe("Enter 67–661");
    await press("unit-kg");
    expect(screen.getByTestId("edit-weight").props.value).toBe("81.7");
    expect(profile().weightKg).toBe(81.65);
    for (const id of ["edit-age", "edit-height", "edit-weight"]) expect(screen.getByTestId(id).props.keyboardType).toMatch(/^(number|decimal)-pad$/);
  });
});

describe("weight", () => {
  const weigh = async (kg: string) => {
    await type("weight-input", kg);
    await press("weight-save");
  };

  it("logs today and earlier days, one entry each, and draws the trend", async () => {
    await update({ goal: "lose", targetWeightKg: 76 });
    await render(<MeScreen />);
    await weigh("80");
    await waitFor(() => expect(text("weight-latest")).toBe("80.0"));
    expect(useToast.getState().message).toBe("Saved");
    expect(text("weight-logged")).toBe("Logged 22 Dec");
    expect(text("weight-left")).toBe("4.0 kg to go");
    expect(profile().weightKg).toBe(80);
    expect(screen.queryByTestId("weight-chart")).toBeNull();
    expect(screen.getByTestId("weight-next-day").props.accessibilityState.disabled).toBe(true);

    for (const kg of ["80,6", "81.2"]) {
      for (let i = 0; i < 7; i++) await press("weight-prev-day");
      await weigh(kg);
      await waitFor(() => expect(screen.getByTestId("weight-input").props.value).toBe(""));
    }
    expect(text("weight-day")).toBe("Weight on 8 Dec (kg)");
    expect(log().weights).toEqual([
      { date: "2026-12-08", kg: 81.2 },
      { date: "2026-12-15", kg: 80.6 },
      { date: "2026-12-22", kg: 80 },
    ]);
    expect(text("weight-latest")).toBe("80.0");
    expect(text("weight-rate-value")).toBe("−0.6 kg");
    expect(text("weight-pace")).toBe("On a healthy pace for your goal");
    expect([text("weight-change"), text("weight-since")]).toEqual(["−1.2 kg", "since 8 Dec"]);
    expect(screen.getByTestId("weight-chart").props.accessibilityLabel).toBeTruthy();
  });

  it("saving twice, or again on the same day, doesn't add an entry", async () => {
    await render(<MeScreen />);
    await type("weight-input", "80");
    const { onClick } = screen.getByTestId("weight-save").props;
    await act(async () => {
      onClick();
      onClick();
    });
    await waitFor(() => expect(log().weights).toHaveLength(1));
    await fireEvent(screen.getByTestId("weight-input"), "submitEditing");
    expect(screen.queryByTestId("weight-error")).toBeNull();
    expect(screen.getByText("Update")).toBeTruthy();
    await weigh("79.5");
    await waitFor(() => expect(log().weights).toEqual([{ date: "2026-12-22", kg: 79.5 }]));
  });

  it("refuses an impossible weight and says what is possible", async () => {
    await render(<MeScreen />);
    await weigh("8");
    expect(text("weight-error")).toBe("Enter 30–300");
    expect(log().weights).toEqual([]);
    await type("weight-input", "80");
    expect(screen.queryByTestId("weight-error")).toBeNull();
  });

  it("lists entries newest first and deletes one after asking", async () => {
    for (const [d, kg] of [["2026-12-01", 82], ["2026-12-10", 81], ["2026-12-20", 180]] as const) await log().logWeight(d, kg);
    await render(<MeScreen />);
    await press("weight-history");
    expect(screen.getAllByTestId(/^weight-\d{4}-\d\d-\d\d$/).map((x) => x.props.testID)).toEqual(["weight-2026-12-20", "weight-2026-12-10", "weight-2026-12-01"]);
    expect([text("weight-2026-12-10-kg"), text("weight-2026-12-10-diff")]).toEqual(["81.0 kg", "−1.0 kg"]);
    expect(screen.queryByTestId("weight-2026-12-01-diff")).toBeNull();
    await press("weight-2026-12-20-delete");
    expect(plain(alerts().at(-1)![1]!)).toContain("180.0 kg · 20 Dec");
    expect(log().weights).toHaveLength(3);
    await answer("Delete");
    await waitFor(() => expect(text("weight-latest")).toBe("81.0"));
    expect(profile().weightKg).toBe(81);
    expect(screen.queryByTestId("weight-2026-12-20")).toBeNull();
  });

  it("changes the period, and says so when a period has too little in it", async () => {
    for (const [d, kg] of [["2025-06-01", 95], ["2026-03-01", 88], ["2026-10-20", 84], ["2026-12-20", 82]] as const) await log().logWeight(d, kg);
    await render(<MeScreen />);
    const at = async (p: number) => {
      await press(`period-${p}`);
      return [text("weight-change"), text("weight-since")];
    };
    expect([text("weight-change"), text("weight-since")]).toEqual(["−2.0 kg", "since 20 Oct"]);
    expect(await at(365)).toEqual(["−6.0 kg", "since 1 Mar"]);
    expect(await at(0)).toEqual(["−13.0 kg", "since 1 Jun 2025"]);
    await press("period-30");
    expect(screen.getByTestId("weight-period-empty")).toBeTruthy();
    expect(screen.queryByTestId("weight-chart")).toBeNull();
  });
});

describe("report", () => {
  it("shares the PDF, and says so when it can't be made", async () => {
    await render(<MeScreen />);
    await press("report-share");
    await waitFor(() => expect(shareAsync).toHaveBeenCalledTimes(1));
    jest.spyOn(console, "warn").mockImplementationOnce(() => {});
    jest.mocked(printToFileAsync).mockRejectedValueOnce(new Error("printer"));
    await press("report-share");
    await waitFor(() => expect(useToast.getState().message).toBe("Could not create the PDF"));
    await press("report-save");
    await waitFor(() => expect(useToast.getState().message).toBe("Report saved"));
  });
});

describe("after a restart, in every language", () => {
  it("has kept the profile, the plan, the unit and the weigh-ins", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wn-me-"));
    const file = path.join(dir, "workoutnow.db");
    let db = openNodeDb(file);
    await boot(db);
    await update({ ...FULL, plan: "upper-lower", planSince: "2026-12-07", restingHr: 55 });
    await act(async () => useSessionStore.getState().setUnit("lb"));
    await log().logWeight("2026-12-01", 82);
    await log().logWeight("2026-12-22", 80);
    await flushAll();
    db.close();
    db = openNodeDb(file);
    await boot(db);
    await render(<MeScreen />);
    expect(text("tile-weight-value")).toBe("176.4 lb");
    expect(text("weight-change")).toBe("−4.4 lb");
    expect(text("plan-following")).toContain("Upper / Lower");
    expect(profile().restingHr).toBe(55);
    expect((globalThis as unknown as { __offlineFetch: jest.Mock }).__offlineFetch).not.toHaveBeenCalled();
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it.each([
    ["fr", "Perdre du poids", "80,0 kg", "Haut / Bas"],
    ["ar", "إنقاص الوزن", "80.0 kg", "علوي / سفلي"],
  ] as const)("reads well in %s", async (locale, goal, weight, split) => {
    await update(FULL);
    for (const [d, kg] of [["2026-12-01", 81.5], ["2026-12-10", 81], ["2026-12-22", 80]] as const) await log().logWeight(d, kg);
    await act(() => useAppStore.getState().setLocale(locale));
    const me = await render(<MeScreen />);
    await press("weight-history");
    expect(text("current-goal")).toBe(goal);
    expect(text("tile-weight-value")).toBe(weight);
    // The number and its unit stay together, left to right.
    expect(screen.getByTestId("tile-weight-value").props.children).toMatch(/^\u2066.*\u2069$/);
    expect(text("plan-recommended")).toBe(split);
    expect(screen.queryByText(/\{\w+\}|\b(me|mobile|profile|splits|common)\.\w/)).toBeNull();
    await me.unmount();
    await render(<ProfileScreen />);
    expect(screen.queryByText(/\{\w+\}|\b(me|mobile|profile|splits|common)\.\w/)).toBeNull();
  });
});
