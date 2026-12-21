import type { ReactNode } from "react";
import { View } from "react-native";

export function Card({ children, className = "", testID }: { children: ReactNode; className?: string; testID?: string }) {
  return (
    <View className={`rounded-3xl border border-line bg-surface p-5 ${className}`} testID={testID}>
      {children}
    </View>
  );
}
