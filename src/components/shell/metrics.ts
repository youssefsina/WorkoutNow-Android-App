import { useSafeAreaInsets } from "react-native-safe-area-context";

/** The floating tab bar's height, without the space below it. */
export const TAB_BAR_HEIGHT = 68;

/** Distance from the bottom of the window to the tab bar: clear of the gesture handle or the 3-button bar. */
export function useTabBarOffset(): number {
  return Math.max(12, useSafeAreaInsets().bottom + 4);
}

/** Room a screen must leave at the bottom for the tab bar. */
export function useTabBarSpace(): number {
  return useTabBarOffset() + TAB_BAR_HEIGHT;
}
