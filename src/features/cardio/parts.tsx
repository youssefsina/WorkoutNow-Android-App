import { Children, type ReactNode } from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/Text";
import type { Phase, ZoneIndex } from "@/core/cardio";
import type { Setting } from "@/core/machines";
import { useTight } from "@/hooks/useTight";
import { useT } from "@/hooks/useT";
import { ltr } from "@/i18n/bidi";
import { useTheme } from "@/theme/ThemeProvider";
import { alpha, type ColorToken } from "@/theme/tokens";

export const zoneToken = (z: ZoneIndex) => `z${z}` as ColorToken;

/** The zone colour in its readable form, for text and small icons. */
export const zoneText = (z: ZoneIndex) => `z${z}Strong` as ColorToken;

/** "114–133", left to right in every language. */
export const rangeText = ([lo, hi]: readonly [number, number]) => ltr(`${lo}–${hi}`);

/** Equal columns, or a stack when the screen is too tight for them. */
export function Columns({ children, gap = 8 }: { children: ReactNode; gap?: number }) {
  const tight = useTight();
  return (
    <View className={tight ? "" : "flex-row"} style={{ gap }}>
      {Children.toArray(children).map((child, i) => (
        <View key={i} className={tight ? "" : "flex-1"}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** The session drawn as bars: width is time, height and colour are the zone. `at` (0–1) puts a playhead in the current bar. */
export function ZoneTimeline({ phases, height, index, at }: { phases: Phase[]; height: number; index?: number; at?: number }) {
  const theme = useTheme();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View className="flex-row items-end gap-[2px]" style={{ height }}>
        {phases.map((p, i) => (
          <View
            key={i}
            className="rounded-[3px]"
            style={{
              flexGrow: p.seconds,
              minWidth: 2,
              height: `${28 + p.zone * 14}%`,
              backgroundColor: theme[zoneToken(p.zone)],
              opacity: index === undefined || i === index ? 1 : i < index ? 0.35 : 0.6,
            }}
          >
            {at !== undefined && i === index ? (
              <View className="absolute w-[2px] rounded-full bg-fg" style={{ bottom: -8, height: height + 8, start: `${Math.min(1, at) * 100}%` }} testID="playhead" />
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Label in a zone's colour on a tint of it. */
export function ZonePill({ zone, label }: { zone: ZoneIndex; label: string }) {
  const theme = useTheme();
  return (
    <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: alpha(theme[zoneToken(zone)], 0.17) }}>
      <Text variant="small" weight="600" style={{ color: theme[zoneText(zone)] }}>
        {label}
      </Text>
    </View>
  );
}

/** Machine settings as small chips ("Speed 5.4 km/h"). */
export function SettingChips({ setting }: { setting: Setting }) {
  return (
    <View className="flex-row flex-wrap gap-1.5">
      {setting.values.map((v) => (
        <View key={v.label} className="rounded-full bg-sunken px-2.5 py-1">
          <Text variant="small" className="text-faint">
            {`${v.label} `}
            <Text variant="small" weight="600" className="text-fg">
              {ltr(v.value)}
            </Text>
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Large number over its label. */
export function BigValue({ label, value, color = "fg" }: { label: string; value: string; color?: ColorToken }) {
  const theme = useTheme();
  return (
    <View>
      <Text variant="small">{label}</Text>
      <Text variant="title" weight="700" tabular style={{ color: theme[color] }}>
        {value}
      </Text>
    </View>
  );
}

export function useBlockTime() {
  const t = useT();
  return (seconds: number) => (seconds < 60 ? `${seconds} ${t("common.secShort")}` : `${Math.round((seconds / 60) * 10) / 10} ${t("common.minShort")}`);
}
