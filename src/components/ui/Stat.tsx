import { View } from "react-native";
import { Text } from "./Text";

export function Stat({ value, label, testID }: { value: string; label: string; testID?: string }) {
  return (
    <View className="flex-1 rounded-2xl bg-raised p-4">
      <Text variant="title" testID={testID}>
        {value}
      </Text>
      <Text variant="muted" className="mt-1 text-[13px]">
        {label}
      </Text>
    </View>
  );
}
