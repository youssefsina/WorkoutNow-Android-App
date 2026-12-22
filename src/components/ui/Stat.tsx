import { View } from "react-native";
import { Text } from "./Text";

/** A number over its label. */
export function Stat({ value, label, testID }: { value: string; label: string; testID?: string }) {
  return (
    <View className="flex-1 rounded-2xl border border-line bg-surface px-3 py-3">
      <Text variant="stat" tabular testID={testID} numberOfLines={1}>
        {value}
      </Text>
      <Text variant="eyebrow" className="mt-0.5" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {label}
      </Text>
    </View>
  );
}
