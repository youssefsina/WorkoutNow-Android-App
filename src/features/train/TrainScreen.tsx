import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo } from "react";
import { Alert, BackHandler, Pressable, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { Button } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { catalogCounts, exerciseCount, workoutTitle } from "@/core/catalog";
import { estimateMinutes } from "@/core/training";
import { useIsRTL } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { useSessionStore } from "@/stores/session";
import { useTrainStore, type TrainStep } from "@/stores/train";
import { theme } from "@/theme/tokens";
import { EquipmentStep } from "./EquipmentStep";
import { MuscleStep } from "./MuscleStep";
import { WorkoutStep } from "./WorkoutStep";

export function TrainScreen() {
  const t = useT();
  const step = useTrainStore((s) => s.step);
  const equipment = useTrainStore((s) => s.equipment);
  const setStep = useTrainStore((s) => s.setStep);
  const counts = useMemo(() => catalogCounts(equipment), [equipment]);

  // Android back goes to the previous step before leaving the app.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        const s = useTrainStore.getState().step;
        if (s === 0) return false;
        setStep((s - 1) as TrainStep);
        return true;
      });
      return () => sub.remove();
    }, [setStep])
  );

  const titles = [
    [t("train.titles.equipment"), t("train.titles.equipmentSub")],
    [t("train.titles.muscles"), t("train.titles.musclesSub")],
    [t("train.titles.workout"), t("train.titles.workoutSub")],
  ] as const;

  return (
    <Screen testID="screen-train" footer={<TrainFooter />}>
      <ResumeCard />
      <StepHeader step={step} onStep={setStep} title={titles[step][0]} sub={titles[step][1]} />
      {step === 0 ? <EquipmentStep counts={counts.byEquipment} /> : null}
      {step === 1 ? <MuscleStep counts={counts.byMuscle} /> : null}
      {step === 2 ? <WorkoutStep /> : null}
    </Screen>
  );
}

function StepHeader({ step, onStep, title, sub }: { step: TrainStep; onStep: (s: TrainStep) => void; title: string; sub: string }) {
  const t = useT();
  const labels = [t("train.steps.equipment"), t("train.steps.muscles"), t("train.steps.workout")];
  const canReach = (i: number) => {
    const s = useTrainStore.getState();
    if (i === 0) return true;
    if (i === 1) return s.equipment.length > 0;
    return s.equipment.length > 0 && s.muscles.length > 0 && s.workout.length > 0;
  };
  return (
    <View className="gap-3">
      <View className="flex-row gap-2">
        {labels.map((l, i) => (
          <Pressable
            key={l}
            onPress={() => canReach(i) && onStep(i as TrainStep)}
            accessibilityRole="tab"
            accessibilityState={{ selected: i === step }}
            accessibilityLabel={l}
            testID={`step-${i}`}
            className="flex-1 gap-1.5"
          >
            <View className={`h-1 rounded-full ${i <= step ? "bg-accent" : "bg-raised"}`} />
            <Text variant="small" className={i === step ? "font-semibold text-fg" : ""} numberOfLines={1}>
              {l}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text variant="eyebrow">{t("mobile.flow.stepOf", { n: step + 1 })}</Text>
      <Text variant="display">{title}</Text>
      <Text variant="muted">{sub}</Text>
    </View>
  );
}

function ResumeCard() {
  const t = useT();
  const active = useSessionStore((s) => s.active);
  const rtl = useIsRTL();
  if (!active) return null;
  return (
    <Pressable
      onPress={() => router.push("/session")}
      accessibilityRole="button"
      testID="resume-card"
      className="flex-row items-center gap-3 rounded-3xl bg-accent p-4 active:opacity-90"
    >
      <View className="h-10 w-10 items-center justify-center rounded-full bg-on-accent">
        <Icon name="play" size={16} color={theme.accent} fill={theme.accent} />
      </View>
      <View className="flex-1">
        <Text variant="label" className="text-on-accent" numberOfLines={1}>
          {t("train.inProgress", { title: active.title })}
        </Text>
        <Text variant="small" className="text-on-accent/70">
          {t("train.resume")}
        </Text>
      </View>
      <Icon name="chevronRight" size={20} color={theme.onAccent} flip={rtl} />
    </Pressable>
  );
}

function TrainFooter() {
  const t = useT();
  const { step, equipment, muscles, workout, goal, title } = useTrainStore();
  const { setStep, build } = useTrainStore.getState();

  let summary = "";
  let action: { label: string; onPress: () => void; disabled: boolean; testID: string };
  if (step === 0) {
    summary = equipment.length ? t("mobile.flow.matching", { count: exerciseCount(equipment) }) : t("mobile.flow.pickEquipment");
    action = { label: t("common.continue"), onPress: () => setStep(1), disabled: !equipment.length, testID: "next-muscles" };
  } else if (step === 1) {
    summary = muscles.length ? t("train.bar.muscles", { count: muscles.length }) : t("mobile.flow.pickMuscles");
    action = { label: t("train.bar.build"), onPress: () => build(), disabled: !muscles.length, testID: "build" };
  } else {
    const minutes = estimateMinutes(workout);
    summary = workout.length ? `${t("common.exercises", { count: workout.length })} · ${t("train.bar.minutes", { count: minutes })}` : "";
    const start = async () => {
      const go = async () => {
        await useSessionStore.getState().start(title ?? workoutTitle(muscles), goal, workout);
        router.push("/session");
      };
      if (useSessionStore.getState().active) {
        Alert.alert(t("mobile.flow.replaceTitle"), t("mobile.flow.replaceBody"), [
          { text: t("common.cancel"), style: "cancel" },
          { text: t("mobile.flow.replace"), style: "destructive", onPress: () => void go() },
        ]);
      } else await go();
    };
    action = { label: t("train.bar.start"), onPress: () => void start(), disabled: !workout.length, testID: "start-workout" };
  }

  return (
    <View className="flex-row items-center gap-3 border-t border-line bg-bg px-5 py-3">
      <Text variant="small" className="flex-1" numberOfLines={2} testID="footer-summary">
        {summary}
      </Text>
      <Button label={action.label} variant={step === 2 ? "accent" : "primary"} disabled={action.disabled} onPress={action.onPress} testID={action.testID} icon={step === 2 ? "play" : undefined} />
    </View>
  );
}
