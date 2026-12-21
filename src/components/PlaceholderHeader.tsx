import { View } from "react-native";
import { Tag } from "./ui/Button";
import { Text } from "./ui/Text";
import { useT } from "@/hooks/useT";

/** Title block shared by the Phase 1 placeholder screens. */
export function PlaceholderHeader({ eyebrow, title, body }: { eyebrow: string; title: string; body: string }) {
  const t = useT();
  return (
    <View className="gap-3">
      <Text variant="eyebrow">{eyebrow}</Text>
      <Text variant="display">{title}</Text>
      <Text variant="lead">{body}</Text>
      <View className="flex-row gap-2">
        <Tag label={t("mobile.comingNext")} />
        <Tag label={t("mobile.offline")} tone="accent" />
      </View>
    </View>
  );
}
