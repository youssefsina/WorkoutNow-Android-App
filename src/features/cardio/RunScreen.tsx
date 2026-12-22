import { useKeepAwake } from "expo-keep-awake";
import { useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { confirm } from "@/components/Confirm";
import { Icon } from "@/components/icons/Icon";
import { saveFailed, toast } from "@/components/Toast";
import { Button, IconButton, Progress, Tag } from "@/components/ui/Button";
import { Glow } from "@/components/ui/Glow";
import { Text } from "@/components/ui/Text";
import { ZONES, zoneRange } from "@/core/cardio";
import { findSession, isOver, phaseKinds, position, summary, type ActiveCardio, type RunPosition } from "@/core/cardioRun";
import { machineSetting } from "@/core/machines";
import { formatClock } from "@/core/training";
import { feedback } from "@/features/session/feedback";
import { useIsRTL, useNum } from "@/hooks/useLocale";
import { useNow } from "@/hooks/useNow";
import { useTight } from "@/hooks/useTight";
import { useT } from "@/hooks/useT";
import { ltr } from "@/i18n/bidi";
import { closeScreen } from "@/lib/nav";
import { useCardioStore } from "@/stores/cardio";
import { useTheme } from "@/theme/ThemeProvider";
import { zoneGlow } from "@/theme/tokens";
import { rangeText, ZonePill, zoneText, ZoneTimeline, zoneToken } from "./parts";
import { useCues } from "./useCues";

const leave = () => closeScreen("/cardio");

/** Full-screen interval timer. Leaving it keeps the session running. */
export function RunScreen() {
  const t = useT();
  const rtl = useIsRTL();
  const active = useCardioStore((s) => s.active);
  // After saving or discarding, stay blank while the screen slides away.
  const [opened] = useState(active !== null);
  return (
    <View className="flex-1 bg-bg" style={{ direction: rtl ? "rtl" : "ltr" }} testID="screen-cardio-run">
      {active ? (
        <Runner active={active} />
      ) : opened ? null : (
        <View className="flex-1 items-center justify-center gap-3 px-8" testID="cardio-empty">
          <Text variant="title" className="text-center">
            {t("mobile.cardio.none")}
          </Text>
          <Text variant="lead" className="text-center">
            {t("mobile.cardio.noneSub")}
          </Text>
          <Button label={t("mobile.cardio.browse")} variant="accent" className="mt-4" onPress={leave} />
        </View>
      )}
    </View>
  );
}

function KeepAwake() {
  useKeepAwake("cardio");
  return null;
}

function Runner({ active }: { active: ActiveCardio }) {
  const t = useT();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const touchedAt = useCardioStore((s) => s.touchedAt);
  const now = Math.max(useNow(250), touchedAt);
  const pos = position(active, now);
  const over = isOver(active, now);
  const started = active.startedAt !== null;
  const running = started && !active.pausedAt && !over;
  useCues(pos, now, running);
  const zone = pos.phases[pos.index].zone;

  return (
    <>
      {running ? <KeepAwake /> : null}
      <View className="overflow-hidden" style={{ paddingTop: insets.top }}>
        <Glow />
        <View className="absolute inset-0 bg-bg/70" />
        <View className="h-16 flex-row items-center gap-3 px-4">
          <IconButton icon="chevronDown" label={started ? t("mobile.cardio.minimise") : t("common.close")} onPress={leave} testID="cardio-minimise" />
          <View className="flex-1 items-center">
            <Text variant="label" className="text-center" numberOfLines={1}>
              {findSession(active.sessionId)!.name}
            </Text>
            <Text variant="small" tabular testID="cardio-elapsed">
              {ltr(`${formatClock(pos.elapsedMs / 1000)} / ${formatClock(pos.totalMs / 1000)}`)}
            </Text>
          </View>
          {started && !over ? <Button label={t("session.finish")} variant="accent" size="sm" onPress={() => void useCardioStore.getState().end()} testID="cardio-finish" /> : <View className="w-10" />}
        </View>
        <Progress value={pos.elapsedMs / pos.totalMs} />
      </View>
      <View className="flex-1">
        <View pointerEvents="none" className="absolute inset-0" style={{ experimental_backgroundImage: zoneGlow(theme[zoneToken(zone)], started ? 0.16 : 0.06) }} />
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: 20, paddingVertical: 20 }}>
          {over ? <Summary active={active} now={now} done={pos.done} /> : <Countdown active={active} pos={pos} />}
        </ScrollView>
        {over ? <View style={{ height: insets.bottom }} /> : <Controls active={active} running={running} />}
      </View>
    </>
  );
}

