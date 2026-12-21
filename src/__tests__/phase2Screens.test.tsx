import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";
import { DATASET } from "@/data/dataset";
import { repos, resetDatabaseForTests } from "@/db";
import { ExerciseScreen } from "@/features/exercise/ExerciseScreen";
import { SessionScreen } from "@/features/session/SessionScreen";
import { TrainScreen } from "@/features/train/TrainScreen";
import { setActiveLocale } from "@/i18n";
import { useAppStore } from "@/stores/app";
import { useLogStore } from "@/stores/log";
import { useSessionStore } from "@/stores/session";
import { TRAIN_DEFAULTS, useTrainStore } from "@/stores/train";
import { openNodeDb } from "@/test/nodeDb";
import { feedback } from "@/features/session/feedback";

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => {
  const { useEffect } = jest.requireActual("react");
  return {
    get router() {
      return mockRouter;
    },
    useRouter: () => mockRouter,
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (cb: () => void | (() => void)) => useEffect(cb, [cb]),
  };
});
jest.mock("expo-keep-awake", () => ({ useKeepAwake: jest.fn() }));
jest.mock("@/features/session/feedback", () => ({ feedback: { tick: jest.fn(), restOver: jest.fn(), setDone: jest.fn() } }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

beforeEach(async () => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  mockParams = {};
  resetDatabaseForTests();
  setActiveLocale("en");
  useAppStore.setState({ status: "idle", error: null, locale: "en", exerciseCount: 0 });
  useLogStore.setState({ sessions: [], favorites: [], weights: [], pendingSync: 0, hydrated: false });
  useTrainStore.setState({ ...TRAIN_DEFAULTS, error: null, hydrated: false });
  useSessionStore.setState({ active: null, restUntil: null, restTotal: 0, unit: "kg", previous: {}, hydrated: false });
  await useAppStore.getState().boot({ open: async () => openNodeDb(), dataset: DATASET });
});

describe("Train flow", () => {
  it("goes equipment → muscles → workout and starts a session", async () => {
    await render(<TrainScreen />);
    expect(screen.getByText("What can you train with?")).toBeTruthy();
    expect(screen.getByTestId("next-muscles")).toBeDisabled();

    await fireEvent.press(screen.getByTestId("equipment-dumbbell"));
    expect(screen.getByTestId("footer-summary").props.children).toMatch(/exercises match/);
    await fireEvent.press(screen.getByTestId("next-muscles"));
    expect(screen.getByText("What do you want to train?")).toBeTruthy();
    expect(screen.getByTestId("build")).toBeDisabled();

    await fireEvent.press(screen.getByTestId("muscle-biceps"));
    await fireEvent.press(screen.getByTestId("muscle-chest"));
    expect(screen.getByTestId("footer-summary").props.children).toBe("2 muscles");
    await fireEvent.press(screen.getByTestId("build"));
    expect(screen.getByText("Your workout")).toBeTruthy();
    expect(screen.getByTestId("workout-row-0")).toBeTruthy();

    // Customise: fewer exercises, a different goal, a swap and a removal.
    const n = useTrainStore.getState().workout.length;
    await fireEvent.press(screen.getByTestId("goal-endurance"));
    expect(useTrainStore.getState().goal).toBe("endurance");
    await fireEvent.press(screen.getByTestId("remove-0"));
    expect(useTrainStore.getState().workout).toHaveLength(n - 1);
    await fireEvent.press(screen.getByTestId("shuffle"));
    expect(useTrainStore.getState().workout.length).toBeGreaterThan(0);

    await fireEvent.press(screen.getByTestId("start-workout"));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith("/session"));
    expect(useSessionStore.getState().active!.title).toBe("Biceps + Chest");
  });

  it("dims muscles that have no exercises for the chosen equipment", async () => {
    useTrainStore.setState({ equipment: ["exercise ball"], step: 1 });
    await render(<TrainScreen />);
    const muscleWithNone = Object.keys({ neck: 1, abductors: 1, adductors: 1, traps: 1 }).find(
      (k) => screen.queryByTestId(`muscle-${k}`)?.props.accessibilityState?.disabled
    );
    expect(muscleWithNone).toBeDefined();
  });

  it("asks before replacing a workout in progress and offers to resume it", async () => {
    useTrainStore.setState({ equipment: ["dumbbell"], muscles: ["biceps"] });
    useTrainStore.getState().build();
    await useSessionStore.getState().start("Old one", "muscle", useTrainStore.getState().workout);
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await render(<TrainScreen />);
    expect(screen.getByTestId("resume-card")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("resume-card"));
    expect(mockRouter.push).toHaveBeenCalledWith("/session");
    await fireEvent.press(screen.getByTestId("start-workout"));
    expect(alert).toHaveBeenCalledWith("Replace the workout in progress?", expect.any(String), expect.any(Array));
  });

  it("works in Arabic", async () => {
    await act(() => useAppStore.getState().setLocale("ar"));
    await render(<TrainScreen />);
    expect(screen.getByLabelText("الخطوة 1 من 3: الأدوات")).toBeTruthy();
  });
});

