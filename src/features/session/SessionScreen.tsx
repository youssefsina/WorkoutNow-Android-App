import { useKeepAwake } from "expo-keep-awake";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useNow } from "@/hooks/useNow";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ExerciseImage } from "@/components/ExerciseImage";
import { Icon } from "@/components/icons/Icon";
import { Button, IconButton, Progress } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { equipmentLabel, muscleLabel } from "@/core/muscles";
import { formatClock, formatRest } from "@/core/training";
import { allDone, exerciseDone, fmtWeight, sessionStats, targetReps, type ActiveExercise } from "@/core/workoutSession";
import { useExerciseName, useIsRTL, useNum } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { useSessionStore } from "@/stores/session";
import { theme } from "@/theme/tokens";
import { feedback } from "./feedback";
import { FinishSheet } from "./FinishSheet";
import { RestTimer } from "./RestTimer";

export function SessionScreen() {
  const t = useT();
  const active = useSessionStore((s) => s.active);
  const [finishing, setFinishing] = useState(false);
  const rtl = useIsRTL();
  const insets = useSafeAreaInsets();

  if (!active && !finishing) {
    return (
      <View className="flex-1 items-center justify-center gap-3 bg-bg px-8" style={{ direction: rtl ? "rtl" : "ltr" }} testID="session-empty">
        <Text variant="title" className="text-center">
          {t("session.none")}
        </Text>
        <Text variant="muted" className="text-center">
          {t("session.noneSub")}
        </Text>
        <Button label={t("session.build")} variant="accent" className="mt-4" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 bg-bg" style={{ direction: rtl ? "rtl" : "ltr", paddingTop: insets.top }} testID="screen-session">
      <KeepAwake />
      {active ? <SessionBody onFinish={() => setFinishing(true)} /> : <View className="flex-1" />}
      <FinishSheet open={finishing} onClose={() => setFinishing(false)} />
    </KeyboardAvoidingView>
  );
}

function KeepAwake() {
  useKeepAwake("workout");
  return null;
}

function SessionBody({ onFinish }: { onFinish: () => void }) {
  const t = useT();
  const num = useNum();
  const rtl = useIsRTL();
  const active = useSessionStore((s) => s.active)!;
  const unit = useSessionStore((s) => s.unit);
  const restUntil = useSessionStore((s) => s.restUntil);
  const { goTo, setUnit } = useSessionStore.getState();
  const now = useNow();
  const stats = sessionStats(active);
  const index = Math.min(active.current, active.exercises.length - 1);
  const ae = active.exercises[index];
  const scroll = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    // A focused input would otherwise keep its cursor while its row switches to the next
    // exercise's data.
    Keyboard.dismiss();
    scroll.current?.scrollTo({ y: 0, animated: true });
  }, [index]);

  return (
    <>
      {/* Header */}
      <View className="flex-row items-center gap-3 px-4 pb-3 pt-2">
        <IconButton icon="chevronDown" label={t("session.minimise")} onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} testID="minimise" />
        <View className="flex-1 items-center">
          <Text variant="small" className="text-center" numberOfLines={1}>
            {active.title}
          </Text>
          <Text variant="heading" className="text-center text-[20px]" testID="elapsed">
            {formatClock((now - active.startedAt) / 1000)}
          </Text>
        </View>
        <Button label={t("session.finish")} variant="accent" size="sm" onPress={onFinish} testID="finish" />
      </View>
      <Progress value={stats.total ? stats.done / stats.total : 0} className="mx-4" />

      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: restUntil ? 140 : 48, gap: 16 }}>
        {/* Stats */}
        <View className="flex-row gap-2">
          <Stat label={t("session.sets")} value={`${num(stats.done)}/${num(stats.total)}`} testID="stat-sets" />
          <Stat label={t("session.volume", { unit })} value={num(Math.round(stats.volume))} testID="stat-volume" />
          <Pressable
            onPress={() => setUnit(unit === "kg" ? "lb" : "kg")}
            accessibilityRole="button"
            accessibilityLabel={t("session.units")}
            testID="unit-toggle"
            className="flex-1 rounded-2xl border border-line bg-surface px-3 py-3 active:opacity-80"
          >
            <Text variant="heading" className="text-[18px]" style={{ writingDirection: "ltr" }}>
              <Text variant="heading" className="text-[18px]" style={{ color: unit === "kg" ? theme.fg : theme.faint }}>
                kg
              </Text>
              <Text variant="heading" className="text-[18px] text-faint">
                {" / "}
              </Text>
              <Text variant="heading" className="text-[18px]" style={{ color: unit === "lb" ? theme.fg : theme.faint }}>
                lb
              </Text>
            </Text>
            <Text variant="eyebrow" className="mt-0.5 text-muted">
              {t("session.units")}
            </Text>
          </Pressable>
        </View>

        {/* Exercise strip */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {active.exercises.map((x, i) => {
            const done = exerciseDone(x);
            const current = i === index;
            return (
              <Pressable
                key={`${x.ex.id}-${i}`}
                onPress={() => goTo(i)}
                accessibilityRole="tab"
                accessibilityState={{ selected: current }}
                testID={`strip-${i}`}
                className={`h-11 min-w-[44px] items-center justify-center rounded-full px-3 ${current ? "bg-ink" : done ? "bg-accent" : "border border-line bg-surface"}`}
              >
                {done && !current ? (
                  <Icon name="check" size={16} strokeWidth={3} color={theme.onAccent} />
                ) : (
                  <Text variant="label" style={{ color: current ? theme.onInk : theme.fg }}>
                    {num(i + 1)}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </ScrollView>

        {ae ? <ExerciseCard ae={ae} index={index} total={active.exercises.length} /> : null}

        {/* Prev / next */}
        <View className="flex-row gap-2">
          <Button label={t("mobile.session.prev")} variant="ghost" className="flex-1" disabled={index === 0} onPress={() => goTo(index - 1)} testID="prev-exercise" icon={rtl ? "chevronRight" : "chevronLeft"} />
          <Button label={t("mobile.session.next")} variant="ghost" className="flex-1" disabled={index >= active.exercises.length - 1} onPress={() => goTo(index + 1)} testID="next-exercise" />
        </View>

        {allDone(active) ? (
          <Card className="items-center gap-3">
            <Text variant="body" className="text-center">
              {t("mobile.session.allDone")}
            </Text>
            <Button label={t("session.finishWorkout")} variant="accent" onPress={onFinish} />
          </Card>
        ) : null}
      </ScrollView>

      <RestTimer />
    </>
  );
}

function Stat({ label, value, testID }: { label: string; value: string; testID?: string }) {
  return (
    <View className="flex-1 rounded-2xl border border-line bg-surface px-3 py-3">
      <Text variant="heading" className="text-[18px]" testID={testID} style={{ writingDirection: "ltr" }}>
        {value}
      </Text>
      <Text variant="eyebrow" className="mt-0.5 text-muted" numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function ExerciseCard({ ae, index, total }: { ae: ActiveExercise; index: number; total: number }) {
  const t = useT();
  const num = useNum();
  const exName = useExerciseName();
  const unit = useSessionStore((s) => s.unit);
  const previous = useSessionStore((s) => s.previous[ae.ex.id]);
  const { updateSet, toggleDone, addSet, removeLastSet } = useSessionStore.getState();
  const name = exName(ae.ex.id, ae.ex.name);
  const open = () => router.push({ pathname: "/exercise/[id]", params: { id: ae.ex.id, session: String(index) } });

  return (
    <Card className="gap-4 p-4" testID="exercise-card">
      <View className="flex-row items-center gap-3">
        <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={t("session.howTo")}>
          <ExerciseImage id={ae.ex.id} size={76} live />
        </Pressable>
        <View className="flex-1 gap-0.5">
          <Text variant="eyebrow">{t("mobile.session.exerciseOf", { n: num(index + 1), total: num(total) })}</Text>
          <Text variant="heading" numberOfLines={2} testID="current-exercise">
            {name}
          </Text>
          <Text variant="small" numberOfLines={2}>
            {t("session.meta", { muscle: muscleLabel(ae.ex.focus), equipment: equipmentLabel(ae.ex.equipment), reps: ae.ex.reps, rest: formatRest(ae.ex.rest) })}
          </Text>
        </View>
        <IconButton icon="info" label={t("session.howTo")} tone="plain" onPress={open} />
      </View>

      <View className="gap-1.5">
        <View className="flex-row items-center gap-2 px-1">
          {/* Wide enough for "SÉRIE" and "المجموعة": Android breaks a single word that doesn't fit mid-word. */}
          <Text variant="eyebrow" className="w-11 text-center text-faint" numberOfLines={1}>
            {t("session.set")}
          </Text>
          <Text variant="eyebrow" className="flex-1 text-faint">
            {t("session.previous")}
          </Text>
          <Text variant="eyebrow" className="w-[72px] text-center text-faint">
            {unit}
          </Text>
          <Text variant="eyebrow" className="w-[60px] text-center text-faint">
            {t("session.repsCol")}
          </Text>
          <View className="w-11" />
        </View>
        {ae.sets.map((s, j) => {
          const prev = previous?.[j];
          return (
            <View key={j} className={`flex-row items-center gap-2 rounded-2xl px-1 py-1 ${s.done ? "bg-accent/10" : ""}`} testID={`set-${j}`}>
              <Text variant="label" className="w-11 text-center text-muted">
                {num(j + 1)}
              </Text>
              <Text variant="small" className="flex-1 text-faint" numberOfLines={1} style={{ writingDirection: "ltr" }} testID={`previous-${j}`}>
                {prev ? `${fmtWeight(prev.weightKg, unit)} × ${prev.reps}` : "—"}
              </Text>
              <TextInput
                value={s.weight}
                onChangeText={(v) => updateSet(index, j, { weight: v.replace(/[^0-9.,]/g, "") })}
                placeholder={prev ? fmtWeight(prev.weightKg, unit) : "0"}
                placeholderTextColor={theme.faint}
                keyboardType="decimal-pad"
                selectTextOnFocus
                maxLength={6}
                accessibilityLabel={t("session.weightOf", { n: j + 1 })}
                testID={`weight-${j}`}
                className="h-11 w-[72px] rounded-xl border border-line bg-sunken text-center text-[16px] font-semibold text-fg"
                style={{ writingDirection: "ltr" }}
              />
              <TextInput
                value={s.reps}
                onChangeText={(v) => updateSet(index, j, { reps: v.replace(/\D/g, "") })}
                placeholder={targetReps(ae.ex.reps) || "10"}
                placeholderTextColor={theme.faint}
                keyboardType="number-pad"
                selectTextOnFocus
                maxLength={3}
                accessibilityLabel={t("session.repsOf", { n: j + 1 })}
                testID={`reps-${j}`}
                className="h-11 w-[60px] rounded-xl border border-line bg-sunken text-center text-[16px] font-semibold text-fg"
                style={{ writingDirection: "ltr" }}
              />
              <Pressable
                onPress={() => {
                  // Put the keyboard away so the rest timer is visible, and drop focus so
                  // Android doesn't reopen the keyboard when the app is resumed.
                  Keyboard.dismiss();
                  if (toggleDone(index, j)) feedback.setDone();
                }}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: s.done }}
                accessibilityLabel={s.done ? t("session.undo", { n: j + 1 }) : t("session.complete", { n: j + 1 })}
                testID={`done-${j}`}
                className={`h-11 w-11 items-center justify-center rounded-xl active:opacity-70 ${s.done ? "bg-accent" : "bg-raised"}`}
              >
                <Icon name="check" size={18} strokeWidth={3} color={s.done ? theme.onAccent : theme.faint} />
              </Pressable>
            </View>
          );
        })}
      </View>

      <View className="flex-row gap-2">
        <Button label={t("session.addSet")} icon="plus" variant="quiet" size="sm" className="flex-1" onPress={() => addSet(index)} testID="add-set" />
        {ae.sets.length > 1 ? <IconButton icon="minus" label={t("session.removeLast")} onPress={() => removeLastSet(index)} testID="remove-set" /> : null}
      </View>
    </Card>
  );
}
