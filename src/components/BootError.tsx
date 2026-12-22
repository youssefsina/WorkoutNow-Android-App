import { View } from "react-native";
import { Button } from "./ui/Button";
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
      <Text variant="lead" className="text-center">
        {t("mobile.error.body")}
      </Text>
      {/* For a bug report; it is in English whatever the language. */}
      <Text variant="small" className="text-center text-faint" style={{ writingDirection: "ltr" }} testID="boot-error-detail">
        {error}
      </Text>
      <Button label={t("mobile.error.retry")} variant="accent" onPress={retry} />
    </View>
  );
}
