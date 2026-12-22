import { View } from "react-native";
import { useColorScheme } from "@/theme/ThemeProvider";
import { screenGlow } from "@/theme/tokens";

/**
 * Blue ambient light at the top of a screen: two static gradients, no blur or animation.
 * `offset` is how far below the top of the screen the parent starts, so that the header and the
 * scrolling content show one continuous glow.
 */
export function Glow({ offset = 0 }: { offset?: number }) {
  const scheme = useColorScheme();
  const { above, height, image } = screenGlow(scheme);
  return (
    <View
      // A new view for the other theme: Android now and then kept the old gradient.
      key={scheme}
      pointerEvents="none"
      style={{ position: "absolute", left: 0, right: 0, top: -offset - above, height, experimental_backgroundImage: image }}
    />
  );
}
