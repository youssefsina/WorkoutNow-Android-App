// What Android draws itself: the menu on selected text and the like, and the space behind the app
// while it resizes. The status and navigation bar icons are set in src/app/_layout.tsx.
import * as SystemUI from "expo-system-ui";
import { Appearance } from "react-native";
import { colors, type ColorScheme } from "./tokens";

export function applySystemTheme(scheme: ColorScheme) {
  Appearance.setColorScheme(scheme);
  SystemUI.setBackgroundColorAsync(colors[scheme].bg).catch(() => {});
}
