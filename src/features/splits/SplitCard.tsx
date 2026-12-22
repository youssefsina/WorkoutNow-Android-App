import { Pressable, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { muscleLabel } from "@/core/muscles";
import { splitDay } from "@/core/plan";
import type { Split } from "@/core/splits";
import { GOALS } from "@/core/training";
import { useIsRTL, useNum } from "@/hooks/useLocale";
import { useTight } from "@/hooks/useTight";
import { useT } from "@/hooks/useT";
import { fmtList } from "@/i18n";
import { useTheme } from "@/theme/ThemeProvider";
import { alpha } from "@/theme/tokens";
import { follow, stopFollowing, trainDay } from "./actions";

/** One split: its week, who it is for, and every training day. The days in the week carry the numbers of the list. */
export function SplitCard({ split, following, recommended }: { split: Split; following: boolean; recommended: boolean }) {
  const t = useT();
  const theme = useTheme();
  const tight = useTight();
  return (
    <Card className="gap-4" style={following ? { borderColor: theme.accentStrong, boxShadow: `0px 0px 0px 1px ${theme.accentStrong}` } : undefined} testID={`split-${split.id}`}>
      <View className={tight ? "items-start gap-3" : "flex-row items-start gap-4"}>
        <View className="h-14 min-w-[56px] items-center justify-center rounded-2xl bg-raised px-3">
          <Text variant="heading" weight="700" maxFontSizeMultiplier={1.1}>
            {split.short}
          </Text>
        </View>
        <View className={tight ? "gap-1" : "flex-1 gap-1"}>
          <Text variant="stat">{split.name}</Text>
          {following ? (
            <View className="self-start rounded-full bg-accent px-2 py-0.5" testID={`current-${split.id}`}>
              <Text variant="small" weight="600" className="text-on-accent">
                {t("splits.yourPlan")}
              </Text>
            </View>
          ) : recommended ? (
            <View className="flex-row items-center gap-1 self-start rounded-full px-2 py-0.5" style={{ backgroundColor: alpha(theme.glow, 0.17) }} testID={`recommended-${split.id}`}>
              <Icon name="sparkles" size={11} color="glowStrong" />
              <Text variant="small" weight="600" className="text-glow-strong">
                {t("splits.recommended")}
              </Text>
            </View>
          ) : null}
          <Text variant="label" weight="400" className="text-muted">
            {`${t("splits.days", { count: split.daysPerWeek })} · ${split.frequency} · ${split.level}`}
          </Text>
        </View>
      </View>

      <WeekStrip split={split} />

      <View className={tight ? "gap-3" : "flex-row items-center gap-3"}>
        <Text variant="label" weight="400" className={`text-muted ${tight ? "" : "flex-1"}`}>
          {split.best}
        </Text>
        <Button
          label={t(following ? "splits.following" : "splits.follow")}
          variant={following ? "ghost" : "primary"}
          icon={following ? "check" : undefined}
          size="sm"
          accessibilityState={{ selected: following }}
          onPress={() => (following ? stopFollowing(split) : follow(split))}
          testID={`follow-${split.id}`}
        />
      </View>

      <View className="border-t border-line">
        {split.days.map((_, i) => (
          <DayRow key={i} split={split} index={i} />
        ))}
      </View>
    </Card>
  );
}

function WeekStrip({ split }: { split: Split }) {
  const t = useT();
  const num = useNum();
  const short = t("common.weekdaysMin").split(",");
  const long = t("common.weekdaysLong").split(",");
  return (
    <View className="flex-row gap-1" testID={`strip-${split.id}`}>
      {split.week.map((index, weekday) => {
        const day = splitDay(split, weekday);
        return (
          <Pressable
            key={weekday}
            disabled={!day}
            onPress={() => day && trainDay(day)}
            accessibilityRole={day ? "button" : "text"}
            accessibilityLabel={`${long[weekday]}: ${day ? day.name : t("splits.rest")}`}
            testID={`strip-${split.id}-${weekday}`}
            className={`h-14 flex-1 items-center justify-center gap-0.5 rounded-xl border ${day ? "border-transparent bg-raised active:opacity-70" : "border-dashed border-line"}`}
          >
            <Text variant="small" maxFontSizeMultiplier={1.1} numberOfLines={1} className={day ? "text-muted" : "text-faint"} style={{ fontSize: 11 }}>
              {short[weekday]}
            </Text>
            {day ? (
              <Text variant="label" weight="600" tabular maxFontSizeMultiplier={1.1}>
                {num(index! + 1)}
              </Text>
            ) : (
              <View className="h-5 justify-center">
                <Icon name="moon" size={12} color="faint" />
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

function DayRow({ split, index }: { split: Split; index: number }) {
  const t = useT();
  const num = useNum();
  const rtl = useIsRTL();
  const day = split.days[index];
  return (
    <Pressable
      onPress={() => trainDay(day)}
      accessibilityRole="button"
      accessibilityHint={t("splits.train", { name: day.name })}
      testID={`day-${split.id}-${index}`}
      className={`min-h-[56px] flex-row items-center gap-3 py-3 active:opacity-70 ${index ? "border-t border-line" : ""}`}
    >
      <View className="h-7 w-7 items-center justify-center rounded-lg bg-raised">
        <Text variant="small" weight="600" tabular maxFontSizeMultiplier={1.1} className="text-fg">
          {num(index + 1)}
        </Text>
      </View>
      <View className="flex-1 gap-0.5">
        <Text variant="label">{day.name}</Text>
        <Text variant="small">{`${fmtList(day.muscles.map(muscleLabel))} · ${GOALS.find((g) => g.key === day.goal)!.label} · ${t("common.exercises", { count: day.exercises })}`}</Text>
      </View>
      <Icon name="arrowUpRight" size={16} color="muted" flip={rtl} />
    </Pressable>
  );
}
