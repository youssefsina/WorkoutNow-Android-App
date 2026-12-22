import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "@/theme/ThemeProvider";
import { alpha, type ColorToken } from "@/theme/tokens";

/** Circular progress (0–1), starting at 12 o'clock, with optional centred content. */
export function Ring({ value, size = 56, stroke = 4, color = "accentStrong", children }: { value: number; size?: number; stroke?: number; color?: ColorToken; children?: ReactNode }) {
  const theme = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Svg width={size} height={size} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={alpha(theme.fg, 0.12)} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={theme[color]} strokeWidth={stroke} fill="none" strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - v)} strokeLinecap="round" />
      </Svg>
      {children}
    </View>
  );
}
