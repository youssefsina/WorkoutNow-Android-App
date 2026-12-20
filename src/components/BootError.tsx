import { Pressable, View } from "react-native";
import { Text } from "./ui/Text";
import { useT } from "@/hooks/useT";
import { useAppStore } from "@/stores/app";

/** Shown if the local database cannot be opened, migrated or seeded. Data is never wiped here. */
export function BootError() {
  const t = useT();
  const error = useAppStore((s) => s.error);
  const retry = () => {
    useAppStore.setState({ status: "idle" });
    useAppStore.getState().boot();
  };
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-bg px-8" testID="boot-error">
      <Text variant="title" className="text-center">
        {t("mobile.error.title")}
      </Text>
      <Text variant="muted" className="text-center">
        {error}
      </Text>
      <Pressable onPress={retry} className="rounded-full bg-accent px-6 py-3" accessibilityRole="button">
        <Text variant="label" className="text-on-accent">
          {t("mobile.error.retry")}
        </Text>
      </Pressable>
    </View>
  );
}
