import { vars } from "nativewind";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { View } from "react-native";
import { colors, cssVariables, DEFAULT_SCHEME, type ColorScheme, type Palette } from "./tokens";

const ThemeContext = createContext<{ scheme: ColorScheme; colors: Palette }>({ scheme: DEFAULT_SCHEME, colors: colors[DEFAULT_SCHEME] });

/**
 * Supplies the palette to every class (`bg-surface`) and every raw value (`useTheme()`).
 * Components only name tokens, so changing `scheme` restyles the whole app at once.
 */
export function ThemeProvider({ scheme = DEFAULT_SCHEME, children }: { scheme?: ColorScheme; children: ReactNode }) {
  const value = useMemo(() => ({ scheme, colors: colors[scheme] }), [scheme]);
  const variables = useMemo(() => vars(cssVariables(colors[scheme])), [scheme]);
  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1, backgroundColor: value.colors.bg }, variables]}>{children}</View>
    </ThemeContext.Provider>
  );
}

/** The current palette, for props that need a colour value rather than a class. */
export function useTheme(): Palette {
  return useContext(ThemeContext).colors;
}

export function useColorScheme(): ColorScheme {
  return useContext(ThemeContext).scheme;
}
