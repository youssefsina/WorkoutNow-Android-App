import { Pressable, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { sameSet } from "@/core/catalog";
import { MUSCLES, MUSCLE_PRESETS } from "@/core/muscles";
import { useNum } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { useTrainStore } from "@/stores/train";
import { theme } from "@/theme/tokens";
import { BodyMap } from "./body/BodyMap";

const GROUPS = ["upper", "arms", "core", "lower"] as const;

export function MuscleStep({ counts }: { counts: Record<string, number> }) {
  const t = useT();
  const num = useNum();
  const muscles = useTrainStore((s) => s.muscles);
  const toggle = useTrainStore((s) => s.toggleMuscle);
  const setMuscles = useTrainStore((s) => s.setMuscles);
  const available = (k: string) => (counts[k] ?? 0) > 0;

  return (
    <View className="gap-5">
      <Card className="px-3 pb-4 pt-5">
        <BodyMap selected={muscles} counts={counts} onToggle={toggle} />
        <Text variant="small" className="mt-3 text-center">
          {t("train.muscleHint")}
        </Text>
      </Card>

      <View className="gap-2.5">
        <Text variant="eyebrow">{t("train.quickPicks")}</Text>
        <View className="flex-row flex-wrap gap-2">
          {MUSCLE_PRESETS.map((p) => {
            const items = p.items.filter(available);
            const on = items.length > 0 && sameSet(muscles, items);
            return <Chip key={p.id} label={p.label} selected={on} onPress={() => items.length && setMuscles(on ? [] : items)} testID={`muscle-preset-${p.id}`} />;
          })}
          {muscles.length > 0 ? <Chip label={t("common.clear")} onPress={() => setMuscles([])} /> : null}
        </View>
      </View>

      {GROUPS.map((g) => (
        <View key={g} className="gap-2">
          <Text variant="eyebrow" className="text-muted">
            {t(`muscleGroups.${g}`)}
          </Text>
          <View className="flex-row flex-wrap" style={{ gap: 8 }}>
            {MUSCLES.filter((m) => m.group === g).map((m) => {
              const on = muscles.includes(m.key);
              const n = counts[m.key] ?? 0;
              const ok = n > 0;
              return (
                <Pressable
                  key={m.key}
                  disabled={!ok && !on}
                  onPress={() => toggle(m.key)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on, disabled: !ok && !on }}
                  testID={`muscle-${m.key}`}
                  className={`flex-row items-center gap-2.5 rounded-2xl px-3 py-3 active:opacity-80 ${on ? "bg-accent" : "border border-line bg-surface"} ${!ok && !on ? "opacity-35" : ""}`}
                  style={{ width: "48.5%" }}
                >
                  <View className={`h-[18px] w-[18px] items-center justify-center rounded-md ${on ? "bg-on-accent" : "border border-faint"}`}>
                    {on ? <Icon name="check" size={12} strokeWidth={3} color={theme.accent} /> : null}
                  </View>
                  <Text variant="label" className="flex-1" numberOfLines={1} style={{ color: on ? theme.onAccent : theme.fg }}>
                    {m.label}
                  </Text>
                  <Text variant="small" style={{ color: on ? theme.onAccent : theme.faint }}>
                    {num(n)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}
