import { useMemo } from "react";
import { Pressable, View } from "react-native";
import { Icon, type IconName } from "@/components/icons/Icon";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { parseDayId } from "@/core/dates";
import { muscleLabel } from "@/core/muscles";
import { planWeek, planWeekNumber, trainedDays, weekProgress, type PlanDay, type PlanDayStatus } from "@/core/plan";
import type { Split } from "@/core/splits";
import { useIsRTL, useNum } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { useToday } from "@/hooks/useToday";
import { fmtDate, fmtList } from "@/i18n";
import { useLogStore } from "@/stores/log";
import { stopFollowing, trainDay } from "./actions";

/** The followed split on this week's dates, with what was done. */
export function PlanWeek({ split, since }: { split: Split; since?: string }) {
  const t = useT();
  const num = useNum();
  const today = useToday();
  const sessions = useLogStore((s) => s.sessions);
  const week = useMemo(() => planWeek(split, since, today, trainedDays(sessions)), [split, since, today, sessions]);
  const { done, total } = weekProgress(week);
  const number = planWeekNumber(since, today);
  const start = parseDayId(since);

  return (
    <Card className="gap-3" testID="plan-week">
      <View className="gap-1">
        <Text variant="eyebrow">{t("me.weeklyPlan")}</Text>
        <Text variant="title" testID="plan-name">
          {split.name}
        </Text>
        {number && start ? (
          <Text variant="small" testID="plan-since">
            {t("mobile.splits.week", { n: num(number), date: fmtDate(start, { day: "numeric", month: "short" }) })}
          </Text>
        ) : null}
        {total ? (
          <View className="flex-row flex-wrap items-center gap-2 pt-1.5">
            <View className="flex-row gap-1">
              {Array.from({ length: total }, (_, i) => (
                <View key={i} className={`h-2 w-5 rounded-full ${i < done ? "bg-accent-strong" : "bg-fg/10"}`} />
              ))}
            </View>
            <Text variant="small" testID="plan-progress">
              {t("mobile.splits.progress", { done, total })}
            </Text>
          </View>
        ) : null}
      </View>
      <View className="-mx-2">
        {/* The key remounts a row that changes state: on Android a view that gains its background later loses its rounded corners. */}
        {week.map((d) => (
          <DayRow key={`${split.id}-${d.id}-${d.status}-${d.isToday}`} d={d} />
        ))}
      </View>
      <Text variant="small" className="text-faint">
        {t("mobile.splits.hint")}
      </Text>
      <Button label={t("me.stopPlan")} variant="quiet" size="sm" onPress={() => stopFollowing(split)} testID="stop-plan" />
    </Card>
  );
}

const BADGE: Record<PlanDayStatus, { icon: IconName; box: string; color: "onAccent" | "muted" | "faint" } | null> = {
  done: { icon: "check", box: "bg-z2", color: "onAccent" },
  today: { icon: "arrowUpRight", box: "bg-accent", color: "onAccent" },
  upcoming: { icon: "arrowUpRight", box: "bg-raised", color: "muted" },
  missed: { icon: "arrowUpRight", box: "bg-raised", color: "muted" },
  before: null,
  rest: { icon: "moon", box: "", color: "faint" },
};

function DayRow({ d }: { d: PlanDay }) {
  const t = useT();
  const rtl = useIsRTL();
  const num = useNum();
  const { day, status, isToday } = d;
  const badge = BADGE[status];
  const quiet = !day || status === "before";
  const state = [
    isToday ? t("common.today") : null,
    status === "done" ? t("mobile.splits.done") : status === "missed" ? t("mobile.splits.missed") : status === "before" ? t("mobile.splits.before") : null,
  ].filter((s) => s !== null);

  return (
    <Pressable
      disabled={!day}
      onPress={() => day && trainDay(day)}
      accessibilityRole={day ? "button" : "text"}
      accessibilityLabel={[`${t("common.weekdaysLong").split(",")[d.weekday]} ${num(d.date.getDate())}`, ...state, day ? day.name : t("splits.rest"), day ? fmtList(day.muscles.map(muscleLabel)) : null]
        .filter(Boolean)
        .join(", ")}
      testID={`plan-day-${d.weekday}`}
      className={`min-h-[56px] flex-row items-center gap-3 rounded-2xl px-2 py-2 ${isToday ? "bg-raised" : ""} ${day ? "active:bg-raised" : ""}`}
    >
      <View className="w-12 items-center">
        <Text variant="small" maxFontSizeMultiplier={1.1} numberOfLines={1} style={{ fontSize: 11 }}>
          {t("common.weekdaysShort").split(",")[d.weekday]}
        </Text>
        <Text variant="stat" tabular maxFontSizeMultiplier={1.1} className={isToday ? "text-accent-strong" : quiet ? "text-faint" : "text-fg"}>
          {num(d.date.getDate())}
        </Text>
      </View>
      <View className="flex-1">
        <Text variant="body" weight="500" className={quiet ? "text-faint" : "text-fg"}>
          {day ? day.name : t("splits.rest")}
        </Text>
        {state.length ? (
          <Text variant="small" weight="600" className={status === "done" ? "text-z2-strong" : isToday ? "text-accent-strong" : "text-muted"} testID={`plan-day-${d.weekday}-status`}>
            {state.join(" · ")}
          </Text>
        ) : null}
        {day && status !== "before" ? <Text variant="small">{fmtList(day.muscles.map(muscleLabel))}</Text> : null}
      </View>
      {badge ? (
        <View className={`h-8 w-8 items-center justify-center rounded-full ${badge.box}`}>
          <Icon name={badge.icon} size={15} color={badge.color} flip={rtl && badge.icon === "arrowUpRight"} />
        </View>
      ) : null}
    </Pressable>
  );
}
