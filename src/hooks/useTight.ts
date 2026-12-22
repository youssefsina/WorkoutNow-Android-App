import { useWindowDimensions } from "react-native";
import { MAX_FONT_SCALE } from "@/components/ui/Text";

/** True when side-by-side columns would break words: a small phone, large text, or both. */
export function useTight(): boolean {
  const { width, fontScale } = useWindowDimensions();
  return width / Math.min(fontScale, MAX_FONT_SCALE) < 340;
}
