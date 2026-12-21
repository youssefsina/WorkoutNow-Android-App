import type { ReactNode } from "react";
import { ScrollView, View, type ScrollViewProps } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { SafeAreaView } from "react-native-screens/experimental";
import { useIsRTL } from "@/hooks/useLocale";
import { theme } from "@/theme/tokens";

interface Props {
  children: ReactNode;
  testID?: string;
  /** Rendered below the scroll area (action bars), always above the tab bar. */
  footer?: ReactNode;
  scrollProps?: ScrollViewProps;
}

/**
 * Tab or modal screen on the app background. Lays out right-to-left in Arabic.
 *
 * Insets come from react-native-screens' SafeAreaView, which (unlike the window insets)
 * includes the native tab bar on iOS and the system bars on Android. Tab screens set
 * `disableAutomaticContentInsets` so the scroll view isn't inset twice.
 */
export function Screen({ children, testID, footer, scrollProps }: Props) {
  const rtl = useIsRTL();
  // The outer view paints the area the SafeAreaView insets away from (behind the status bar),
  // which otherwise shows the native tab container's light default background on Android.
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <SafeAreaView
        collapsable={false}
        edges={{ top: true, bottom: true }}
        insetType="all"
        style={{ flex: 1, backgroundColor: theme.bg, direction: rtl ? "rtl" : "ltr" }}
        testID={testID}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={{ paddingTop: 20, paddingBottom: 32, paddingHorizontal: 20 }}
          {...scrollProps}
        >
          <Animated.View entering={FadeInDown.duration(320)} style={{ gap: 20 }}>
            {children}
          </Animated.View>
        </ScrollView>
        {footer}
      </SafeAreaView>
    </View>
  );
}
