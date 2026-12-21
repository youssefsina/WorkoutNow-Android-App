import { useState } from "react";
import { Image, Pressable, ScrollView, View } from "react-native";
import { EquipmentIcon, Icon } from "@/components/icons/Icon";
import { Chip } from "@/components/ui/Button";
import { PairGrid } from "@/components/ui/PairGrid";
import { Text } from "@/components/ui/Text";
import { sameSet } from "@/core/catalog";
import { EQUIPMENT, EQUIPMENT_PRESETS, imageUrl } from "@/core/muscles";
import { useT } from "@/hooks/useT";
import { useTrainStore } from "@/stores/train";
import { useTheme } from "@/theme/ThemeProvider";
import { alpha, shadows } from "@/theme/tokens";

export function EquipmentStep({ counts }: { counts: Record<string, number> }) {
  const t = useT();
  const equipment = useTrainStore((s) => s.equipment);
  const toggle = useTrainStore((s) => s.toggleEquipment);
  const setEquipment = useTrainStore((s) => s.setEquipment);

  return (
    <View className="gap-5">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }} className="-mx-4">
        {EQUIPMENT_PRESETS.map((p) => {
          const on = sameSet(equipment, p.items);
          return <Chip key={p.id} label={p.label} selected={on} onPress={() => setEquipment(on ? [] : p.items)} testID={`preset-${p.id}`} />;
        })}
        {equipment.length > 0 ? <Chip bare label={t("common.clear")} onPress={() => setEquipment([])} /> : null}
      </ScrollView>

      <PairGrid gap={10}>
        {EQUIPMENT.map((e) => (
          <EquipmentCard
            key={e.key}
            kind={e.key}
            label={e.label}
            photo={e.photo}
            countLabel={t("common.exercises", { count: counts[e.key] ?? 0 })}
            selected={equipment.includes(e.key)}
            onPress={() => toggle(e.key)}
          />
        ))}
      </PairGrid>
    </View>
  );
}

function EquipmentCard({ kind, label, photo, countLabel, selected, onPress }: { kind: string; label: string; photo: string; countLabel: string; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  const [photoOk, setPhotoOk] = useState(true);
  const shade = selected ? [0.9, 0.3, 0.1] : [0.9, 0.5, 0.3];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${label}, ${countLabel}`}
      testID={`equipment-${kind}`}
      className="aspect-[4/5] rounded-[26px] active:scale-[0.97]"
      style={selected ? { boxShadow: shadows(theme).glow } : undefined}
    >
      <View className="absolute inset-0 overflow-hidden rounded-[26px] bg-surface">
        {photoOk ? (
          <Image
            source={{ uri: imageUrl(photo, 0) }}
            onError={() => setPhotoOk(false)}
            resizeMode="cover"
            style={{ width: "100%", height: "100%", opacity: selected ? 1 : 0.7, filter: selected ? undefined : [{ grayscale: 1 }] }}
          />
        ) : null}
        <View className="absolute inset-0" style={{ experimental_backgroundImage: `linear-gradient(to top, ${shade.map((o) => alpha(theme.scrim, o)).join(", ")})` }} />
      </View>
      {/* Above the photo, so the rounded corners stay crisp. */}
      <View pointerEvents="none" className={`absolute inset-0 rounded-[26px] ${selected ? "border-2 border-accent" : "border border-line"}`} />
      <View className="flex-1 justify-between p-3.5">
        <View className="flex-row items-start justify-between">
          <View className={`h-10 w-10 items-center justify-center rounded-2xl ${selected ? "bg-accent" : "bg-on-photo/15"}`}>
            <EquipmentIcon kind={kind} size={22} color={selected ? "onAccent" : "onPhoto"} />
          </View>
          <View className={`h-6 w-6 items-center justify-center rounded-full ${selected ? "bg-accent" : "border border-on-photo/40"}`}>
            {selected ? <Icon name="check" size={14} strokeWidth={3} color="onAccent" /> : null}
          </View>
        </View>
        <View>
          <Text variant="heading" className="text-on-photo" numberOfLines={1}>
            {label}
          </Text>
          <Text variant="small" className="text-on-photo/60">
            {countLabel}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
