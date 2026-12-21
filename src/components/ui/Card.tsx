import type { ReactNode } from "react";
import { View, type ViewStyle } from "react-native";

export function Card({ children, className = "", style, testID }: { children: ReactNode; className?: string; style?: ViewStyle; testID?: string }) {
  return (
    <View className={`rounded-3xl border border-line bg-surface/80 p-5 ${className}`} style={style} testID={testID}>
      {children}
    </View>
  );
}
