import { useKeepAwake } from "expo-keep-awake";
import { useEffect, useRef, useState } from "react";
import { useNow } from "@/hooks/useNow";
import { Keyboard, KeyboardAvoidingView, Pressable, ScrollView, TextInput, useWindowDimensions, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ExerciseImage } from "@/components/ExerciseImage";
import { Icon } from "@/components/icons/Icon";
import { Button, IconButton, Progress } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Glow } from "@/components/ui/Glow";
import { Stat } from "@/components/ui/Stat";
import { Text, MAX_FONT_SCALE, textStyle } from "@/components/ui/Text";
import { equipmentLabel, muscleLabel } from "@/core/muscles";
import { formatClock, formatRest } from "@/core/training";
import { allDone, exerciseDone, fromKg, sessionStats, targetReps, type ActiveExercise } from "@/core/workoutSession";
import { useExerciseName, useIsRTL, useNum } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { ltr } from "@/i18n/bidi";
import { westernDigits } from "@/i18n/digits";
import { closeScreen, openScreen } from "@/lib/nav";
import { useSessionStore } from "@/stores/session";
import { useTheme } from "@/theme/ThemeProvider";
import { alpha, shadows } from "@/theme/tokens";
import { feedback } from "./feedback";
import { FinishSheet } from "./FinishSheet";
import { RestTimer } from "./RestTimer";

