import { useState } from "react";
import { Image, Pressable, ScrollView, View } from "react-native";
import { EquipmentIcon, Icon } from "@/components/icons/Icon";
import { Chip } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { sameSet } from "@/core/catalog";
import { EQUIPMENT, EQUIPMENT_PRESETS, imageUrl } from "@/core/muscles";
import { useT } from "@/hooks/useT";
import { useTrainStore } from "@/stores/train";
import { theme } from "@/theme/tokens";

export function EquipmentStep({ counts }: { counts: Record<string, number> }) {
  const t = useT();
  const equipment = useTrainStore((s) => s.equipment);
  const toggle = useTrainStore((s) => s.toggleEquipment);
  const setEquipment = useTrainStore((s) => s.setEquipment);

  return (
    <View className="gap-4">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} className="-mx-5" style={{ paddingHorizontal: 20 }}>
        {EQUIPMENT_PRESETS.map((p) => {
          const on = sameSet(equipment, p.items);
          return <Chip key={p.id} label={p.label} selected={on} onPress={() => setEquipment(on ? [] : p.items)} testID={`preset-${p.id}`} />;
        })}
        {equipment.length > 0 ? <Chip label={t("common.clear")} onPress={() => setEquipment([])} /> : null}
        <View style={{ width: 24 }} />
      </ScrollView>

      <View className="flex-row flex-wrap" style={{ gap: 10 }}>
        {EQUIPMENT.map((e) => (
          <EquipmentCard
            key={e.key}
            kind={e.key}
            label={e.label}
            photo={e.photo}
            count={counts[e.key] ?? 0}
            countLabel={t("common.exercises", { count: counts[e.key] ?? 0 })}
            selected={equipment.includes(e.key)}
            onPress={() => toggle(e.key)}
          />
        ))}
      </View>
    </View>
  );
}

function EquipmentCard({ kind, label, photo, countLabel, selected, onPress }: { kind: string; label: string; photo: string; count: number; countLabel: string; selected: boolean; onPress: () => void }) {
  const [photoOk, setPhotoOk] = useState(true);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${label}, ${countLabel}`}
      testID={`equipment-${kind}`}
      className={`h-[150px] overflow-hidden rounded-3xl active:opacity-90 ${selected ? "border-2 border-accent" : "border border-line"}`}
      style={{ width: "48.5%" }}
    >
      {photoOk ? (
        <Image source={{ uri: imageUrl(photo, 0) }} onError={() => setPhotoOk(false)} resizeMode="cover" style={{ position: "absolute", width: "100%", height: "100%", opacity: selected ? 0.75 : 0.45 }} />
      ) : (
        <View className="absolute inset-0 bg-surface" />
      )}
      <View className="absolute inset-0" style={{ backgroundColor: selected ? "rgba(0,0,0,0.35)" : "rgba(0,0,0,0.55)" }} />
      <View className="flex-1 justify-between p-3.5">
        <View className="flex-row items-start justify-between">
          <View className={`h-10 w-10 items-center justify-center rounded-2xl ${selected ? "bg-accent" : "bg-white/15"}`}>
            <EquipmentIcon kind={kind} size={22} color={selected ? theme.onAccent : "#FFFFFF"} />
          </View>
          <View className={`h-6 w-6 items-center justify-center rounded-full ${selected ? "bg-accent" : "border border-white/40"}`}>
            {selected ? <Icon name="check" size={14} strokeWidth={3} color={theme.onAccent} /> : null}
          </View>
        </View>
        <View>
          <Text variant="heading" className="text-white" numberOfLines={1}>
            {label}
          </Text>
          <Text variant="small" className="text-white/70">
            {countLabel}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
