import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { ExerciseImage } from "@/components/ExerciseImage";
import { Icon } from "@/components/icons/Icon";
import { saveFailed, toast } from "@/components/Toast";
import { Button, IconButton, Tag } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import type { ExerciseRecord } from "@/core/generator";
import { equipmentLabel, muscleLabel } from "@/core/muscles";
import { formatRest } from "@/core/training";
import type { PlannedExercise } from "@/core/types";
import { englishName } from "@/data/exerciseText";
import { repos } from "@/db";
import { useExerciseName, useLocale } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { closeScreen, openScreen } from "@/lib/nav";
import { useLogStore } from "@/stores/log";
import { useSessionStore } from "@/stores/session";
import { useTrainStore } from "@/stores/train";
import { useTheme } from "@/theme/ThemeProvider";

type Load = { state: "loading" } | { state: "ready"; ex: ExerciseRecord } | { state: "missing" } | { state: "error" };

/**
 * Exercise detail. `slot` = index in the Train workout (enables alternatives and swapping);
 * `session` = index in the running workout (shows that prescription).
 */
export function ExerciseScreen() {
  const t = useT();
  const theme = useTheme();
  const locale = useLocale();
  const exName = useExerciseName();
  const params = useLocalSearchParams<{ id: string; slot?: string; session?: string }>();
  const id = String(params.id);
  const slot = params.slot !== undefined ? Number(params.slot) : null;
  const sessionIndex = params.session !== undefined ? Number(params.session) : null;

  // The result is keyed by request, so a new id, language or retry shows "loading" until it lands.
  const [attempt, setAttempt] = useState(0);
  const key = `${id}|${locale}|${attempt}`;
  const [result, setResult] = useState<{ key: string; load: Load } | null>(null);
  const load: Load = result?.key === key ? result.load : { state: "loading" };
  useEffect(() => {
    let alive = true;
    repos()
      .exercises.get(id, locale)
      .then((ex) => alive && setResult({ key, load: ex ? { state: "ready", ex } : { state: "missing" } }))
      .catch((e: unknown) => {
        console.warn("The exercise could not be read", e);
        if (alive) setResult({ key, load: { state: "error" } });
      });
    return () => {
      alive = false;
    };
  }, [id, locale, key]);

  const planned: PlannedExercise | undefined = useTrainStore((s) => (slot !== null ? s.workout[slot] : undefined));
  const sessionEx = useSessionStore((s) => (sessionIndex !== null ? s.active?.exercises[sessionIndex]?.ex : undefined));
  const prescription = sessionEx ?? planned;

  const favorite = useLogStore((s) => s.favorites.some((f) => f.id === id));
  const toggleFavorite = useLogStore((s) => s.toggleFavorite);

  const alternatives = useMemo(() => (slot !== null && planned?.id === id ? useTrainStore.getState().alternatives(slot) : []), [slot, planned, id]);

  const close = () => closeScreen("/");

  return (
    <Screen testID="screen-exercise">
      <View className="flex-row items-center justify-between">
        <IconButton icon="chevronDown" label={t("common.close")} onPress={close} testID="exercise-close" />
        {load.state === "ready" ? (
          <Pressable
            onPress={() => toggleFavorite({ id, name: englishName(id), ...(planned?.focus ? { focus: planned.focus } : {}) }).catch(saveFailed)}
            accessibilityRole="button"
            accessibilityState={{ selected: favorite }}
            testID="favorite"
            className={`flex-row items-center gap-2 rounded-full border px-4 py-2.5 ${favorite ? "border-transparent bg-ember/15" : "border-line"}`}
          >
            <Icon name="heart" size={14} color={favorite ? "ember" : "muted"} filled={favorite} />
            <Text variant="label" className={favorite ? "text-ember-strong" : "text-muted"} style={{ fontSize: 13 }}>
              {favorite ? t("exercise.saved") : t("exercise.save")}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {load.state === "loading" ? (
        <View className="items-center py-20">
          <ActivityIndicator color={theme.accentStrong} />
        </View>
      ) : load.state === "missing" ? (
        <Card className="items-center py-10">
          <Text variant="lead" className="text-center">
            {t("mobile.exercise.notFound")}
          </Text>
        </Card>
      ) : load.state === "error" ? (
        <Card className="items-center gap-4 py-10">
          <Text variant="lead" className="text-center">
            {t("mobile.error.load")}
          </Text>
          <Button label={t("common.tryAgain")} onPress={() => setAttempt((a) => a + 1)} />
        </Card>
      ) : (
        <>
          <ExerciseImage id={id} size="fill" live rounded={28} testID="exercise-image" />
          <Text variant="small" className="-mt-2 text-center text-faint">
            {t("mobile.exercise.photosOffline")}
          </Text>

          <View className="gap-2">
            <Text variant="title" testID="exercise-name">
              {load.ex.name}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {[equipmentLabel(load.ex.equipment), t(`mechanic.${load.ex.mechanic}`), t(`level.${load.ex.level}`)].map((x) => (
                <Tag key={x} label={x} />
              ))}
            </View>
          </View>

          {prescription ? (
            <Card className="gap-3">
              <View className="flex-row">
                {[
                  [t("exercise.sets"), String(prescription.sets)],
                  [t("exercise.reps"), prescription.reps],
                  [t("exercise.rest"), formatRest(prescription.rest)],
                ].map(([k, v]) => (
                  <View key={k} className="flex-1 items-center">
                    <Text variant="stat" tabular>{v}</Text>
                    <Text variant="eyebrow" className="mt-0.5">
                      {k}
                    </Text>
                  </View>
                ))}
              </View>
              <Text variant="small">{t("exercise.rir", { rir: prescription.rir })}</Text>
            </Card>
          ) : null}

          <Card className="gap-2">
            <Text variant="eyebrow">
              {t("exercise.primary")}
            </Text>
            <Text variant="body">{load.ex.primary.map(muscleLabel).join(" · ")}</Text>
            {load.ex.secondary.length ? (
              <>
                <Text variant="eyebrow" className="mt-2">
                  {t("exercise.secondary")}
                </Text>
                <Text variant="body">{load.ex.secondary.map(muscleLabel).join(" · ")}</Text>
              </>
            ) : null}
          </Card>

          {load.ex.instructions.length ? (
            <View className="gap-3">
              <Text variant="heading">{t("exercise.how")}</Text>
              {load.ex.instructions.map((step, i) => (
                <View key={i} className="flex-row gap-3">
                  <View className="h-6 w-6 items-center justify-center rounded-full bg-raised">
                    <Text weight="600" variant="small" tabular>{i + 1}</Text>
                  </View>
                  <Text variant="body" className="flex-1">
                    {step}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {slot !== null && planned?.id === id ? (
            <View className="gap-3" testID="alternatives">
              <Text variant="heading">{t("exercise.alternatives")}</Text>
              {alternatives.length === 0 ? (
                <Text variant="lead">{t("exercise.noAlternatives")}</Text>
              ) : (
                alternatives.map((alt) => (
                  <View key={alt.id} className="flex-row items-center gap-3 rounded-3xl border border-line bg-surface p-2.5">
                    <Pressable
                      className="flex-1 flex-row items-center gap-3 active:opacity-80"
                      onPress={() => openScreen({ pathname: "/exercise/[id]", params: { id: alt.id } })}
                      accessibilityRole="button"
                      accessibilityLabel={t("train.open", { name: exName(alt.id, alt.name) })}
                    >
                      <ExerciseImage id={alt.id} size={56} rounded={14} />
                      <View className="flex-1">
                        <Text variant="label" numberOfLines={2}>
                          {exName(alt.id, alt.name)}
                        </Text>
                        <Text variant="small" numberOfLines={1}>
                          {`${equipmentLabel(alt.equipment)} · ${t(`mechanic.${alt.mechanic}`)}`}
                        </Text>
                      </View>
                    </Pressable>
                    <Button
                      label={t("mobile.exercise.useThis")}
                      size="sm"
                      variant="quiet"
                      testID={`use-${alt.id}`}
                      onPress={() => {
                        useTrainStore.getState().replaceAt(slot, alt);
                        toast(t("mobile.flow.swapped", { name: exName(alt.id, alt.name) }));
                        close();
                      }}
                    />
                  </View>
                ))
              )}
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}