export function SessionScreen() {
  const t = useT();
  const active = useSessionStore((s) => s.active);
  const [finishing, setFinishing] = useState(false);
  const rtl = useIsRTL();
  const finish = () => {
    // It would cover the sheet, and take the first press of the back button.
    Keyboard.dismiss();
    setFinishing(true);
  };

  if (!active && !finishing) {
    return (
      <View className="flex-1 items-center justify-center gap-3 bg-bg px-8" style={{ direction: rtl ? "rtl" : "ltr" }} testID="session-empty">
        <Text variant="title" className="text-center">
          {t("session.none")}
        </Text>
        <Text variant="lead" className="text-center">
          {t("session.noneSub")}
        </Text>
        <Button label={t("session.build")} variant="accent" className="mt-4" onPress={() => closeScreen("/")} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-bg" style={{ direction: rtl ? "rtl" : "ltr" }} testID="screen-session">
      <KeepAwake />
      {active ? <SessionBody onFinish={finish} /> : <View className="flex-1" />}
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
  const active = useSessionStore((s) => s.active)!;
  const unit = useSessionStore((s) => s.unit);
  const restUntil = useSessionStore((s) => s.restUntil);
  const { goTo, setUnit } = useSessionStore.getState();
  const now = useNow();
  const stats = sessionStats(active);
  const index = Math.min(active.current, active.exercises.length - 1);
  const ae = active.exercises[index];
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    // A focused input would otherwise keep its cursor while its row switches to the next
    // exercise's data.
    Keyboard.dismiss();
    scroll.current?.scrollTo({ y: 0, animated: true });
  }, [index]);

  return (
    <>
      <View className="overflow-hidden" style={{ paddingTop: insets.top }}>
        <Glow />
        <View className="absolute inset-0 bg-bg/70" />
        <View className="h-16 flex-row items-center gap-3 px-4">
          <IconButton icon="chevronDown" label={t("session.minimise")} onPress={() => closeScreen("/")} testID="minimise" />
          <View className="flex-1 items-center">
            <Text variant="label" className="text-center" numberOfLines={1}>
              {active.title}
            </Text>
            <Text variant="heading" tabular className="text-center" testID="elapsed">
              {formatClock((now - active.startedAt) / 1000)}
            </Text>
          </View>
          <Button label={t("session.finish")} variant="accent" size="sm" onPress={onFinish} testID="finish" />
        </View>
        <Progress value={stats.total ? stats.done / stats.total : 0} />
      </View>

      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + (restUntil ? 132 : 32), gap: 16 }}>
        <Glow offset={insets.top + 67} />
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
            <Text variant="stat" style={{ writingDirection: "ltr" }}>
              <Text variant="stat" className={unit === "kg" ? "text-fg" : "text-faint"}>
                kg
              </Text>
              <Text variant="stat" className="text-faint">
                {" / "}
              </Text>
              <Text variant="stat" className={unit === "lb" ? "text-fg" : "text-faint"}>
                lb
              </Text>
            </Text>
            <Text variant="eyebrow" className="mt-0.5" numberOfLines={1}>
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
                className={`h-11 min-w-[44px] items-center justify-center rounded-full px-3 border ${current ? "border-ink bg-ink" : done ? "border-accent bg-accent" : "border-line bg-surface"}`}
              >
                {done && !current ? (
                  <Icon name="check" size={16} strokeWidth={3} color="onAccent" />
                ) : (
                  <Text variant="label" tabular className={current ? "text-on-ink" : "text-muted"}>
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
          <Button label={t("mobile.session.prev")} variant="ghost" className="flex-1" disabled={index === 0} onPress={() => goTo(index - 1)} testID="prev-exercise" icon="chevronLeft" />
          <Button label={t("mobile.session.next")} variant="ghost" className="flex-1" disabled={index >= active.exercises.length - 1} onPress={() => goTo(index + 1)} testID="next-exercise" iconEnd="chevronRight" />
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

/** Column headings: one word each, shrunk rather than cut short. */
const oneLine = { numberOfLines: 1, maxFontSizeMultiplier: 1.1, adjustsFontSizeToFit: true, minimumFontScale: 0.7 } as const;

function ExerciseCard({ ae, index, total }: { ae: ActiveExercise; index: number; total: number }) {
  const t = useT();
  const num = useNum();
  const exName = useExerciseName();
  const theme = useTheme();
  // On small phones the columns tighten so that "Previous" stays readable.
  const compact = useWindowDimensions().width < 360;
  const col = compact ? { gap: 4, set: 34, weight: 60, reps: 50 } : { gap: 8, set: 44, weight: 72, reps: 60 };
  const rtl = useIsRTL();
  const input = { ...textStyle("body", rtl, "500"), lineHeight: undefined, fontSize: 16, color: theme.fg, writingDirection: "ltr" as const, paddingVertical: 0 };
  const unit = useSessionStore((s) => s.unit);
  const previous = useSessionStore((s) => s.previous[ae.ex.id]);
  const { updateSet, toggleDone, addSet, removeLastSet } = useSessionStore.getState();
  const name = exName(ae.ex.id, ae.ex.name);
  const open = () => openScreen({ pathname: "/exercise/[id]", params: { id: ae.ex.id, session: String(index) } });

  return (
    <Card className="gap-4 p-3" style={{ borderColor: alpha(theme.accentStrong, 0.5), boxShadow: shadows(theme).glow }} testID="exercise-card">
      <View className="flex-row items-center gap-3">
        <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={t("session.howTo")}>
          <ExerciseImage id={ae.ex.id} size={64} live />
        </Pressable>
        <View className="flex-1 gap-0.5">
          <Text variant="eyebrow">{t("mobile.session.exerciseOf", { n: num(index + 1), total: num(total) })}</Text>
          <Text weight="500" variant="body" numberOfLines={2} style={{ fontSize: 16 }} testID="current-exercise">
            {name}
          </Text>
          <Text variant="small">
            {t("session.meta", { muscle: muscleLabel(ae.ex.focus), equipment: equipmentLabel(ae.ex.equipment), reps: ae.ex.reps, rest: formatRest(ae.ex.rest) })}
          </Text>
        </View>
        <IconButton icon="info" label={t("session.howTo")} tone="muted" onPress={open} />
      </View>

      <View className="gap-1.5">
        <View className="flex-row items-center px-1" style={{ gap: col.gap }}>
          {/* Wide enough for "SÉRIE" and "المجموعة": Android breaks a single word that doesn't fit mid-word. */}
          <Text variant="eyebrow" className="text-center text-faint" {...oneLine} style={{ width: col.set, fontSize: 10, letterSpacing: compact || rtl ? 0 : 1.5 }}>
            {t("session.set")}
          </Text>
          <Text variant="eyebrow" className="flex-1 text-faint" {...oneLine} style={{ fontSize: 10, letterSpacing: compact || rtl ? 0 : 1.5 }}>
            {t("session.previous")}
          </Text>
          <Text variant="eyebrow" className="text-center text-faint" {...oneLine} style={{ width: col.weight, fontSize: 10 }}>
            {unit}
          </Text>
          <Text variant="eyebrow" className="text-center text-faint" {...oneLine} style={{ width: col.reps, fontSize: 10 }}>
            {t("session.repsCol")}
          </Text>
          <View className="w-11" />
        </View>
        {ae.sets.map((s, j) => {
          const prev = previous?.[j];
          const weight = prev && num(fromKg(prev.weightKg, unit), { maximumFractionDigits: 1 });
          return (
            <View key={j} className={`flex-row items-center rounded-2xl px-1 py-1 ${s.done ? "bg-accent/10" : ""}`} style={{ gap: col.gap }} testID={`set-${j}`}>
              <Text variant="label" tabular className="text-center text-muted" style={{ width: col.set }}>
                {num(j + 1)}
              </Text>
              {/* On a narrow phone the reps go to a second line instead of being cut off. */}
              <Text variant="small" className="flex-1 text-faint" numberOfLines={2} testID={`previous-${j}`}>
                {weight ? ltr(`${weight} ×\u00a0${num(prev!.reps)}`) : "—"}
              </Text>
              <TextInput
                value={s.weight}
                onChangeText={(v) => updateSet(index, j, { weight: westernDigits(v).replace(/[^0-9.,]/g, "") })}
                placeholder={weight || "0"}
                placeholderTextColor={theme.faint}
                keyboardType="decimal-pad"
                selectTextOnFocus
                maxLength={6}
                accessibilityLabel={t("session.weightOf", { n: j + 1 })}
                testID={`weight-${j}`}
                className="h-11 rounded-xl border border-line bg-sunken text-center"
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                style={[input, { width: col.weight }]}
              />
              <TextInput
                value={s.reps}
                onChangeText={(v) => updateSet(index, j, { reps: westernDigits(v).replace(/\D/g, "") })}
                placeholder={targetReps(ae.ex.reps) || "10"}
                placeholderTextColor={theme.faint}
                keyboardType="number-pad"
                selectTextOnFocus
                maxLength={3}
                accessibilityLabel={t("session.repsOf", { n: j + 1 })}
                testID={`reps-${j}`}
                className="h-11 rounded-xl border border-line bg-sunken text-center"
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                style={[input, { width: col.reps }]}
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
                <Icon name="check" size={18} strokeWidth={3} color={s.done ? "onAccent" : "faint"} />
              </Pressable>
            </View>
          );
        })}
      </View>

      <View className="flex-row gap-2">
        <Button label={t("session.addSet")} icon="plus" variant="bare" size="sm" className="flex-1" onPress={() => addSet(index)} testID="add-set" />
        {ae.sets.length > 1 ? <IconButton icon="minus" tone="muted" label={t("session.removeLast")} onPress={() => removeLastSet(index)} testID="remove-set" /> : null}
      </View>
    </Card>
  );
}
