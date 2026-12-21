import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo } from "react";
import { Alert, BackHandler, Pressable, useWindowDimensions, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { Button, IconButton } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { catalogCounts, exerciseCount, workoutTitle } from "@/core/catalog";
import { EQUIPMENT, muscleLabel } from "@/core/muscles";
import { estimateMinutes } from "@/core/training";
import { useIsRTL } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { fmtList } from "@/i18n";
import { useSessionStore } from "@/stores/session";
import { useTrainStore, type TrainStep } from "@/stores/train";
import { useTheme } from "@/theme/ThemeProvider";
import { shadows } from "@/theme/tokens";
import { EquipmentStep } from "./EquipmentStep";
import { MuscleStep } from "./MuscleStep";
import { StepHeader } from "./StepHeader";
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
    <Screen tab page={step} testID="screen-train" footer={<TrainFooter />}>
      <ResumeCard />
      <View className="gap-6 pb-2 pt-2">
        <Tagline />
        <Steps />
      </View>
      <View className="gap-1.5">
        <Text variant="display">{titles[step][0]}</Text>
        <Text variant="lead">{titles[step][1]}</Text>
      </View>
      {step === 0 ? <EquipmentStep counts={counts.byEquipment} /> : null}
      {step === 1 ? <MuscleStep counts={counts.byMuscle} /> : null}
      {step === 2 ? <WorkoutStep /> : null}
    </Screen>
  );
}

function Steps() {
  const t = useT();
  const { step, equipment, muscles, workout, setStep } = useTrainStore();
  const summaries = [
    fmtList(EQUIPMENT.filter((e) => equipment.includes(e.key)).map((e) => e.label)),
    fmtList(muscles.map(muscleLabel)),
    workout.length ? t("train.summary", { exercises: t("common.exercises", { count: workout.length }), minutes: estimateMinutes(workout) }) : "",
  ];
  const canReach = (i: number) => i === 0 || (equipment.length > 0 && (i === 1 || (muscles.length > 0 && workout.length > 0)));
  return <StepHeader step={step} summaries={summaries} canReach={canReach} onStep={setStep} />;
}

function Tagline() {
  const t = useT();
  const theme = useTheme();
  return (
    <View className="flex-row items-center gap-2 self-center rounded-full border border-line bg-surface/60 px-3.5 py-1.5">
      <View className="h-1.5 w-1.5 rounded-full bg-accent" style={{ boxShadow: `0px 0px 8px 0px ${theme.accent}` }} />
      <Text weight="500" variant="small">
        {t("train.pill")}
      </Text>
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
      className="min-h-[48px] flex-row items-center gap-3 rounded-2xl bg-accent px-4 py-3 active:opacity-90"
    >
      <View className="h-2.5 w-2.5 rounded-full bg-on-accent" />
      <Text variant="label" className="flex-1 text-on-accent" numberOfLines={1}>
        {t("train.inProgress", { title: active.title })}
      </Text>
      <Text weight="600" variant="label" className="text-on-accent">
        {t("train.resume")}
      </Text>
      <Icon name="arrowRight" size={15} color="onAccent" flip={rtl} />
    </Pressable>
  );
}

function TrainFooter() {
  const t = useT();
  const { step, equipment, muscles, workout, goal, title } = useTrainStore();
  const { setStep, build } = useTrainStore.getState();
  const theme = useTheme();
  const narrow = useWindowDimensions().width < 360; // leave room for the summary

  let summary = "";
  let action: { label: string; onPress: () => void; disabled: boolean; testID: string };
  if (step === 0) {
    summary = equipment.length ? t("mobile.flow.matching", { count: exerciseCount(equipment) }) : t("train.bar.selectEquipment");
    action = { label: t("common.continue"), onPress: () => setStep(1), disabled: !equipment.length, testID: "next-muscles" };
  } else if (step === 1) {
    summary = muscles.length ? t("train.bar.muscles", { count: muscles.length }) : t("train.bar.selectMuscles");
    action = { label: t("train.bar.build"), onPress: () => build(), disabled: !muscles.length, testID: "build" };
  } else {
    const sets = workout.reduce((n, e) => n + e.sets, 0);
    summary = workout.length ? `${t("train.bar.minutes", { count: estimateMinutes(workout) })} · ${t("common.sets", { count: sets })}` : "";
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
    <View className="w-full max-w-[576px] flex-row items-center gap-1 self-center rounded-full border border-line p-1.5" style={{ backgroundColor: theme.surface, boxShadow: shadows(theme).lift }}>
      <IconButton icon="arrowLeft" label={t("common.back")} tone="plain" size={44} iconSize={18} disabled={step === 0} onPress={() => setStep((step - 1) as TrainStep)} testID="step-back" />
      <Text weight="400" variant="label" className="flex-1 text-muted" numberOfLines={2} testID="footer-summary">
        {summary}
      </Text>
      <Button
        label={action.label}
        variant={step === 2 ? "accent" : "primary"}
        disabled={action.disabled}
        onPress={action.onPress}
        testID={action.testID}
        size={narrow ? "sm" : "md"}
        icon={step === 2 && !narrow ? "play" : undefined}
        iconEnd={step === 2 || narrow ? undefined : "arrowRight"}
      />
    </View>
  );
}
