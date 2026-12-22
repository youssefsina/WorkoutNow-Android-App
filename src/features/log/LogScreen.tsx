import type { Href } from "expo-router";
import { useMemo } from "react";
import { Pressable, View } from "react-native";
import { Icon, type IconName } from "@/components/icons/Icon";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Ring } from "@/components/ui/Ring";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { WHO_TARGET } from "@/core/cardio";
import { logStats, weekStreak, WEEK_RING } from "@/core/log";
import type { SessionHead } from "@/core/types";
import { wholeWeight } from "@/core/workoutSession";
import { Columns } from "@/features/cardio/parts";
import { useIsRTL, useNum } from "@/hooks/useLocale";
import { useNow } from "@/hooks/useNow";
import { useT } from "@/hooks/useT";
import { openScreen } from "@/lib/nav";
import { useLogStore } from "@/stores/log";
import { useSessionStore } from "@/stores/session";
import { EmptyHistory } from "./Empty";
import { Records } from "./Records";
import { SessionCard } from "./SessionCard";
import { TrainingCalendar } from "./TrainingCalendar";
import { useOverview, type Overview } from "./useOverview";

/** Sessions shown before "See all history". */
const RECENT = 5;

export function LogScreen() {
  const t = useT();
  const { today, overview, error, retry } = useOverview();
  return (
    <Screen tab testID="screen-log">
      <View className="gap-2 pt-2">
        <Text variant="eyebrow">{t("nav.log")}</Text>
        <Text variant="display">{t("log.title")}</Text>
      </View>
      {error ? (
        <Card className="items-center gap-4" testID="log-error">
          <Text variant="lead" className="text-center">
            {t("mobile.error.load")}
          </Text>
          <Button label={t("common.tryAgain")} onPress={retry} testID="log-retry" />
        </Card>
      ) : null}
      {overview ? (
        <>
          <Card className="gap-5">
            <TrainingCalendar sessions={overview.recent} today={today} />
            <Week overview={overview} today={today} />
          </Card>
          <Totals sessions={overview.recent} />
          <QuickLinks />
          <Recent today={today} />
          <Records records={overview.records} />
        </>
      ) : null}
    </Screen>
  );
}

function Week({ overview, today }: { overview: Overview; today: Date }) {
  const t = useT();
  const num = useNum();
  const { sessions } = useMemo(() => logStats(overview.recent, today.getTime()), [overview, today]);
  const streak = useMemo(() => weekStreak(overview.completedAt, today), [overview, today]);
  return (
    <View className="flex-row items-center gap-4 border-t border-line pt-5">
      <Ring value={sessions / WEEK_RING} size={60} stroke={4} color="fg">
        <Text variant="stat" tabular maxFontSizeMultiplier={1.1} testID="week-sessions">
          {num(sessions)}
        </Text>
      </Ring>
      <View className="flex-1">
        <Text variant="heading">{t("log.sessionsWeek")}</Text>
        <Text variant="label" weight="400" className="text-muted" testID="streak">
          {streak ? t("log.streak", { count: streak }) : t("log.startStreak")}
        </Text>
      </View>
    </View>
  );
}

function Totals({ sessions }: { sessions: SessionHead[] }) {
  const t = useT();
  const num = useNum();
  const unit = useSessionStore((s) => s.unit);
  // The last 7 days end now, not at midnight.
  const now = useNow(60_000);
  const { volumeKg, cardioMin, moderate } = useMemo(() => logStats(sessions, now), [sessions, now]);
  return (
    <Columns gap={12}>
      <Total label={t("log.volumeLifted")} detail={t("log.last7")} value={num(wholeWeight(volumeKg, unit))} unit={unit} testID="volume" />
      <Total label={t("nav.cardio")} detail={t("log.cardioSub", { done: moderate, target: WHO_TARGET.min })} value={num(cardioMin)} unit={t("common.minShort")} cardio testID="cardio-week" />
    </Columns>
  );
}

// Cards side by side match the taller one with `grow`. `flex-1` would start from no height at all,
// and Android then collapses the card when its number changes.
function Total({ label, detail, value, unit, cardio, testID }: { label: string; detail: string; value: string; unit: string; cardio?: boolean; testID: string }) {
  return (
    <Card className="grow justify-between gap-4 p-4">
      <View>
        <Text variant="heading">{label}</Text>
        <Text variant="small" testID={`${testID}-detail`}>
          {detail}
        </Text>
      </View>
      <View className="flex-row flex-wrap items-baseline gap-x-1.5">
        <Text variant="display" tabular maxFontSizeMultiplier={1.1} className={cardio ? "text-ember-strong" : "text-fg"} testID={testID}>
          {value}
        </Text>
        <Text variant="heading" weight="400" className="text-muted" maxFontSizeMultiplier={1.1}>
          {unit}
        </Text>
      </View>
    </Card>
  );
}

function QuickLinks() {
  const t = useT();
  const total = useLogStore((s) => s.total);
  const saved = useLogStore((s) => s.favorites.length);
  return (
    <Columns gap={12}>
      <QuickLink icon="list" label={t("log.history")} detail={t("mobile.log.sessions", { count: total })} href="/history" testID="open-history" />
      <QuickLink icon="heart" label={t("log.saved")} detail={t("mobile.log.savedCount", { count: saved })} href="/saved" testID="open-saved" />
    </Columns>
  );
}

function QuickLink({ icon, label, detail, href, testID }: { icon: IconName; label: string; detail: string; href: Href; testID: string }) {
  const rtl = useIsRTL();
  return (
    <Pressable onPress={() => openScreen(href)} accessibilityRole="button" testID={testID} className="min-h-[72px] grow flex-row gap-2 rounded-3xl border border-line bg-surface/80 p-4 active:bg-raised">
      <View className="flex-1 gap-0.5">
        <Icon name={icon} size={18} color="muted" />
        <Text variant="label" className="pt-1.5">
          {label}
        </Text>
        <Text variant="small" testID={`${testID}-count`}>
          {detail}
        </Text>
      </View>
      <View className="self-center">
        <Icon name="chevronRight" size={16} color="muted" flip={rtl} />
      </View>
    </Pressable>
  );
}

function Recent({ today }: { today: Date }) {
  const t = useT();
  const sessions = useLogStore((s) => s.sessions);
  const total = useLogStore((s) => s.total);
  return (
    <View className="gap-2" testID="recent">
      <Text variant="title" className="pb-1">
        {t("mobile.log.recent")}
      </Text>
      {sessions.length ? sessions.slice(0, RECENT).map((s) => <SessionCard key={s.id} session={s} today={today} />) : <EmptyHistory />}
      {total > RECENT ? <Button label={t("mobile.log.allHistory")} variant="ghost" onPress={() => openScreen("/history")} testID="see-history" /> : null}
    </View>
  );
}
