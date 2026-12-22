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
import { ltr } from "@/i18n/bidi";
import { openScreen } from "@/lib/nav";
import { fmtList } from "@/i18n";
import { useLogStore } from "@/stores/log";
import { MAX_COUNT, MIN_COUNT, useTrainStore } from "@/stores/train";
import { useTheme } from "@/theme/ThemeProvider";
import { shadows } from "@/theme/tokens";

export function WorkoutStep() {
  const t = useT();
  const theme = useTheme();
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
      <View className="flex-row flex-wrap items-center gap-2">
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
                hitSlop={{ top: 8, bottom: 8 }}
                testID={`goal-${g.key}`}
                className={`items-center rounded-full px-3.5 py-1.5 ${on ? "bg-surface" : "bg-raised"}`}
                style={on ? { boxShadow: shadows(theme).card } : undefined}
              >
                <Text variant="label" className={on ? "text-fg" : "text-muted"} style={{ fontSize: 13 }}>
                  {g.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View className="flex-row items-center rounded-full bg-raised p-1">
          <IconButton icon="minus" label={t("train.fewer")} tone="muted" size={32} iconSize={14} disabled={count <= MIN_COUNT} onPress={() => setCount(count - 1)} testID="count-minus" />
          <Text variant="label" tabular className="min-w-[78px] text-center" style={{ fontSize: 13 }} testID="count-label">
            {t("common.exercises", { count })}
          </Text>
          <IconButton icon="plus" label={t("train.more")} tone="muted" size={32} iconSize={14} disabled={count >= MAX_COUNT} onPress={() => setCount(count + 1)} testID="count-plus" />
        </View>
        <Button label={t("train.shuffle")} icon="refresh" variant="bare" size="sm" onPress={() => build()} testID="shuffle" />
      </View>
      <Text variant="small">{GOALS.find((g) => g.key === goal)?.blurb}</Text>

      {missing.length > 0 ? (
        <View className="flex-row items-start gap-2.5 rounded-2xl border border-z4/25 bg-z4/10 px-4 py-3">
          <Icon name="alert" size={16} color="z4Strong" />
          <Text variant="small" className="flex-1 text-fg">
            {t("train.missing", { count: missing.length, muscles: fmtList(missing.map(muscleLabel)) })}
          </Text>
        </View>
      ) : null}

      {workout.length === 0 ? (
        <Card className="items-center gap-4 py-10">
          <Text variant="lead" className="text-center">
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
                onOpen={() => openScreen({ pathname: "/exercise/[id]", params: { id: ex.id, slot: String(i) } })}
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
    <View className="flex-row items-center gap-3 rounded-3xl border border-line bg-surface/80 p-2.5 pe-3" testID={`workout-row-${p.index}`}>
      <Pressable onPress={p.onOpen} accessibilityRole="button" accessibilityLabel={t("train.open", { name: p.name })} className="flex-1 flex-row items-center gap-3 active:opacity-80">
        <View>
          <ExerciseImage id={p.ex.id} size={76} />
          <View className="rounded-full bg-scrim/60 px-1.5" style={{ position: "absolute", top: 6, start: 6 }}>
            <Text weight="600" variant="small" tabular className="text-on-photo" style={{ fontSize: 10 }}>
              {p.number}
            </Text>
          </View>
        </View>
        <View className="flex-1 gap-0.5">
          <View className="flex-row items-center gap-1.5">
            <Text weight="500" variant="body" className="flex-shrink" numberOfLines={2}>
              {p.name}
            </Text>
            {p.favorite ? <Icon name="heart" size={12} color="ember" filled /> : null}
          </View>
          <Text variant="small" numberOfLines={1}>
            {p.meta}
          </Text>
          <View className="mt-1 flex-row items-center gap-2">
            <Text weight="600" variant="label" tabular style={{ fontSize: 13 }}>
              {ltr(`${p.ex.sets} × ${p.ex.reps}`)}
            </Text>
            <View className="h-1 w-1 rounded-full bg-faint" />
            <Text weight="400" variant="label" className="flex-shrink text-muted" numberOfLines={1} style={{ fontSize: 13 }}>
              {p.restLabel}
            </Text>
          </View>
        </View>
      </Pressable>
      <View className="gap-1">
        <IconButton icon="repeat" label={t("train.swapExercise")} tone="muted" size={36} iconSize={16} onPress={p.onSwap} testID={`swap-${p.index}`} />
        <IconButton icon="x" label={t("train.removeExercise")} tone="muted" size={36} iconSize={16} onPress={p.onRemove} testID={`remove-${p.index}`} />
      </View>
    </View>
  );
}
