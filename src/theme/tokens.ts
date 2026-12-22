// Design tokens, matched to the WorkoutNow web app. Colours reach components two ways, both fed by
// ThemeProvider: as NativeWind classes (`bg-surface`, through CSS variables) and as raw values
// (`useTheme()`, for SVG, shadows and native props). Components never contain colour literals.
import type { FontRole, FontWeight } from "./fonts";
import palette from "./palette.json";

export type ColorScheme = "dark" | "light";
export type ColorToken = keyof typeof palette.dark;
export type Palette = Record<ColorToken, string>;

export const colors: Record<ColorScheme, Palette> = { dark: palette.dark, light: palette.light };

/** Until the user picks one, as on the web. */
export const DEFAULT_SCHEME: ColorScheme = "dark";
export const isColorScheme = (v: unknown): v is ColorScheme => v === "dark" || v === "light";

/** `#RRGGBB[AA]` → channels. */
function channels(hex: string) {
  const n = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return { rgb: n, a: hex.length > 7 ? parseInt(hex.slice(7, 9), 16) / 255 : 1 };
}

/** A palette colour at another opacity. */
export function alpha(hex: string, opacity: number): string {
  return `rgba(${channels(hex).rgb.join(", ")}, ${opacity})`;
}

const kebab = (token: string) => token.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/**
 * The CSS variables behind the NativeWind colour classes. Opaque colours are stored as channels so
 * that `bg-surface/80` works; `line` carries its own opacity (see tailwind.config.js).
 */
export function cssVariables(p: Palette): Record<`--${string}`, string> {
  return Object.fromEntries(
    Object.entries(p).map(([token, hex]) => {
      const { rgb, a } = channels(hex);
      return [`--${kebab(token)}`, a < 1 ? `rgba(${rgb.join(", ")}, ${a.toFixed(3)})` : rgb.join(" ")];
    })
  );
}

/** The web's shadows (tailwind.config.ts) as React Native box shadows. */
export const shadows = (p: Palette) => ({
  /** Floating bars, menus and sheets. */
  lift: `0px 20px 40px -20px ${p.shadow}`,
  /** Selected cards, the active step and the current exercise. */
  glow: `0px 0px 0px 1px ${p.glow}, 0px 8px 30px -8px ${p.glow}`,
  card: `0px 1px 2px 0px ${alpha(p.scrim, 0.2)}`,
});

/**
 * Ambient light behind the top of a screen: the web's `.screen-glow`, a 520 dp box whose gradients
 * are centred 10% and 20% above it. Android ignores gradients with a negative position, so the box
 * starts `above` the screen and the centres are measured from there.
 */
export const screenGlow = (scheme: ColorScheme) => {
  const p = colors[scheme];
  const strength = scheme === "light" ? 0.55 : 1;
  const height = 520;
  const above = height * 0.2;
  return {
    above,
    height: height + above,
    image:
      `radial-gradient(75% ${height * 0.85}px at 15% ${above - height * 0.1}px, ${alpha(p.glow, 0.62 * strength)}, ${alpha(p.glow, 0)} 65%), ` +
      `radial-gradient(45% ${height * 0.6}px at 60% 0px, ${alpha(p.glow2, 0.28 * strength)}, ${alpha(p.glow2, 0)} 70%)`,
  };
};

/** Light in a zone's colour behind the cardio countdown (the web runner's background). */
export const zoneGlow = (color: string, strength: number) => `radial-gradient(80% 60% at 50% 40%, ${alpha(color, strength)}, ${alpha(color, 0)} 70%)`;

/** Light from the top corner where a line starts, on the Train tab's "today" card. */
export const cornerGlow = (color: string, rtl: boolean) => `radial-gradient(60% 120% at ${rtl ? 100 : 0}% 0%, ${alpha(color, 0.16)}, ${alpha(color, 0)} 70%)`;

/** Heart-rate zone colours, Z1–Z5. */
export const zoneColors = (p: Palette) => [p.z1, p.z2, p.z3, p.z4, p.z5];

interface TypeStyle {
  family: FontRole;
  fontSize: number;
  lineHeight: number;
  fontWeight: FontWeight;
  letterSpacing?: number;
  uppercase?: boolean;
  /** Arabic letters are taller and connected: more line height, never tracking or capitals. */
  arabic: { lineHeight: number; fontSize?: number; fontWeight?: FontWeight };
}

/** Type scale (dp), from the web's mobile layout. */
export const type = {
  display: { family: "display", fontSize: 32, lineHeight: 36, fontWeight: "700", letterSpacing: -0.8, arabic: { lineHeight: 46 } },
  title: { family: "display", fontSize: 24, lineHeight: 30, fontWeight: "600", letterSpacing: -0.6, arabic: { lineHeight: 36 } },
  stat: { family: "display", fontSize: 20, lineHeight: 26, fontWeight: "600", letterSpacing: -0.3, arabic: { lineHeight: 32 } },
  heading: { family: "display", fontSize: 18, lineHeight: 24, fontWeight: "600", letterSpacing: -0.4, arabic: { lineHeight: 28 } },
  lead: { family: "text", fontSize: 16, lineHeight: 24, fontWeight: "400", arabic: { lineHeight: 27 } },
  body: { family: "text", fontSize: 15, lineHeight: 23, fontWeight: "400", arabic: { lineHeight: 26 } },
  label: { family: "text", fontSize: 14, lineHeight: 20, fontWeight: "500", arabic: { lineHeight: 23 } },
  small: { family: "text", fontSize: 12, lineHeight: 16, fontWeight: "400", arabic: { lineHeight: 20 } },
  eyebrow: { family: "text", fontSize: 11, lineHeight: 16, fontWeight: "500", letterSpacing: 1.5, uppercase: true, arabic: { lineHeight: 20, fontSize: 12, fontWeight: "600" } },
} as const satisfies Record<string, TypeStyle>;

export type TextVariant = keyof typeof type;

/** Milliseconds. `screen` is about as long as Android takes to slide a screen in. The spring is the web's, whose mass is 1; Reanimated would assume 4 and swing. */
export const motion = { fast: 150, base: 220, slow: 360, screen: 500, spring: { mass: 1, stiffness: 500, damping: 38 } } as const;
