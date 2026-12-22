import { useEffect } from "react";
import { View } from "react-native";
import Animated, { FadeInUp, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { create } from "zustand";
import { tr } from "@/i18n";
import { Text } from "./ui/Text";

interface ToastState {
  message: string | null;
  id: number;
  show(message: string): void;
  hide(): void;
}

export const useToast = create<ToastState>((set) => ({
  message: null,
  id: 0,
  show: (message) => set((s) => ({ message, id: s.id + 1 })),
  hide: () => set({ message: null }),
}));

export const toast = (message: string) => useToast.getState().show(message);

/** For the `catch` of anything that writes to the database. */
export function saveFailed(e: unknown) {
  console.warn("Saving failed", e);
  toast(tr("mobile.me.failed"));
}

/** One short message at a time, at the top of the screen. Mounted once in the root layout. */
export function ToastHost() {
  const { message, id, hide } = useToast();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(hide, 2600);
    return () => clearTimeout(t);
  }, [message, id, hide]);
  if (!message) return null;
  return (
    <View pointerEvents="none" className="absolute inset-x-0 items-center px-6" style={{ top: insets.top + 12 }}>
      <Animated.View key={id} entering={FadeInUp.duration(200)} exiting={FadeOutDown.duration(200)} accessibilityLiveRegion="polite">
        <View className="rounded-full bg-ink px-4 py-2.5">
          <Text variant="label" className="text-center text-on-ink" style={{ fontSize: 13 }}>
            {message}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}
