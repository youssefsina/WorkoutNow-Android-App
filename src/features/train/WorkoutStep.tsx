import { router } from "expo-router";
import { Pressable, View } from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";
import { ExerciseImage } from "@/components/ExerciseImage";
import { Icon } from "@/components/icons/Icon";
import { toast } from "@/components/Toast";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { equipmentLabel, muscleLabel } from "@/core/muscles";
import { GOALS, formatRest } from "@/core/training";
import type { PlannedExercise } from "@/core/types";
import { useExerciseName, useNum } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { fmtList } from "@/i18n";
import { useLogStore } from "@/stores/log";
import { MAX_COUNT, MIN_COUNT, useTrainStore } from "@/stores/train";
import { theme } from "@/theme/tokens";

export function WorkoutStep() {
  const t = useT();
  const num = useNum();
  const exName = useExerciseName();
  const { workout, goal, count, missing, error } = useTrainStore();
  const { setGoal, setCount, build, swap, removeAt } = useTrainStore.getState();
  const favorites = useLogStore((s) => s.favorites);

  const doSwap = (i: number) => {
    if (swap(i)) {
      const ex = useTrainStore.getState().workout[i];
      toast(t("mobile.flow.swapped", { name: exName(ex.id, ex.name) }));
    } else toast(t("train.noOther"));
  };

  return (
    <View className="gap-4">
      {/* Goal */}
      <View className="flex-row rounded-full bg-raised p-1" accessibilityRole="radiogroup">
        {GOALS.map((g) => {
          const on = goal === g.key;
          return (
            <Pressable
              key={g.key}
              onPress={() => !on && setGoal(g.key)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityHint={g.blurb}
              testID={`goal-${g.key}`}
              className={`flex-1 items-center rounded-full py-2.5 ${on ? "bg-surface" : ""}`}
            >
              <Text variant="label" style={{ color: on ? theme.fg : theme.muted }}>
                {g.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text variant="small" className="-mt-2 text-center">
        {GOALS.find((g) => g.key === goal)?.blurb}
      </Text>

      {/* Count + shuffle */}
      <View className="flex-row items-center gap-2">
        <View className="flex-1 flex-row items-center justify-between rounded-full bg-raised p-1">
          <IconButton icon="minus" label={t("train.fewer")} tone="plain" size={36} disabled={count <= MIN_COUNT} onPress={() => setCount(count - 1)} testID="count-minus" />
          <Text variant="label" testID="count-label">
            {t("common.exercises", { count })}
          </Text>
          <IconButton icon="plus" label={t("train.more")} tone="plain" size={36} disabled={count >= MAX_COUNT} onPress={() => setCount(count + 1)} testID="count-plus" />
        </View>
        <Button label={t("train.shuffle")} icon="shuffle" variant="quiet" size="sm" className="h-11" onPress={() => build()} testID="shuffle" />
      </View>

      {missing.length > 0 ? (
        <View className="flex-row items-start gap-2.5 rounded-2xl border border-z4/25 bg-z4/10 px-4 py-3">
          <Icon name="alert" size={16} color={theme.z4} />
          <Text variant="small" className="flex-1 text-fg">
            {t("train.missing", { count: missing.length, muscles: fmtList(missing.map(muscleLabel)) })}
          </Text>
        </View>
      ) : null}

      {workout.length === 0 ? (
        <Card className="items-center gap-4 py-10">
          <Text variant="muted" className="text-center">
            {error ?? t("train.empty")}
          </Text>
          <Button label={error ? t("common.tryAgain") : t("train.generate")} variant="accent" onPress={() => build()} testID="generate" />
        </Card>
      ) : (
        <View className="gap-2.5">
          {workout.map((ex, i) => (
            <Animated.View key={ex.id} entering={FadeIn.duration(220)} exiting={FadeOut.duration(160)} layout={LinearTransition.duration(220)}>
              <ExerciseRow
                index={i}
                ex={ex}
                name={exName(ex.id, ex.name)}
                favorite={favorites.some((f) => f.id === ex.id)}
                restLabel={t("train.restAfter", { rest: formatRest(ex.rest) })}
                meta={`${muscleLabel(ex.focus)} · ${equipmentLabel(ex.equipment)}`}
                number={num(i + 1, { minimumIntegerDigits: 2 })}
                onOpen={() => router.push({ pathname: "/exercise/[id]", params: { id: ex.id, slot: String(i) } })}
                onSwap={() => doSwap(i)}
                onRemove={() => {
                  removeAt(i);
                  toast(t("train.removed", { name: exName(ex.id, ex.name) }));
                }}
              />
            </Animated.View>
          ))}
        </View>
      )}
    </View>
  );
}

function ExerciseRow(p: {
  index: number;
  ex: PlannedExercise;
  name: string;
  favorite: boolean;
  meta: string;
  restLabel: string;
  number: string;
  onOpen: () => void;
  onSwap: () => void;
  onRemove: () => void;
}) {
  const t = useT();
  return (
    <View className="flex-row items-center gap-3 rounded-3xl border border-line bg-surface p-2.5" testID={`workout-row-${p.index}`}>
      <Pressable onPress={p.onOpen} accessibilityRole="button" accessibilityLabel={t("train.open", { name: p.name })} className="flex-1 flex-row items-center gap-3 active:opacity-80">
        <View>
          <ExerciseImage id={p.ex.id} size={72} />
          <View className="absolute left-1.5 top-1.5 rounded-full bg-black/60 px-1.5 py-0.5">
            <Text variant="small" className="text-[10px] font-semibold text-white">
              {p.number}
            </Text>
          </View>
        </View>
        <View className="flex-1 gap-0.5">
          <View className="flex-row items-center gap-1.5">
            <Text variant="heading" className="flex-shrink text-[15px]" numberOfLines={2}>
              {p.name}
            </Text>
            {p.favorite ? <Icon name="heart" size={12} color={theme.ember} fill={theme.ember} /> : null}
          </View>
          <Text variant="small" numberOfLines={1}>
            {p.meta}
          </Text>
          <Text variant="small" className="mt-1 text-fg">
            <Text variant="label">{`${p.ex.sets} × ${p.ex.reps}`}</Text>
            {`  ·  ${p.restLabel}`}
          </Text>
        </View>
      </Pressable>
      <View className="gap-1">
        <IconButton icon="repeat" label={t("train.swapExercise")} tone="plain" size={36} onPress={p.onSwap} testID={`swap-${p.index}`} />
        <IconButton icon="x" label={t("train.removeExercise")} tone="plain" size={36} onPress={p.onRemove} testID={`remove-${p.index}`} />
      </View>
    </View>
  );
}