function Countdown({ active, pos }: { active: ActiveCardio; pos: RunPosition }) {
  const t = useT();
  const num = useNum();
  const tight = useTight();
  const { width } = useWindowDimensions();
  const { phases, index } = pos;
  const phase = phases[index];
  const next = phases[index + 1];
  const zone = ZONES[phase.zone - 1];
  const kind = phaseKinds(phases)[index];
  const { profile, machine } = active;
  const setting = machineSetting(machine, phase.zone, profile, { allOut: phase.allOut });
  const nextSetting = next ? machineSetting(machine, next.zone, profile, { allOut: next.allOut }) : null;
  const clock = formatClock(Math.ceil(pos.phaseLeftMs / 1000));
  // Large, but always on one line: "1:20:00" is wider than "4:00".
  const size = Math.min(96, (Math.min(width, 480) - 40) / (clock.length * 0.64));
  const paused = active.pausedAt !== null;

  return (
    <View className="w-full max-w-[480px] gap-7 self-center">
      <View className="items-center gap-3">
        <View className="flex-row flex-wrap items-center justify-center gap-2">
          <ZonePill zone={zone.z} label={`${t("cardio.zShort", { n: zone.z })} · ${zone.name}`} />
          {kind === "work" || kind === "rest" ? <Tag label={t(`mobile.cardio.mode.${kind}`)} tone={kind === "work" ? "accent" : "neutral"} /> : null}
        </View>
        <View className="items-center">
          <Text variant="heading" className="text-center" testID="phase-label">
            {phase.label}
          </Text>
          <Text variant="small" testID="block-of">
            {t("mobile.cardio.blockOf", { n: num(index + 1), total: num(phases.length) })}
          </Text>
        </View>
        <Text variant="display" tabular allowFontScaling={false} accessibilityRole="timer" className={paused ? "text-faint" : "text-fg"} style={{ fontSize: size, lineHeight: size * 1.15, letterSpacing: -2 }} testID="phase-left">
          {clock}
        </Text>
        <Text variant="body" className="text-center text-muted" testID="cardio-target">
          {paused
            ? t("mobile.cardio.paused")
            : active.hasHr && !phase.allOut
              ? `${t("cardio.target")} ${rangeText(zoneRange(zone, profile.hrMax, profile.restingHr))} ${t("cardio.bpm")} · ${t("cardio.rpe")} ${ltr(zone.rpe)}`
              : `${t("cardio.rpe")} ${ltr(zone.rpe)} · ${zone.talk}`}
        </Text>
      </View>

      {setting ? (
        <View className="flex-row gap-2">
          {setting.values.map((v) => (
            <View key={v.label} className="flex-1 items-center rounded-2xl border border-line bg-surface/80 px-2 py-3">
              <Text variant="small" numberOfLines={1}>
                {v.label}
              </Text>
              <Text variant="stat" weight="700" tabular numberOfLines={1} adjustsFontSizeToFit>
                {ltr(v.value)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <View className="gap-4">
        <ZoneTimeline phases={phases} height={40} index={index} at={1 - pos.phaseLeftMs / (phase.seconds * 1000)} />
        <View className={tight ? "gap-1" : "flex-row justify-between gap-3"}>
          <Text variant="label" weight="400" className={`text-muted ${tight ? "" : "flex-1"}`} numberOfLines={2} testID="next-block">
            {next
              ? [t("mobile.labelled", { label: t("cardio.next"), value: next.label }), t("cardio.zShort", { n: next.zone }), ...(nextSetting?.values.map((v) => ltr(v.value)) ?? [])].join(" · ")
              : t("cardio.lastBlock")}
          </Text>
          <Text variant="label" weight="400" tabular className="text-muted">
            {t("cardio.minLeft", { n: num(Math.ceil((pos.totalMs - pos.elapsedMs) / 60_000)) })}
          </Text>
        </View>
      </View>

      {active.startedAt === null ? (
        <Text variant="label" weight="400" className="text-center text-muted">
          {findSession(active.sessionId)!.how}
        </Text>
      ) : null}
    </View>
  );
}

function Controls({ active, running }: { active: ActiveCardio; running: boolean }) {
  const t = useT();
  const rtl = useIsRTL();
  const insets = useSafeAreaInsets();
  const { start, pause, resume, skip } = useCardioStore.getState();
  const started = active.startedAt !== null;
  const toggle = () => {
    if (running) return void pause();
    if (started) return void resume();
    feedback.phase();
    void start();
  };
  return (
    <View className="flex-row items-center justify-center gap-4 pt-3" style={{ paddingBottom: insets.bottom + 24 }}>
      <View className="w-14" />
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={t(running ? "cardio.pause" : started ? "train.resume" : "common.start")}
        testID="cardio-toggle"
        className="h-20 w-20 items-center justify-center rounded-full bg-ink active:scale-95"
      >
        <Icon name={running ? "pause" : "play"} size={30} color="onInk" filled />
      </Pressable>
      <Pressable
        onPress={() => void skip()}
        disabled={!started}
        accessibilityRole="button"
        accessibilityState={{ disabled: !started }}
        accessibilityLabel={t("cardio.skipBlock")}
        testID="cardio-skip"
        className={`h-14 w-14 items-center justify-center rounded-full bg-raised active:scale-95 ${started ? "" : "opacity-30"}`}
      >
        <Icon name="skipForward" size={20} flip={rtl} />
      </Pressable>
    </View>
  );
}

function Summary({ active, now, done }: { active: ActiveCardio; now: number; done: boolean }) {
  const t = useT();
  const num = useNum();
  const theme = useTheme();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const s = summary(active, now);

  const save = async () => {
    setSaving(true);
    setError(false);
    try {
      if (await useCardioStore.getState().save()) {
        toast(t("cardio.saved"));
        leave();
      }
    } catch (e) {
      console.warn("The session could not be saved", e);
      setError(true);
    } finally {
      setSaving(false);
    }
  };
  const discard = () =>
    confirm({
      title: t("mobile.cardio.discardTitle"),
      body: t("mobile.cardio.discardBody"),
      action: t("session.discard"),
      danger: true,
      onConfirm: () => void useCardioStore.getState().discard().catch(saveFailed).then(leave),
    });

  return (
    <View className="w-full max-w-[400px] gap-7 self-center" testID="cardio-summary">
      <View className="items-center gap-1">
        <Text variant="eyebrow">{t(done ? "cardio.complete" : "cardio.ended")}</Text>
        <Text variant="display" tabular maxFontSizeMultiplier={1.1} style={{ fontSize: 72, lineHeight: 84 }} testID="cardio-minutes">
          {num(Math.round(s.zoneMinutes.reduce((a, b) => a + b, 0)))}
        </Text>
        <Text variant="lead">{t("cardio.minutesWord")}</Text>
        <Text variant="label" weight="400" className="pt-1 text-center text-muted" testID="cardio-intervals">
          {`${t("mobile.labelled", { label: t("mobile.cardio.intervals"), value: ltr(`${s.intervals.done}/${s.intervals.total}`) })}${s.kcal !== null ? ` · ${t("cardio.kcalEst", { kcal: num(s.kcal) })}` : ""}`}
        </Text>
      </View>
      <View className="flex-row gap-1.5">
        {s.zoneMinutes.map((m, i) => (
          <View key={i} className="flex-1 items-center rounded-2xl border border-line bg-surface py-2">
            <Text variant="heading" tabular>
              {num(Math.round(m))}
            </Text>
            <Text variant="small" weight="600" style={{ color: theme[zoneText(ZONES[i].z)] }}>
              {t("cardio.zShort", { n: i + 1 })}
            </Text>
          </View>
        ))}
      </View>
      {!s.canSave || error ? (
        <Text variant="small" className={`text-center ${error ? "text-ember-strong" : "text-muted"}`}>
          {t(error ? "mobile.me.failed" : "mobile.cardio.tooShort")}
        </Text>
      ) : null}
      <View className="gap-2">
        <Button label={t("cardio.saveSession")} variant="accent" size="lg" icon="check" disabled={!s.canSave} loading={saving} onPress={save} testID="save-cardio" />
        <View className="flex-row gap-2">
          {!done ? <Button label={t("session.keepGoing")} variant="ghost" className="flex-1" onPress={() => void useCardioStore.getState().resume()} testID="cardio-keep-going" /> : null}
          <Button label={t("session.discard")} variant="danger" className="flex-1" onPress={discard} testID="discard-cardio" />
        </View>
      </View>
    </View>
  );
}
