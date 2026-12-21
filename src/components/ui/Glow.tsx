import { View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { screenGlow } from "@/theme/tokens";

/**
 * Blue ambient light at the top of a screen: two static gradients, no blur or animation.
 * `offset` is how far below the top of the screen the parent starts, so that the header and the
 * scrolling content show one continuous glow.
 */
export function Glow({ offset = 0 }: { offset?: number }) {
  const { above, height, image } = screenGlow(useTheme());
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", left: 0, right: 0, top: -offset - above, height, experimental_backgroundImage: image }}
    />
  );
}
