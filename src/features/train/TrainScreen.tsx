import { View } from "react-native";
import { PlaceholderHeader } from "@/components/PlaceholderHeader";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { useT } from "@/hooks/useT";
import { useAppStore } from "@/stores/app";

export function TrainScreen() {
  const t = useT();
  const count = useAppStore((s) => s.exerciseCount);
  const steps = [t("train.steps.equipment"), t("train.steps.muscles"), t("train.steps.workout")];
  return (
    <Screen testID="screen-train">
      <PlaceholderHeader eyebrow={t("nav.train")} title={t("train.titles.equipment")} body={t("mobile.train.body")} />
      <Card className="gap-4">
        {steps.map((s, i) => (
          <View key={s} className="flex-row items-center gap-3">
            <View className={`h-8 w-8 items-center justify-center rounded-full ${i === 0 ? "bg-accent" : "bg-raised"}`}>
              <Text variant="label" className={i === 0 ? "text-on-accent" : "text-muted"}>
                {i + 1}
              </Text>
            </View>
            <Text variant="body">{s}</Text>
          </View>
        ))}
      </Card>
      <Text variant="muted" testID="exercise-count">
        {t("mobile.exercisesOffline", { count })}
      </Text>
    </Screen>
  );
}
