import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { loadAsync } from "expo-font";
import { Linking, StyleSheet } from "react-native";
import { AppHeader, SOURCE_URL } from "@/components/shell/AppHeader";
import { TabBar, TABS } from "@/components/shell/TabBar";
import { useToast } from "@/components/Toast";
import { Text } from "@/components/ui/Text";
import { repos, resetDatabaseForTests } from "@/db";
import { setActiveLocale } from "@/i18n";
import { THEME_KEY, useAppStore } from "@/stores/app";
import { tinyDataset } from "@/test/helpers";
import { openNodeDb } from "@/test/nodeDb";
import { FONT_FILES, fontFace, loadFonts } from "@/theme/fonts";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";
import { colors, cssVariables, motion, type, type ColorScheme, type ColorToken } from "@/theme/tokens";

jest.mock("expo-font", () => ({ loadAsync: jest.fn(async () => {}) }));
jest.mock("expo-router", () => ({ router: { navigate: jest.fn() } }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 24, bottom: 48, left: 0, right: 0 }) }));

const root = join(__dirname, "../..");
const Swatch = () => <Text testID="swatch">{useTheme().bg}</Text>;
const style = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style);

beforeEach(async () => {
  resetDatabaseForTests();
  setActiveLocale("en");
  useToast.setState({ message: null });
  useAppStore.setState({ status: "idle", error: null, locale: "en", scheme: "dark", exerciseCount: 0 });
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

describe("contrast", () => {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const luminance = (c: number[]) => {
    const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: number[], b: number[]) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const tint = (over: number[], under: number[], opacity: number) => over.map((v, i) => v * opacity + under[i] * (1 - opacity));

  describe.each<ColorScheme>(["dark", "light"])("%s theme", (scheme) => {
    const p = colors[scheme];
    const on = (text: ColorToken, box: ColorToken) => ratio(rgb(p[text]), rgb(p[box]));

    it("keeps text readable on every background", () => {
      const strong: ColorToken[] = ["fg", "muted", "accentStrong", "emberStrong", "glowStrong", "z1Strong", "z2Strong", "z3Strong", "z4Strong", "z5Strong"];
      for (const text of strong) for (const box of ["bg", "surface", "raised", "sunken"] as const) expect({ text, box, ok: on(text, box) >= 4.5 }).toEqual({ text, box, ok: true });
      // Secondary text, kept a step quieter than `muted`.
      for (const box of ["bg", "surface"] as const) expect(on("faint", box)).toBeGreaterThanOrEqual(4.5);
      for (const [text, box] of [["onAccent", "accent"], ["onAccent", "z2"], ["onInk", "ink"]] as const) expect(on(text, box)).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps coloured labels readable on a tint of their own colour", () => {
      for (const c of ["ember", "z1", "z2", "z3", "z4", "z5"] as const) {
        const box = tint(rgb(p[c]), rgb(p.surface), 0.17);
        expect({ c, ok: ratio(rgb(p[`${c}Strong`]), box) >= 4.5 }).toEqual({ c, ok: true });
      }
    });

    it("draws thin marks in a colour that stands out", () => {
      for (const mark of ["accentStrong", "ember", "glowStrong"] as const) expect(on(mark, "surface")).toBeGreaterThanOrEqual(3);
    });
  });

  it("names a readable colour wherever text or a small icon is coloured", () => {
    const files = ["components", "features", "app"].flatMap((d) => (readdirSync(join(root, "src", d), { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx")).map((f) => join(root, "src", d, f)));
    // `text-accent` and friends are fills: only their -strong form is made for text.
    const unreadable = /\btext-(accent|ember|glow2?|z\d)(?![\w-])/;
    expect(files.filter((f) => unreadable.test(readFileSync(f, "utf8")))).toEqual([]);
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

  it("switches the whole app between dark and light at once", async () => {
    const App = () => (
      <ThemeProvider scheme={useAppStore((s) => s.scheme)}>
        <AppHeader />
        <Swatch />
      </ThemeProvider>
    );
    await render(<App />);
    expect(screen.getByTestId("swatch").props.children).toBe(colors.dark.bg);
    await fireEvent.press(screen.getByLabelText("Switch to the light theme"));
    expect(screen.getByTestId("swatch").props.children).toBe(colors.light.bg);
    expect(await repos().settings.get(THEME_KEY, null)).toBe("light");
    await fireEvent.press(screen.getByLabelText("Switch to the dark theme"));
    expect(screen.getByTestId("swatch").props.children).toBe(colors.dark.bg);
    await waitFor(async () => expect(await repos().settings.get(THEME_KEY, null)).toBe("dark"));
  });

  it("says so when the choice can't be saved", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.spyOn(repos().settings, "set").mockRejectedValueOnce(new Error("disk full"));
    await render(<AppHeader />);
    await fireEvent.press(screen.getByTestId("header-theme"));
    await waitFor(() => expect(useToast.getState().message).toBe("Couldn't save that. Try again."));
    expect(useAppStore.getState().scheme).toBe("light");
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

  it("slides the highlight to the tab, not past it", () => {
    // Reanimated assumes a mass of 4 when none is given; the web's spring has a mass of 1.
    const { mass, stiffness, damping } = motion.spring;
    const ratio = damping / (2 * Math.sqrt(stiffness * mass));
    const overshoot = ratio >= 1 ? 0 : Math.exp((-Math.PI * ratio) / Math.sqrt(1 - ratio ** 2));
    expect(overshoot).toBeLessThan(0.02);
  });

  it("mirrors in Arabic", async () => {
    await renderBar(props());
    expect(style("tab-bar").direction).toBe("ltr");
    await act(() => useAppStore.getState().setLocale("ar"));
    expect(style("tab-bar").direction).toBe("rtl");
    expect(screen.getByText("تمرّن")).toBeTruthy();
  });
});
