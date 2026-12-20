import { View } from "react-native";
import { Pill } from "./ui/Pill";
import { Text } from "./ui/Text";
import { useT } from "@/hooks/useT";

/** Title block shared by the Phase 1 placeholder screens. */
export function PlaceholderHeader({ eyebrow, title, body }: { eyebrow: string; title: string; body: string }) {
  const t = useT();
  return (
    <View className="gap-3">
      <Text variant="eyebrow">{eyebrow}</Text>
      <Text variant="display">{title}</Text>
      <Text variant="muted">{body}</Text>
      <View className="flex-row gap-2">
        <Pill label={t("mobile.comingNext")} />
        <Pill label={t("mobile.offline")} tone="accent" />
      </View>
    </View>
  );
}
