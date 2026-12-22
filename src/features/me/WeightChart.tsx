import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Defs, Line, LinearGradient, Path, Stop } from "react-native-svg";
import { Text } from "@/components/ui/Text";
import type { WeightEntry } from "@/core/types";
import { weightChart } from "@/core/weight";
import { useNum } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { shortDate } from "@/features/log/format";
import { useTheme } from "@/theme/ThemeProvider";
import { useMass } from "./format";

const HEIGHT = 150;
/** Room for the scale, right of the plot. */
const SCALE = 34;

/**
 * Dots are weigh-ins, the line is their 7-day average, dashes mark the target. Time runs left to
 * right in every language. Tapping shows the nearest weigh-in.
 */
export function WeightChart({ entries, average, target }: { entries: WeightEntry[]; average: WeightEntry[]; target?: number }) {
  const t = useT();
  const num = useNum();
  const theme = useTheme();
  const { unit, mass } = useMass();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const plot = Math.max(0, width - SCALE);
  const chart = useMemo(() => (plot ? weightChart(entries, average, { width: plot, height: HEIGHT, unit, target }) : null), [entries, average, plot, unit, target]);
  const point = chart?.points.find((p) => p.date === picked);
  const last = entries[entries.length - 1];

  return (
    <View className="gap-2">
      <Pressable
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onPress={(e) => {
          const x = e.nativeEvent.locationX;
          const near = chart?.points.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
          setPicked(near && near.date !== picked ? near.date : null);
        }}
        accessibilityRole="image"
        accessibilityLabel={`${t("me.weight_.title")}: ${mass(entries[0].kg)} ${shortDate(entries[0].date)} – ${mass(last.kg)} ${shortDate(last.date)}`}
        testID="weight-chart"
        style={{ height: HEIGHT, direction: "ltr" }}
      >
        {chart ? (
          <>
            <Svg width={plot} height={HEIGHT} pointerEvents="none">
              <Defs>
                <LinearGradient id="weight-area" x1="0" x2="0" y1="0" y2="1">
                  <Stop offset="0" stopColor={theme.glow} stopOpacity={0.35} />
                  <Stop offset="1" stopColor={theme.glow} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              {chart.ticks.map((k) => (
                <Line key={k.value} x1={0} x2={plot} y1={k.y} y2={k.y} stroke={theme.fg} strokeOpacity={0.07} strokeWidth={1} />
              ))}
              {chart.targetY !== null ? <Line x1={0} x2={plot} y1={chart.targetY} y2={chart.targetY} stroke={theme.accentStrong} strokeOpacity={0.8} strokeWidth={1.5} strokeDasharray="4 4" /> : null}
              <Path d={chart.area} fill="url(#weight-area)" />
              <Path d={chart.line} fill="none" stroke={theme.glowStrong} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
              {/* Every dot is a zero-length stroke of one path, so years of entries stay cheap. */}
              <Path d={chart.points.map((p) => `M${p.x},${p.y}h0.01`).join("")} stroke={theme.fg} strokeOpacity={0.55} strokeWidth={entries.length > 120 ? 2.5 : 4.5} strokeLinecap="round" />
              {point ? (
                <>
                  <Line x1={point.x} x2={point.x} y1={0} y2={HEIGHT} stroke={theme.fg} strokeOpacity={0.35} strokeWidth={1} />
                  <Path d={`M${point.x},${point.y}h0.01`} stroke={theme.surface} strokeWidth={13} strokeLinecap="round" />
                  <Path d={`M${point.x},${point.y}h0.01`} stroke={theme.fg} strokeWidth={9} strokeLinecap="round" />
                </>
              ) : null}
            </Svg>
            {chart.ticks.map((k) => (
              <Text key={k.value} variant="small" tabular className="absolute text-faint" maxFontSizeMultiplier={1.1} style={{ fontSize: 10, lineHeight: 12, left: plot + 6, top: k.y - 6, writingDirection: "ltr" }}>
                {num(k.value)}
              </Text>
            ))}
          </>
        ) : null}
      </Pressable>
      <View className="flex-row justify-between" style={{ direction: "ltr", paddingRight: SCALE }}>
        <Text variant="small" tabular className="text-faint" style={{ fontSize: 11 }}>
          {shortDate(entries[0].date)}
        </Text>
        <Text variant="small" tabular className="text-faint" style={{ fontSize: 11 }}>
          {shortDate(last.date)}
        </Text>
      </View>
      <Text variant="small" className={point ? "text-fg" : "text-muted"} testID="weight-chart-legend">
        {point ? `${shortDate(point.date)} · ${mass(point.kg)}` : t("me.weight_.legend")}
      </Text>
    </View>
  );
}
