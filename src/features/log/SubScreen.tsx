import { router } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IconButton } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useIsRTL } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";

/** A screen opened from the Log tab: a back button and title that stay put above a list. */
export function SubScreen({ title, detail, children, testID }: { title: string; detail?: string; children: ReactNode; testID: string }) {
  const t = useT();
  const rtl = useIsRTL();
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-bg" style={{ direction: rtl ? "rtl" : "ltr", paddingTop: insets.top }} testID={testID}>
      <View className="flex-row items-center gap-3 border-b border-line px-4 py-3">
        <IconButton icon="arrowLeft" label={t("common.back")} onPress={() => (router.canGoBack() ? router.back() : router.replace("/log"))} testID="back" />
        <View className="flex-1">
          <Text variant="heading" accessibilityRole="header">
            {title}
          </Text>
          {detail ? (
            <Text variant="small" testID={`${testID}-count`}>
              {detail}
            </Text>
          ) : null}
        </View>
      </View>
      {children}
    </View>
  );
}
