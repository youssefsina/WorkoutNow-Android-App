import { Pressable, View } from "react-native";
import { useIsRTL } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { Icon } from "./icons/Icon";
import { Text } from "./ui/Text";

/** Banner that leads back to a workout or cardio session in progress. */
export function ResumeCard({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  const t = useT();
  const rtl = useIsRTL();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" testID={testID} className="min-h-[48px] flex-row items-center gap-3 rounded-2xl bg-accent px-4 py-3 active:opacity-90">
      <View className="h-2.5 w-2.5 rounded-full bg-on-accent" />
      <Text variant="label" className="flex-1 text-on-accent" numberOfLines={2}>
        {label}
      </Text>
      <Text weight="600" variant="label" className="text-on-accent">
        {t("train.resume")}
      </Text>
      <Icon name="arrowRight" size={15} color="onAccent" flip={rtl} />
    </Pressable>
  );
}