describe("Exercise detail", () => {
  it("shows translated instructions and swaps in an alternative", async () => {
    useTrainStore.setState({ equipment: ["dumbbell", "barbell"], muscles: ["biceps"], count: 3 });
    useTrainStore.getState().build();
    const ex = useTrainStore.getState().workout[0];
    mockParams = { id: ex.id, slot: "0" };
    await act(() => useAppStore.getState().setLocale("fr"));
    await render(<ExerciseScreen />);
    await waitFor(() => expect(screen.getByTestId("exercise-name")).toBeTruthy());
    expect(screen.getByTestId("exercise-name").props.children).toBe(DATASET.translations.fr[ex.id].name);
    expect(screen.getByText(DATASET.translations.fr[ex.id].instructions[0])).toBeTruthy();

    await fireEvent.press(screen.getByTestId("favorite"));
    await waitFor(() => expect(useLogStore.getState().favorites.map((f) => f.id)).toEqual([ex.id]));
    expect(useLogStore.getState().favorites[0].name).toBe(ex.name); // stored in English

    const alt = useTrainStore.getState().alternatives(0)[0];
    await fireEvent.press(screen.getByTestId(`use-${alt.id}`));
    expect(useTrainStore.getState().workout[0].id).toBe(alt.id);
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("handles an unknown exercise", async () => {
    mockParams = { id: "Not_A_Real_Exercise" };
    await render(<ExerciseScreen />);
    await waitFor(() => expect(screen.getByText("This exercise isn't in the library.")).toBeTruthy());
  });
});

describe("Session player", () => {
  beforeEach(async () => {
    useTrainStore.setState({ equipment: ["dumbbell", "barbell"], muscles: ["biceps", "triceps"], count: 3 });
    useTrainStore.getState().build();
  });

  it("shows an empty state when nothing is running", async () => {
    await render(<SessionScreen />);
    expect(screen.getByText("No workout running")).toBeTruthy();
  });

  it("logs sets with previous performance, rests, navigates and finishes", async () => {
    const workout = useTrainStore.getState().workout;
    await useLogStore.getState().saveSession({
      id: "before", kind: "strength", title: "Before", completedAt: "2026-01-01T10:00:00.000Z", durationMin: 20, volumeKg: 100,
      exercises: [{ id: workout[0].id, name: workout[0].name, sets: [{ reps: 10, weightKg: 10 }] }],
    });
    await useSessionStore.getState().start("Arms", "muscle", workout);
    await render(<SessionScreen />);

    expect(screen.getByTestId("previous-0").props.children).toBe("10 × 10");
    await fireEvent.changeText(screen.getByTestId("weight-0"), "12,5");
    await fireEvent.changeText(screen.getByTestId("reps-0"), "10");
    expect(screen.getByTestId("weight-1").props.value).toBe("12,5"); // pre-filled
    await fireEvent.press(screen.getByTestId("done-0"));
    expect(screen.getByTestId("stat-sets").props.children).toMatch(/^1\//);
    expect(screen.getByTestId("stat-volume").props.children).toBe("125");
    expect(screen.getByTestId("rest-timer")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("rest-skip"));
    expect(screen.queryByTestId("rest-timer")).toBeNull();

    await fireEvent.press(screen.getByTestId("add-set"));
    expect(useSessionStore.getState().active!.exercises[0].sets).toHaveLength(workout[0].sets + 1);
    await fireEvent.press(screen.getByTestId("remove-set"));

    await fireEvent.press(screen.getByTestId("next-exercise"));
    expect(useSessionStore.getState().active!.current).toBe(1);
    await fireEvent.press(screen.getByTestId("strip-0"));
    expect(useSessionStore.getState().active!.current).toBe(0);

    await fireEvent.press(screen.getByTestId("unit-toggle"));
    await waitFor(() => expect(useSessionStore.getState().unit).toBe("lb"));
    await fireEvent.press(screen.getByTestId("unit-toggle"));
    await waitFor(() => expect(useSessionStore.getState().unit).toBe("kg"));

    await fireEvent.press(screen.getByTestId("finish"));
    expect(screen.getByTestId("finish-sheet")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("save-workout"));
    await waitFor(() => expect(screen.getByTestId("finish-saved")).toBeTruthy());
    expect(screen.getByTestId("records")).toBeTruthy(); // 12.5 kg × 10 beats 10 kg × 10
    expect(await repos().sessions.count()).toBe(2);
    await fireEvent.press(screen.getByTestId("finish-done"));
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("cannot save a workout with no completed sets, and can discard it", async () => {
    await useSessionStore.getState().start("Arms", "muscle", useTrainStore.getState().workout);
    const alert = jest.spyOn(Alert, "alert").mockImplementation((_t, _m, buttons) => {
      void buttons?.find((b) => b.style === "destructive")?.onPress?.();
    });
    await render(<SessionScreen />);
    await fireEvent.press(screen.getByTestId("finish"));
    expect(screen.getByTestId("save-workout")).toBeDisabled();
    await fireEvent.press(screen.getByTestId("discard"));
    expect(alert).toHaveBeenCalled();
    await waitFor(() => expect(useSessionStore.getState().active).toBeNull());
    expect(await repos().sessions.count()).toBe(0);
  });

  it("counts down the rest with ticks, then signals the end once", async () => {
    await useSessionStore.getState().start("Arms", "muscle", useTrainStore.getState().workout);
    jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
    try {
      useSessionStore.setState({ restUntil: Date.now() + 4000, restTotal: 60 });
      await render(<SessionScreen />);
      expect(screen.getByTestId("rest-left").props.children).toBe("0:04");
      for (let i = 0; i < 18; i++) {
        await act(async () => {
          jest.advanceTimersByTime(250);
        });
      }
      expect(feedback.tick).toHaveBeenCalledTimes(3);
      expect(feedback.restOver).toHaveBeenCalledTimes(1);
      expect(useSessionStore.getState().restUntil).toBeNull();
      expect(screen.queryByTestId("rest-timer")).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it("stops a rest that ended long ago without beeping", async () => {
    await useSessionStore.getState().start("Arms", "muscle", useTrainStore.getState().workout);
    useSessionStore.setState({ restUntil: Date.now() - 60_000, restTotal: 60 });
    await render(<SessionScreen />);
    await waitFor(() => expect(useSessionStore.getState().restUntil).toBeNull(), { timeout: 5000 });
    expect(feedback.restOver).not.toHaveBeenCalled();
  });
});
