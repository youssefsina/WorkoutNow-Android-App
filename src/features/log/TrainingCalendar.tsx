import { memo, useCallback, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { IconButton } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { dayId } from "@/core/dates";
import { trainingGrid, type GridDay } from "@/core/log";
import type { SessionHead } from "@/core/types";
import { useT } from "@/hooks/useT";
import { fmtDate } from "@/i18n";
import { isolate } from "@/i18n/bidi";
import { useTheme } from "@/theme/ThemeProvider";
import { alpha } from "@/theme/tokens";
import { sessionName } from "./format";

const CELL = 25;
const AXIS = 22;

/** Days that can be looked at: every day so far. Later ones only if a changed clock left a session there. */
const canPick = (d: GridDay) => !d.future || d.sessions.length > 0;

/** The last 13 weeks, a dot per day. Weeks run along the reading direction, oldest first. */
export function TrainingCalendar({ sessions, today }: { sessions: SessionHead[]; today: Date }) {
  const t = useT();
  const weeks = useMemo(() => trainingGrid(sessions, today), [sessions, today]);
  const days = useMemo(() => weeks.flat().filter(canPick), [weeks]);
  const [picked, setPicked] = useState<string | null>(null);
  const pick = useCallback((id: string) => setPicked(id), []);

  const chosen = days.findIndex((d) => d.id === picked);
  const index = chosen >= 0 ? chosen : days.findIndex((d) => d.isToday);
  const day = days[index];
  const step = (by: number) => days[index + by] && setPicked(days[index + by].id);
  const trained = days.filter((d) => d.kind).length;

  const date = fmtDate(day.date, { weekday: "long", day: "numeric", month: "long" });
  const lines = day.sessions.map((s) => `${isolate(sessionName(s))} · ${t("common.minutes", { count: s.durationMin })}`);
  const weekdays = t("common.weekdaysMin").split(",");

  return (
    <View className="gap-3" testID="calendar">
      <View>
        <Text variant="heading">{t("mobile.log.weeks")}</Text>
        <Text variant="small" testID="training-days">
          {t("mobile.log.trainingDays", { count: trained })}
        </Text>
      </View>

      <View
        className="w-full max-w-[520px] self-center"
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t("mobile.log.weeks")}
        accessibilityValue={{ text: [day.isToday ? `${t("common.today")}, ${date}` : date, ...(lines.length ? lines : [t("mobile.log.none")])].join(". ") }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === "increment" ? 1 : -1)}
        testID="calendar-grid"
      >
        <Months weeks={weeks} />
        <View className="flex-row">
          <View style={{ width: AXIS }}>
            {weekdays.map((label, i) => (
              <View key={i} className="justify-center" style={{ height: CELL }}>
                {i % 2 === 0 ? (
                  <Text variant="small" maxFontSizeMultiplier={1.1} numberOfLines={1} className="text-muted" style={{ fontSize: 10 }}>
                    {label}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
          {weeks.map((week) => (
            <View key={week[0].id} className="flex-1">
              {week.map((d) => (
                <DayCell key={d.id} id={d.id} kind={d.kind} future={d.future} isToday={d.isToday} enabled={canPick(d)} selected={d.id === day.id} onPick={pick} />
              ))}
            </View>
          ))}
        </View>
      </View>

      <View className="flex-row flex-wrap gap-x-4 gap-y-1.5">
        {(["strength", "cardio", "both", null] as const).map((kind) => (
          <View key={kind ?? "none"} className="flex-row items-center gap-1.5">
            <Dot kind={kind} size={kind ? 10 : 6} />
            <Text variant="small">{t(kind === "cardio" ? "nav.cardio" : `mobile.log.${kind ?? "none"}`)}</Text>
          </View>
        ))}
      </View>

      <View className="flex-row items-center gap-2 rounded-2xl bg-sunken p-2">
        <IconButton icon="chevronLeft" label={t("mobile.log.prevDay")} disabled={index <= 0} onPress={() => step(-1)} size={36} testID="day-prev" />
        <View className="min-h-[40px] flex-1 items-center justify-center" accessibilityLiveRegion="polite">
          <Text variant="label" className="text-center" testID="day-date">
            {day.isToday ? `${t("common.today")} · ${fmtDate(day.date, { day: "numeric", month: "long" })}` : date}
          </Text>
          {lines.length ? (
            lines.map((line, i) => (
              <View key={day.sessions[i].id} className="flex-row items-center gap-1.5">
                <Dot kind={day.sessions[i].kind} size={8} />
                <Text variant="small" className="shrink" testID={`day-session-${i}`}>
                  {line}
                </Text>
              </View>
            ))
          ) : (
            <Text variant="small" testID="day-empty">
              {t("mobile.log.none")}
            </Text>
          )}
        </View>
        <IconButton icon="chevronRight" label={t("mobile.log.nextDay")} disabled={index >= days.length - 1} onPress={() => step(1)} size={36} testID="day-next" />
      </View>
    </View>
  );
}

/** Month names over the week each month starts in. */
function Months({ weeks }: { weeks: GridDay[][] }) {
  const spans: { id: string; date: Date; weeks: number }[] = [];
  for (const week of weeks) {
    const { date } = week[6];
    const id = dayId(date).slice(0, 7);
    const last = spans.at(-1);
    if (last?.id === id) last.weeks++;
    else spans.push({ id, date, weeks: 1 });
  }
  return (
    <View className="flex-row pb-1" style={{ paddingStart: AXIS }}>
      {spans.map((m) => (
        <View key={m.id} style={{ flex: m.weeks }}>
          {/* A single week is too narrow for a name. */}
          {m.weeks > 1 ? (
            <Text variant="small" maxFontSizeMultiplier={1.1} numberOfLines={1} style={{ fontSize: 11, paddingStart: 5 }}>
              {fmtDate(m.date, { month: "short" })}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const DayCell = memo(function DayCell({
  id,
  kind,
  future,
  isToday,
  enabled,
  selected,
  onPick,
}: {
  id: string;
  kind: GridDay["kind"];
  future: boolean;
  isToday: boolean;
  enabled: boolean;
  selected: boolean;
  onPick: (id: string) => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      disabled={!enabled}
      onPress={() => onPick(id)}
      accessibilityState={{ selected }}
      testID={`day-${id}`}
      style={{ height: CELL, alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: alpha(theme.fg, selected ? 0.16 : 0) }}
    >
      {isToday ? <View style={{ position: "absolute", width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: theme.fg }} /> : null}
      <Dot kind={kind} size={kind ? 13 : future ? 4 : 6} />
    </Pressable>
  );
});

/** Lime for strength, orange for cardio, one half of each for both. */
function Dot({ kind, size }: { kind: GridDay["kind"]; size: number }) {
  const theme = useTheme();
  const box = { width: size, height: size, borderRadius: size / 2 };
  // The key redraws a dot that changes kind: on Android a view keeps its old corners otherwise.
  if (kind === "both") {
    return (
      <View key="both" style={[box, { flexDirection: "row", overflow: "hidden" }]} testID="dot-both">
        <View style={{ flex: 1, backgroundColor: theme.accentStrong }} />
        <View style={{ flex: 1, backgroundColor: theme.ember }} />
      </View>
    );
  }
  return <View key={kind ?? "none"} style={[box, { backgroundColor: kind === "strength" ? theme.accentStrong : kind === "cardio" ? theme.ember : alpha(theme.fg, 0.2) }]} testID={`dot-${kind ?? "none"}`} />;
}
