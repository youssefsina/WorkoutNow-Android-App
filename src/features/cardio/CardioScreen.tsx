import { useMemo } from "react";
import { Pressable, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { ResumeCard } from "@/components/ResumeCard";
import { IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { NumberField } from "@/components/ui/NumberField";
import { Ring } from "@/components/ui/Ring";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { CARDIO_SESSIONS, ZONES, resolveHrMax, totalSeconds, zoneRange, type CardioSession } from "@/core/cardio";
import { findSession, mainPhase } from "@/core/cardioRun";
import { MACHINES, machineSetting } from "@/core/machines";
import { targets } from "@/core/profile";
import { weekStats } from "@/core/progress";
import { LIMITS, machineProfile, suggestedCardioTarget, weeklyCardioTarget } from "@/core/settings";
import { useIsRTL, useNum } from "@/hooks/useLocale";
import { useNow } from "@/hooks/useNow";
import { useTight } from "@/hooks/useTight";
import { useT } from "@/hooks/useT";
import { openScreen } from "@/lib/nav";
import { useCardioStore } from "@/stores/cardio";
import { useLogStore } from "@/stores/log";
import { useProfileStore } from "@/stores/profile";
import { useTheme } from "@/theme/ThemeProvider";
import { alpha } from "@/theme/tokens";
import { ltr } from "@/i18n/bidi";
import { Columns, rangeText, SettingChips, zoneText, ZoneTimeline, zoneToken } from "./parts";

export function CardioScreen() {
  const t = useT();
  const profile = useProfileStore((s) => s.profile);
  const running = useCardioStore((s) => (s.active?.startedAt ? s.active : null));
  const { machine } = machineProfile(profile);

  return (
    <Screen tab testID="screen-cardio">
      {running ? <ResumeCard label={`${findSession(running.sessionId)!.name}${running.pausedAt ? ` · ${t("mobile.cardio.paused")}` : ""}`} onPress={() => openScreen("/cardio-run")} testID="cardio-resume" /> : null}
      <View className="gap-2 pt-2">
        <Text variant="eyebrow">{t("nav.cardio")}</Text>
        <Text variant="display">{t("cardio.title")}</Text>
        <Text variant="lead">{t("cardio.sub")}</Text>
      </View>
      <HeartCard />
      <WeekCard />
      <Zones />

      <View className="gap-3 pt-4">
        <Text variant="title">{t("cardio.sessions")}</Text>
        <Text variant="small">{t("cardio.settingsFor", { machine: MACHINES.find((m) => m.key === machine)!.label })}</Text>
        {CARDIO_SESSIONS.map((s) => (
          <SessionCard key={s.id} session={s} />
        ))}
      </View>

      <View className="gap-2 border-t border-line pt-5">
        <Text variant="eyebrow">{t("cardio.references")}</Text>
        <Text variant="small" className="text-faint">
          {t("cardio.refsBody")}
        </Text>
      </View>
    </Screen>
  );
}

function HeartCard() {
  const t = useT();
  const num = useNum();
  const profile = useProfileStore((s) => s.profile);
  const update = useProfileStore((s) => s.update);
  const hrMax = resolveHrMax(profile);
  return (
    <Card className="gap-4">
      <View className="flex-row items-start justify-between">
        <View className="flex-1">
          <View className="flex-row items-baseline gap-2">
            <Text variant="display" tabular maxFontSizeMultiplier={1.1} style={{ fontSize: 60, lineHeight: 68, letterSpacing: -1.5 }} testID="hr-max">
              {hrMax ? num(hrMax) : "—"}
            </Text>
            <Text variant="title" className="text-muted">
              {t("cardio.bpm")}
            </Text>
          </View>
          <Text variant="label" weight="400" className="text-muted" testID="hr-source">
            {t(profile.maxHr ? "cardio.maxMeasured" : hrMax ? "cardio.maxEstimated" : "cardio.enterAge")}
          </Text>
        </View>
        <Icon name="heartPulse" size={22} color="ember" />
      </View>
      <Columns>
        <NumberField label={t("cardio.age")} value={profile.age} onChange={(age) => update({ age })} range={LIMITS.age} placeholder="30" testID="field-age" />
        <NumberField label={t("cardio.restingHr")} value={profile.restingHr} onChange={(restingHr) => update({ restingHr })} range={LIMITS.restingHr} placeholder={t("common.optional")} testID="field-resting" />
        <NumberField label={t("cardio.maxHr")} value={profile.maxHr} onChange={(maxHr) => update({ maxHr })} range={LIMITS.maxHr} placeholder={t("common.optional")} testID="field-max" />
      </Columns>
      <View className="flex-row gap-1.5">
        <Icon name="info" size={13} color="muted" />
        <Text variant="small" className="flex-1">
          {t("cardio.hrNote")}
        </Text>
      </View>
    </Card>
  );
}

const TARGET_STEP = 30;

function WeekCard() {
  const t = useT();
  const num = useNum();
  const tight = useTight();
  const now = useNow(60_000);
  const profile = useProfileStore((s) => s.profile);
  const update = useProfileStore((s) => s.update);
  const sessions = useLogStore((s) => s.sessions);
  const week = useMemo(() => weekStats(sessions, now), [sessions, now]);
  const plan = targets(profile);
  const target = weeklyCardioTarget(profile);
  const [min, max] = LIMITS.cardioTarget;
  // Back at the suggested value it follows the goal again.
  const setTarget = (v: number) => update({ cardioTarget: v === suggestedCardioTarget(profile) ? undefined : Math.min(max, Math.max(min, v)) });

  return (
    <Card className="gap-4">
      <View className={`gap-4 ${tight ? "" : "flex-row items-center"}`}>
        <Ring value={week.moderate / target} size={108} stroke={7} color="ember">
          <Text variant="title" weight="700" tabular maxFontSizeMultiplier={1.1} testID="week-minutes">
            {num(week.moderate)}
          </Text>
          <Text variant="small" maxFontSizeMultiplier={1.1}>
            {`/ ${num(target)} ${t("common.minShort")}`}
          </Text>
        </Ring>
        <View className={`gap-1 ${tight ? "" : "flex-1"}`}>
          <Text variant="heading">{t("cardio.thisWeek")}</Text>
          <Text variant="small">{profile.goal ? plan.cardioNote : t("cardio.whoNote")}</Text>
          <View className="flex-row flex-wrap items-center gap-2 pt-1.5">
            <View className="flex-row gap-1">
              {Array.from({ length: plan.strengthDays }, (_, i) => (
                <View key={i} className={`h-2 w-5 rounded-full ${i < week.strengthDays ? "bg-accent-strong" : "bg-fg/10"}`} />
              ))}
            </View>
            <Text variant="small">{t("cardio.strengthDays", { done: week.strengthDays, total: plan.strengthDays })}</Text>
          </View>
        </View>
      </View>
      <View className="flex-row flex-wrap items-center gap-2 border-t border-line pt-3">
        <Text variant="label" className={tight ? "w-full" : "flex-1"}>
          {t("mobile.cardio.target")}
        </Text>
        <IconButton icon="minus" label={t("mobile.cardio.targetLess")} disabled={target <= min} onPress={() => setTarget((Math.ceil(target / TARGET_STEP) - 1) * TARGET_STEP)} testID="target-less" />
        <Text variant="label" tabular className="min-w-[68px] text-center" testID="week-target">
          {`${num(target)} ${t("common.minShort")}`}
        </Text>
        <IconButton icon="plus" label={t("mobile.cardio.targetMore")} disabled={target >= max} onPress={() => setTarget((Math.floor(target / TARGET_STEP) + 1) * TARGET_STEP)} testID="target-more" />
      </View>
    </Card>
  );
}

function Zones() {
  const t = useT();
  const theme = useTheme();
  const tight = useTight();
  const profile = useProfileStore((s) => s.profile);
  const hrMax = resolveHrMax(profile);
  const usesReserve = Boolean(profile.restingHr && hrMax && profile.restingHr < hrMax);
  return (
    <View className="gap-2 pt-4">
      <Text variant="title">{t("cardio.yourZones")}</Text>
      <Text variant="small" testID="zone-method">
        {t(usesReserve ? "cardio.karvonen" : "cardio.pctMax")}
      </Text>
      <View className="mb-1 h-2.5 flex-row overflow-hidden rounded-full">
        {ZONES.map((z) => (
          <View key={z.z} className="flex-1" style={{ backgroundColor: theme[zoneToken(z.z)], opacity: 0.25 + z.z * 0.15 }} />
        ))}
      </View>
      {ZONES.map((z) => {
        const range = (
          <View className={tight ? "flex-row items-baseline gap-1.5" : "items-end"}>
            <Text variant="title" tabular testID={`zone-${z.z}-range`}>
              {hrMax ? rangeText(zoneRange(z, hrMax, profile.restingHr)) : "—"}
            </Text>
            <Text variant="small">{t("cardio.bpm")}</Text>
          </View>
        );
        return (
          <Card key={z.z} className="gap-2.5 p-4" testID={`zone-${z.z}`}>
            <View className="flex-row items-center gap-3">
              <View className="h-12 w-12 items-center justify-center rounded-2xl" style={{ backgroundColor: alpha(theme[zoneToken(z.z)], 0.18) }}>
                <Text variant="heading" weight="700" maxFontSizeMultiplier={1.1} style={{ color: theme[zoneText(z.z)] }}>
                  {t("cardio.zShort", { n: z.z })}
                </Text>
              </View>
              <View className="flex-1">
                <Text variant="body" weight="500">
                  {z.name}
                </Text>
                <Text variant="small">{`${ltr(`${Math.round(z.pct[0] * 100)}–${Math.round(z.pct[1] * 100)}%`)} · ${t("cardio.rpe")} ${ltr(z.rpe)}`}</Text>
              </View>
              {tight ? null : range}
            </View>
            <Text variant="label" weight="400" className="text-muted">
              <Text variant="label" weight="400">{`${z.talk}.`}</Text>
              {` ${z.purpose}`}
            </Text>
            {tight ? range : null}
          </Card>
        );
      })}
    </View>
  );
}

function SessionCard({ session }: { session: CardioSession }) {
  const t = useT();
  const rtl = useIsRTL();
  const settings = useProfileStore((s) => s.profile);
  const { profile, machine } = machineProfile(settings);
  const phases = session.build(settings.cardioMinutes?.[session.id] ?? session.adjustable?.default);
  const main = mainPhase(phases);
  const setting = machineSetting(machine, main.zone, profile, { allOut: main.allOut });
  return (
    <Pressable
      onPress={() => openScreen({ pathname: "/cardio-plan/[id]", params: { id: session.id } })}
      accessibilityRole="button"
      testID={`session-${session.id}`}
      className="gap-3 rounded-3xl border border-line bg-surface/80 p-5 active:bg-raised"
    >
      <View className="flex-row items-center justify-between">
        <Text variant="eyebrow">{session.tag}</Text>
        <Icon name="chevronRight" size={16} color="faint" flip={rtl} />
      </View>
      <View className="flex-row items-baseline justify-between gap-2">
        <Text variant="stat" className="flex-1">
          {session.name}
        </Text>
        <Text variant="label" weight="400" className="text-muted">{`${Math.round(totalSeconds(phases) / 60)} ${t("common.minShort")}`}</Text>
      </View>
      <ZoneTimeline phases={phases} height={32} />
      <Text variant="label" weight="400" className="text-muted">
        {session.summary}
      </Text>
      {setting ? <SettingChips setting={setting} /> : null}
      {session.source ? (
        <Text variant="small" className="text-faint">
          {session.source}
        </Text>
      ) : null}
    </Pressable>
  );
}
