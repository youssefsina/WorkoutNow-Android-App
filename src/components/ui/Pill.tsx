import { View } from "react-native";
import { Text } from "./Text";

export function Pill({ label, tone = "neutral" }: { label: string; tone?: "neutral" | "accent" }) {
  const box = tone === "accent" ? "bg-accent" : "bg-raised";
  const text = tone === "accent" ? "text-on-accent" : "text-muted";
  return (
    <View className={`self-start rounded-full px-3 py-1 ${box}`}>
      <Text variant="label" className={text}>
        {label}
      </Text>
    </View>
  );
}
