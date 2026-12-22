import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { resetDatabaseForTests } from "@/db";
import { CardioScreen } from "@/features/cardio/CardioScreen";
import { LogScreen } from "@/features/log/LogScreen";
import { MeScreen } from "@/features/me/MeScreen";
import { SplitsScreen } from "@/features/splits/SplitsScreen";
import { BootError } from "@/components/BootError";
import { setActiveLocale } from "@/i18n";
import { useAppStore } from "@/stores/app";
import { openNodeDb } from "@/test/nodeDb";
import { tinyDataset } from "@/test/helpers";

jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

beforeEach(async () => {
  resetDatabaseForTests();
  setActiveLocale("en");
  useAppStore.setState({ status: "idle", error: null, locale: "en", exerciseCount: 0 });
  await useAppStore.getState().boot({ open: async () => openNodeDb(), dataset: tinyDataset() });
});

describe("tab screens", () => {
  it("Cardio lists five zones, Splits lists the splits, Log starts empty", async () => {
    await render(<CardioScreen />);
    expect(screen.getByText("Z5")).toBeTruthy();
    await render(<SplitsScreen />);
    expect(screen.getByText("Full Body")).toBeTruthy();
    await render(<LogScreen />);
    expect((await screen.findByTestId("week-sessions")).props.children).toBe("0");
    expect(screen.getByTestId("history-empty")).toBeTruthy();
  });

  it("Me switches the language for the whole app", async () => {
    await render(<MeScreen />);
    await fireEvent.press(screen.getByTestId("lang-fr"));
    await waitFor(() => expect(useAppStore.getState().locale).toBe("fr"));
    expect(screen.getByText("Langue")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("lang-ar"));
    await waitFor(() => expect(screen.getByText("اللغة")).toBeTruthy());
    // Arabic aligns right through the layout direction. An explicit textAlign "right" would be
    // read as "end" inside the right-to-left layout and put the text on the left on Android.
    const style = StyleSheet.flatten(screen.getByText("اللغة").props.style);
    expect(style.writingDirection).toBe("rtl");
    expect(style.textAlign).toBeUndefined();
  });

  it("boot error offers a retry", async () => {
    useAppStore.setState({ status: "error", error: "disk full" });
    await render(<BootError />);
    expect(screen.getByText("disk full")).toBeTruthy();
    expect(screen.getByText("Try again")).toBeTruthy();
  });
});
