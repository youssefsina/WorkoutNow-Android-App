import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Scrollable tab screen on the app background, below the status bar. */
export function Screen({ children, testID }: { children: ReactNode; testID?: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-bg" testID={testID}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: 32, paddingHorizontal: 20 }}>
        <Animated.View entering={FadeInDown.duration(360)} className="gap-5">
          {children}
        </Animated.View>
      </ScrollView>
    </View>
  );
}
