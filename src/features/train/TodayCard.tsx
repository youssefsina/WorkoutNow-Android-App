import { router } from "expo-router";
import { useMemo, type ReactNode } from "react";
import { View } from "react-native";
import { Icon, type IconName } from "@/components/icons/Icon";
import { Button, IconButton } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { muscleLabel } from "@/core/muscles";
import { findSplit, todayPlan, trainedDays } from "@/core/plan";
import { goalInfo } from "@/core/profile";
import type { Split } from "@/core/splits";
import { useIsRTL } from "@/hooks/useLocale";
import { useTight } from "@/hooks/useTight";
import { useT } from "@/hooks/useT";
import { useToday } from "@/hooks/useToday";
import { fmtList } from "@/i18n";
import { useLogStore } from "@/stores/log";
import { useProfileStore } from "@/stores/profile";
import { useTrainStore } from "@/stores/train";
import { useTheme } from "@/theme/ThemeProvider";
import { cornerGlow } from "@/theme/tokens";

/** Today's session from the followed split, or a nudge to pick one. Sits above the three steps. */
export function TodayCard() {
  const profile = useProfileStore((s) => s.profile);
  const plan = findSplit(profile.plan);
  if (plan) return <Today plan={plan} goal={goalInfo(profile.goal)?.short} />;
  return profile.onboarded || profile.goal ? null : <PlanPrompt />;
}

function Today({ plan, goal }: { plan: Split; goal?: string }) {
  const t = useT();
  const today = useToday();
  const sessions = useLogStore((s) => s.sessions);
  const { day, done, next } = useMemo(() => todayPlan(plan, today, trainedDays(sessions)), [plan, today, sessions]);

  let title: string;
  let detail: string;
  if (done) {
    title = t("today.done");
    detail = next ? t("today.next", { name: next.day.name, day: t("common.weekdaysLong").split(",")[next.weekday] }) : t("today.recover");
  } else if (day) {
    title = day.name;
    detail = `${fmtList(day.muscles.map(muscleLabel))} · ${t("common.exercises", { count: day.exercises })}`;
  } else {
    title = t("today.restDay");
    detail = `${t("today.restSub")}${next ? ` ${t("today.restNext", { name: next.day.name })}` : ""}`;
  }

  return (
    <Banner
      icon={done ? "check" : day ? "calendarCheck" : "moon"}
      disc={done ? "bg-z2" : day ? "bg-accent" : "bg-raised"}
      iconColor={done || day ? "onAccent" : "muted"}
      lit={Boolean(day && !done)}
      eyebrow={t("today.eyebrow", { plan: plan.short + (goal ? ` · ${goal}` : "") })}
      title={title}
      detail={detail}
      testID="today-card"
      action={
        day && !done ? (
          <Button label={t("today.build")} variant="accent" size="sm" iconEnd="arrowRight" onPress={() => useTrainStore.getState().loadPlan(day)} testID="today-build" />
        ) : !day ? (
          <Button label={t("nav.cardio")} variant="ghost" size="sm" onPress={() => router.navigate("/cardio")} testID="today-cardio" />
        ) : null
      }
    />
  );
}

function PlanPrompt() {
  const t = useT();
  return (
    <Banner
      icon="sparkles"
      disc="bg-accent"
      iconColor="onAccent"
      title={t("mobile.today.plan")}
      detail={t("mobile.today.planSub")}
      testID="plan-prompt"
      action={<Button label={t("mobile.today.choose")} size="sm" onPress={() => router.navigate("/splits")} testID="plan-prompt-open" />}
      dismiss={<IconButton icon="x" label={t("common.dismiss")} tone="muted" size={32} iconSize={14} onPress={() => useProfileStore.getState().update({ onboarded: true })} testID="plan-prompt-dismiss" />}
    />
  );
}

function Banner(p: {
  icon: IconName;
  disc: string;
  iconColor: "onAccent" | "muted";
  lit?: boolean;
  eyebrow?: string;
  title: string;
  detail: string;
  action: ReactNode;
  dismiss?: ReactNode;
  testID: string;
}) {
  const theme = useTheme();
  const rtl = useIsRTL();
  const tight = useTight();
  return (
    <View className="overflow-hidden rounded-3xl border border-line bg-surface/70 p-4" testID={p.testID}>
      <View pointerEvents="none" className="absolute inset-0" style={{ experimental_backgroundImage: cornerGlow(p.lit ? theme.accent : theme.glow, rtl) }} />
      <View className={tight ? "gap-3" : "flex-row items-center gap-3"}>
        <View className={`flex-row items-center gap-3 ${tight ? "" : "flex-1"}`}>
          <View className={`h-12 w-12 items-center justify-center rounded-2xl ${p.disc}`}>
            <Icon name={p.icon} size={20} color={p.iconColor} />
          </View>
          <View className="flex-1">
            {p.eyebrow ? <Text variant="eyebrow">{p.eyebrow}</Text> : null}
            <Text variant="heading" testID={`${p.testID}-title`}>
              {p.title}
            </Text>
            <Text variant="small" testID={`${p.testID}-detail`}>
              {p.detail}
            </Text>
          </View>
          {tight ? p.dismiss : null}
        </View>
        {p.action}
        {tight ? null : p.dismiss}
      </View>
    </View>
  );
}
