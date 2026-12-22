import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo } from "react";
import { BackHandler, useWindowDimensions, View } from "react-native";
import { confirm } from "@/components/Confirm";
import { ResumeCard } from "@/components/ResumeCard";
import { saveFailed } from "@/components/Toast";
import { Button, IconButton } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";
import { MAX_FONT_SCALE, Text } from "@/components/ui/Text";
import { catalogCounts, exerciseCount, workoutTitle } from "@/core/catalog";
import { EQUIPMENT, muscleLabel } from "@/core/muscles";
import { estimateMinutes } from "@/core/training";
import { useT } from "@/hooks/useT";
import { fmtList } from "@/i18n";
import { navigating, once, openScreen } from "@/lib/nav";
import { useProfileStore } from "@/stores/profile";
import { useSessionStore } from "@/stores/session";
import { useTrainStore, type TrainStep } from "@/stores/train";
import { useTheme } from "@/theme/ThemeProvider";
import { shadows } from "@/theme/tokens";
import { EquipmentStep } from "./EquipmentStep";
import { MuscleStep } from "./MuscleStep";
import { StepHeader } from "./StepHeader";
import { TodayCard } from "./TodayCard";
import { WorkoutStep } from "./WorkoutStep";

export function TrainScreen() {
  const t = useT();
  const step = useTrainStore((s) => s.step);
  const active = useSessionStore((s) => s.active);
  const equipment = useTrainStore((s) => s.equipment);
  const title = useTrainStore((s) => s.title);
  const planned = useProfileStore((s) => Boolean(s.profile.plan));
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
    [t("train.titles.equipment"), title ? t("train.titles.thenBuild", { title }) : t("train.titles.equipmentSub")],
    [t("train.titles.muscles"), t("train.titles.musclesSub")],
    [t("train.titles.workout"), t("train.titles.workoutSub")],
  ] as const;

  return (
    <Screen tab page={step} testID="screen-train" footer={<TrainFooter />}>
      {active ? <ResumeCard label={t("train.inProgress", { title: active.title })} onPress={() => openScreen("/session")} testID="resume-card" /> : null}
      <TodayCard />
      <View className="gap-6 pb-2 pt-2">
        {/* Names the loaded split day: it can be another one than the card's. */}
        {planned && !title ? null : <Tagline label={title ? t("train.splitDay", { title }) : t("train.pill")} />}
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

function Tagline({ label }: { label: string }) {
  const theme = useTheme();
  return (
    <View className="flex-row items-center gap-2 self-center rounded-full border border-line bg-surface/60 px-3.5 py-1.5">
      <View className="h-1.5 w-1.5 rounded-full bg-accent-strong" style={{ boxShadow: `0px 0px 8px 0px ${theme.accentStrong}` }} />
      <Text weight="500" variant="small">
        {label}
      </Text>
    </View>
  );
}

function TrainFooter() {
  const t = useT();
  const { step, equipment, muscles, workout, goal, title } = useTrainStore();
  const { setStep, build } = useTrainStore.getState();
  const theme = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const narrow = width < 360; // leave room for the summary
  const crowded = width / Math.min(fontScale, MAX_FONT_SCALE) < 270; // no room for it at all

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
    summary = workout.length ? [t("train.bar.minutes", { count: estimateMinutes(workout) }), ...(narrow ? [] : [t("common.sets", { count: sets })])].join(" · ") : "";
    const go = () =>
      once(async () => {
        await useSessionStore.getState().start(title ?? workoutTitle(muscles), goal, workout);
        router.push("/session");
      }).catch(saveFailed);
    const start = () => {
      // The second half of a double tap: the workout it would replace is the one that just started.
      if (navigating()) return;
      if (useSessionStore.getState().active) {
        confirm({ title: t("mobile.flow.replaceTitle"), body: t("mobile.flow.replaceBody"), action: t("mobile.flow.replace"), danger: true, onConfirm: () => void go() });
      } else void go();
    };
    action = { label: t("train.bar.start"), onPress: start, disabled: !workout.length, testID: "start-workout" };
  }

  return (
    <View className="w-full max-w-[576px] flex-row items-center gap-1 self-center rounded-full border border-line p-1.5" style={{ backgroundColor: theme.surface, boxShadow: shadows(theme).lift }}>
      <IconButton icon="arrowLeft" label={t("common.back")} tone="plain" size={44} iconSize={18} disabled={step === 0} onPress={() => setStep((step - 1) as TrainStep)} testID="step-back" />
      <Text weight="400" variant="label" className="flex-1 text-muted" numberOfLines={2} testID="footer-summary">
        {crowded ? "" : summary}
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
