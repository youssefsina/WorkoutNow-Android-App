import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { loadAsync } from "expo-font";
import { Linking, StyleSheet } from "react-native";
import { AppHeader, SOURCE_URL } from "@/components/shell/AppHeader";
import { TabBar, TABS } from "@/components/shell/TabBar";
import { ToastHost, useToast } from "@/components/Toast";
import { Text } from "@/components/ui/Text";
import { resetDatabaseForTests } from "@/db";
import { setActiveLocale } from "@/i18n";
import { useAppStore } from "@/stores/app";
import { tinyDataset } from "@/test/helpers";
import { openNodeDb } from "@/test/nodeDb";
import { FONT_FILES, fontFace, loadFonts } from "@/theme/fonts";
import { colors, cssVariables, type } from "@/theme/tokens";

jest.mock("expo-font", () => ({ loadAsync: jest.fn(async () => {}) }));
jest.mock("expo-router", () => ({ router: { navigate: jest.fn() } }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 24, bottom: 48, left: 0, right: 0 }) }));

const root = join(__dirname, "../..");
const style = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style);

beforeEach(async () => {
  resetDatabaseForTests();
  setActiveLocale("en");
  useToast.setState({ message: null });
  useAppStore.setState({ status: "idle", error: null, locale: "en", exerciseCount: 0 });
  await useAppStore.getState().boot({ open: async () => openNodeDb(), dataset: tinyDataset() });
});

describe("theme", () => {
  it("has the same tokens in dark and light", () => {
    expect(Object.keys(colors.light)).toEqual(Object.keys(colors.dark));
    expect(cssVariables(colors.dark)).toMatchObject({ "--accent": "214 251 75", "--on-accent": "12 14 4", "--line": "rgba(255, 255, 255, 0.071)" });
  });

  it("keeps colour literals out of screens and components", () => {
    const files = ["components", "features", "app"].flatMap((d) => (readdirSync(join(root, "src", d), { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx")).map((f) => join(root, "src", d, f)));
    expect(files.length).toBeGreaterThan(20);
    const literal = /#[0-9a-f]{6}\b|\brgba?\(|\b(bg|text|border)-(white|black)\b/i;
    expect(files.filter((f) => literal.test(readFileSync(f, "utf8")))).toEqual([]);
  });
});

describe("fonts", () => {
  it("ships a file for every face, exact for each weight the type scale uses", () => {
    const shipped = readdirSync(join(root, "assets/fonts")).filter((f) => f.endsWith(".ttf"));
    expect(Object.keys(FONT_FILES).map((f) => `${f}.ttf`).sort()).toEqual(shipped.sort());
    const name = { "400": "Regular", "500": "Medium", "600": "SemiBold", "700": "Bold" };
    for (const s of Object.values(type)) {
      for (const arabic of [false, true]) expect(fontFace(s.family, s.fontWeight, arabic)).toMatch(new RegExp(`-${name[s.fontWeight]}$`));
    }
  });

  it("opens in the system font if the files can't be read", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.mocked(loadAsync).mockRejectedValueOnce(new Error("bad font"));
    await expect(loadFonts()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
  });

  it("switches typeface with the language", async () => {
    await render(<Text variant="display">Title</Text>);
    expect(StyleSheet.flatten(screen.getByText("Title").props.style).fontFamily).toBe("InterTight-Bold");
    await act(() => useAppStore.getState().setLocale("ar"));
    const ar = StyleSheet.flatten(screen.getByText("Title").props.style);
    expect(ar).toMatchObject({ fontFamily: "NotoKufiArabic-Bold", letterSpacing: 0, writingDirection: "rtl" });
    expect(ar.textTransform).toBeUndefined();
  });
});

describe("header", () => {
  it("changes the language from the menu", async () => {
    await render(<AppHeader />);
    expect(screen.queryByTestId("language-menu")).toBeNull();
    await fireEvent.press(screen.getByTestId("header-language"));
    await fireEvent.press(screen.getByTestId("menu-lang-ar"));
    await waitFor(() => expect(useAppStore.getState().locale).toBe("ar"));
    expect(screen.queryByTestId("language-menu")).toBeNull();
    expect(screen.getByLabelText("اللغة")).toBeTruthy();
  });

  it("opens the source code, and says so when it can't", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValueOnce(undefined);
    await render(<AppHeader />);
    await fireEvent.press(screen.getByTestId("header-github"));
    expect(open).toHaveBeenCalledWith(SOURCE_URL);
    open.mockRejectedValueOnce(new Error("no browser"));
    await fireEvent.press(screen.getByTestId("header-github"));
    await waitFor(() => expect(useToast.getState().message).toBe("Couldn't open the link."));
  });

  it("is honest about the light theme", async () => {
    await render(
      <>
        <AppHeader />
        <ToastHost />
      </>
    );
    await fireEvent.press(screen.getByTestId("header-theme"));
    expect(screen.getByText("Light theme is coming in a later update.")).toBeTruthy();
  });
});

describe("tab bar", () => {
  const props = (index = 0) => ({
    state: { index, routes: TABS.map((x) => ({ key: `${x.route}-1`, name: x.route })) },
    emitter: { emit: jest.fn(() => ({ defaultPrevented: false })) },
    navigateToTab: jest.fn(),
  });
  const renderBar = async (p: ReturnType<typeof props>) => render(<TabBar {...(p as unknown as Parameters<typeof TabBar>[0])} />);

  it("marks the active tab and navigates to the others", async () => {
    const p = props(0);
    await renderBar(p);
    expect(screen.getByTestId("tab-index").props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId("tab-index"));
    expect(p.navigateToTab).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("tab-log"));
    expect(p.navigateToTab).toHaveBeenCalledWith("log-1");
  });

  it("mirrors in Arabic", async () => {
    await renderBar(props());
    expect(style("tab-bar").direction).toBe("ltr");
    await act(() => useAppStore.getState().setLocale("ar"));
    expect(style("tab-bar").direction).toBe("rtl");
    expect(screen.getByText("تمرّن")).toBeTruthy();
  });
});
