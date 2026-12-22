import { router, useLocalSearchParams } from "expo-router";
import { KeyboardAvoidingView, Pressable, ScrollView, View } from "react-native";
import { confirm } from "@/components/Confirm";
import { Icon } from "@/components/icons/Icon";
import { saveFailed } from "@/components/Toast";
import { Button, Chip, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { NumberField } from "@/components/ui/NumberField";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { ZONES, groupPhases, totalSeconds, zoneMinutes, zoneRange, type CardioSession } from "@/core/cardio";
import { findSession, mainPhase } from "@/core/cardioRun";
import { FITNESS, MACHINES, adjustTip, cardioKcal, machineSetting, vo2maxOf } from "@/core/machines";
import { LIMITS, machineProfile } from "@/core/settings";
import { LB_PER_KG } from "@/core/training";
import { useKeyboardVisible } from "@/hooks/useKeyboardVisible";
import { useT } from "@/hooks/useT";
import { ltr } from "@/i18n/bidi";
import { closeScreen, navigating, once } from "@/lib/nav";
import { useCardioStore } from "@/stores/cardio";
import { useProfileStore } from "@/stores/profile";
import { useSessionStore } from "@/stores/session";
import { BigValue, Columns, rangeText, SettingChips, useBlockTime, ZonePill, zoneText, ZoneTimeline } from "./parts";

const close = () => closeScreen("/cardio");

/** A protocol in full: length, machine, settings for every block, and how to stay in the zone. */
export function PlanScreen() {
  const t = useT();
  const session = findSession(String(useLocalSearchParams<{ id: string }>().id));
  const typing = useKeyboardVisible();
  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-bg">
      <Screen testID="screen-cardio-plan" footer={session && !typing ? <StartButton session={session} /> : null}>
        <IconButton icon="chevronDown" label={t("common.close")} onPress={close} testID="plan-close" />
        {session ? <Plan session={session} /> : <Text variant="lead">{t("mobile.cardio.notFound")}</Text>}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const usePlanMinutes = (session: CardioSession) => useProfileStore((s) => s.profile.cardioMinutes?.[session.id]) ?? session.adjustable?.default;

function StartButton({ session }: { session: CardioSession }) {
  const t = useT();
  const minutes = usePlanMinutes(session);
  const go = () =>
    once(async () => {
      await useCardioStore.getState().prepare(session.id, minutes);
      router.replace("/cardio-run");
    }).catch(saveFailed);
  const press = () => {
    if (navigating()) return;
    if (!useCardioStore.getState().active?.startedAt) return void go();
    confirm({ title: t("mobile.cardio.replaceTitle"), body: t("mobile.cardio.replaceBody"), action: t("mobile.flow.replace"), danger: true, onConfirm: () => void go() });
  };
  return <Button label={t("cardio.startSession", { name: session.name })} variant="accent" size="lg" icon="play" onPress={press} testID="start-cardio" />;
}

function Plan({ session }: { session: CardioSession }) {
  const t = useT();
  const blockTime = useBlockTime();
  const settings = useProfileStore((s) => s.profile);
  const update = useProfileStore((s) => s.update);
  const unit = useSessionStore((s) => s.unit);
  const { profile, machine, estimated } = machineProfile(settings);

  const minutes = usePlanMinutes(session);
  const phases = session.build(minutes);
  const blocks = groupPhases(phases);
  const main = mainPhase(phases);
  const mainZone = ZONES[main.zone - 1];
  const setting = machineSetting(machine, main.zone, profile, { allOut: main.allOut });
  const longSteady = blocks.some((b) => b.count === 1 && b.seconds >= 20 * 60 && b.zone <= 3);
  const kcal = cardioKcal(zoneMinutes(phases), profile);
  const usesFitness = machine === "walk" || machine === "run" || machine === "bike";
  const minute = (s: number) => String(Math.round((s / 60) * 10) / 10);

  const lb = unit === "lb";
  const [minKg, maxKg] = LIMITS.weightKg;
  const weight = settings.weightKg === undefined ? undefined : lb ? Math.round(settings.weightKg * LB_PER_KG) : settings.weightKg;

  return (
    <>
      <View className="gap-1.5">
        <Text variant="eyebrow">{session.tag}</Text>
        <Text variant="display">{session.name}</Text>
        <Text variant="lead">{session.summary}</Text>
      </View>

      <View className="gap-2">
        <ZoneTimeline phases={phases} height={48} />
        <View className="flex-row justify-between">
          <Text variant="small" className="text-faint">
            0
          </Text>
          <Text variant="small" className="text-faint" testID="plan-total">{`${Math.round(totalSeconds(phases) / 60)} ${t("common.minShort")}`}</Text>
        </View>
        {session.adjustable ? (
          <View className="flex-row flex-wrap gap-1.5 pt-1">
            {session.adjustable.options.map((m) => (
              <Chip key={m} label={`${m} ${t("common.minShort")}`} selected={minutes === m} onPress={() => update({ cardioMinutes: { ...settings.cardioMinutes, [session.id]: m } })} testID={`minutes-${m}`} />
            ))}
          </View>
        ) : null}
      </View>

      <View className="gap-2">
        <Text variant="eyebrow">{t("cardio.machine")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}>
          {MACHINES.map((m) => (
            <Chip key={m.key} label={m.label} selected={machine === m.key} onPress={() => update({ machine: m.key })} testID={`machine-${m.key}`} />
          ))}
        </ScrollView>
      </View>

      <View className="gap-2">
        {usesFitness ? (
          <>
            <Text variant="eyebrow">{t("cardio.yourFitness")}</Text>
            <Columns gap={6}>
              {FITNESS.map((f) => {
                const on = settings.vo2max === undefined && (settings.fitness ?? "active") === f.key;
                return (
                  <Pressable
                    key={f.key}
                    onPress={() => update({ fitness: f.key, vo2max: undefined })}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    testID={`fitness-${f.key}`}
                    className={`min-h-[72px] rounded-2xl border px-3 py-2.5 active:opacity-80 ${on ? "border-ink bg-ink" : "border-line bg-sunken"}`}
                  >
                    <Text variant="label" className={on ? "text-on-ink" : "text-fg"} style={{ fontSize: 13 }}>
                      {f.label}
                    </Text>
                    <Text variant="small" className={on ? "text-on-ink/60" : "text-muted"} style={{ fontSize: 11 }}>
                      {f.hint}
                    </Text>
                  </Pressable>
                );
              })}
            </Columns>
          </>
        ) : null}
        <Columns>
          {usesFitness ? (
            <NumberField label={t("cardio.vo2Watch")} value={settings.vo2max} onChange={(vo2max) => update({ vo2max })} range={LIMITS.vo2max} placeholder={`≈ ${vo2maxOf(profile)}`} decimal testID="field-vo2" />
          ) : null}
          <NumberField
            key={unit}
            label={`${t("me.weight")} (${unit})`}
            value={weight}
            onChange={(v) => update({ weightKg: v !== undefined && lb ? Math.round((v / LB_PER_KG) * 100) / 100 : v })}
            range={lb ? [Math.ceil(minKg * LB_PER_KG), Math.floor(maxKg * LB_PER_KG)] : LIMITS.weightKg}
            placeholder={t(machine === "bike" ? "cardio.forWatts" : "mobile.cardio.forCalories")}
            decimal={!lb}
            testID="field-weight"
          />
        </Columns>
      </View>

      {setting ? (
        <Card className="gap-3 bg-sunken" testID="recommended">
          <View className="flex-row items-center gap-1.5">
            <Icon name="gauge" size={14} color="muted" />
            <Text variant="eyebrow" className="flex-1">{`${t("cardio.recommended")} · ${t(`cardio.phase.${main.key}`)}`}</Text>
          </View>
          <View className="flex-row flex-wrap gap-x-7 gap-y-3">
            {setting.values.map((v) => (
              <BigValue key={v.label} label={v.label} value={ltr(v.value)} />
            ))}
            {!estimated ? <BigValue label={t("cardio.heartRate")} value={rangeText(zoneRange(mainZone, profile.hrMax, profile.restingHr))} color={zoneText(main.zone)} /> : null}
          </View>
          {setting.note ? <Text variant="small">{setting.note}</Text> : null}
        </Card>
      ) : null}
      <Text variant="small" testID="plan-kcal">
        {kcal === null ? t("mobile.cardio.kcalHint") : t("mobile.cardio.planKcal", { kcal })}
      </Text>

      <View className="gap-2">
        <Text variant="eyebrow">{t("cardio.blockByBlock")}</Text>
        <View className="overflow-hidden rounded-3xl border border-line">
          {blocks.map((b, i) => {
            const z = ZONES[b.zone - 1];
            const st = machineSetting(machine, b.zone, profile, { allOut: b.allOut });
            const zoneLabel = b.allOut ? t("machines.allOut") : `${t("cardio.zShort", { n: z.z })}${estimated ? "" : ` · ${rangeText(zoneRange(z, profile.hrMax, profile.restingHr))}`}`;
            return (
              <View key={i} className={`gap-2 p-3.5 ${i ? "border-t border-line" : ""}`} testID={`block-${i}`}>
                <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
                  <Text variant="label">{`${t(`cardio.phase.${b.key}`)} · ${b.count > 1 ? `${b.count} × ` : ""}${blockTime(b.seconds)}`}</Text>
                  <ZonePill zone={b.zone} label={zoneLabel} />
                </View>
                <View className="flex-row flex-wrap items-center gap-2">
                  <Text variant="small" tabular>{`${ltr(`${minute(b.start)}–${minute(b.end)}`)} ${t("common.minShort")}`}</Text>
                  {st ? <SettingChips setting={st} /> : <Text variant="small">{`${t("cardio.rpe")} ${ltr(z.rpe)}`}</Text>}
                </View>
              </View>
            );
          })}
        </View>
      </View>

      <Card className="gap-2.5 p-4">
        <Text variant="eyebrow">{t("cardio.stayInZone", { n: mainZone.z })}</Text>
        {mainZone.cues.map((c) => (
          <View key={c} className="flex-row gap-2">
            <Icon name="check" size={16} color={zoneText(main.zone)} />
            <Text variant="label" weight="400" className="flex-1">
              {c}
            </Text>
          </View>
        ))}
      </Card>
      <Card className="gap-2.5 p-4">
        <Text variant="eyebrow">{t("cardio.hrOff")}</Text>
        <Text variant="label" weight="400">
          {adjustTip(machine)}
        </Text>
        {longSteady ? (
          <View className="flex-row gap-1.5">
            <Icon name="trendingUp" size={13} color="muted" />
            <Text variant="small" className="flex-1">
              {t("cardio.drift")}
            </Text>
          </View>
        ) : null}
      </Card>

      <Text variant="small" className="text-faint">
        {[estimated ? t("cardio.usingAge") : "", t("cardio.method", { vo2: vo2maxOf(profile) }), session.source ? t("cardio.protocol", { source: session.source }) : ""].filter(Boolean).join(" ")}
      </Text>
    </>
  );
}
