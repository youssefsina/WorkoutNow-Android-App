// Design tokens shared by NativeWind classes (via tailwind.config.js) and native APIs
// that take raw values (tab bar, status bar, splash, charts).
import palette from "./palette.json";

export type ColorScheme = "dark" | "light";
export type ColorToken = Exclude<keyof typeof palette.dark, "$comment">;
export type Palette = Record<ColorToken, string>;

export const colors: Record<ColorScheme, Palette> = { dark: palette.dark, light: palette.light };

/** Phase 1 ships the dark graphite + volt identity; light tokens are ready for a later theme switch. */
export const scheme: ColorScheme = "dark";
export const theme = colors[scheme];

/** Heart-rate zone colours, Z1–Z5. */
export const zoneColors = (s: ColorScheme = scheme) => [colors[s].z1, colors[s].z2, colors[s].z3, colors[s].z4, colors[s].z5];

/** 4-pt spacing scale (dp). */
export const space = { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48 } as const;

export const radii = { sm: 8, md: 12, lg: 16, xl: 20, "2xl": 24, "3xl": 28, "4xl": 32, full: 999 } as const;

/** Type scale (size / line height in dp). Display text is tight and heavy like the web's Inter Tight. */
export const type = {
  display: { fontSize: 34, lineHeight: 38, fontWeight: "800", letterSpacing: -0.8 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: "700", letterSpacing: -0.4 },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: "700", letterSpacing: -0.2 },
  body: { fontSize: 15, lineHeight: 22, fontWeight: "400", letterSpacing: 0 },
  label: { fontSize: 13, lineHeight: 18, fontWeight: "600", letterSpacing: 0 },
  eyebrow: { fontSize: 11, lineHeight: 14, fontWeight: "700", letterSpacing: 1.2 },
} as const;

export const motion = { fast: 150, base: 220, slow: 360 } as const;
