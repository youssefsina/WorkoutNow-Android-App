import { useEffect, useRef } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import Animated, { SlideInDown, SlideOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { toast } from "@/components/Toast";
import { Button } from "@/components/ui/Button";
import { Ring } from "@/components/ui/Ring";
import { MAX_FONT_SCALE, Text } from "@/components/ui/Text";
import { formatClock } from "@/core/training";
import { useT } from "@/hooks/useT";
import { restLeft, useSessionStore } from "@/stores/session";
import { useTheme } from "@/theme/ThemeProvider";
import { shadows } from "@/theme/tokens";
import { feedback } from "./feedback";
import { useNow } from "@/hooks/useNow";

/** Rest ended this long ago (e.g. while the app was in the background): stop quietly. */
const STALE_MS = 5000;
/** Width the ring, the buttons and the margins take, and the least the hint needs to show whole in three lines. */
const CONTROLS = 282;
const HINT = 76;

export function RestTimer() {
  const t = useT();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const roomy = (width - CONTROLS) / Math.min(fontScale, MAX_FONT_SCALE) >= HINT;
  const restUntil = useSessionStore((s) => s.restUntil);
  const restTotal = useSessionStore((s) => s.restTotal);
  const { addRest, stopRest } = useSessionStore.getState();
  const now = useNow(250);
  const left = restLeft(restUntil, now);
  const ticked = useRef<number | null>(null);

  useEffect(() => {
    if (!restUntil) return;
    if (left <= 3 && left > 0 && ticked.current !== left) {
      ticked.current = left;
      feedback.tick();
    }
    if (left === 0) {
      ticked.current = null;
      const stale = now - restUntil > STALE_MS;
      stopRest();
      if (!stale) {
        feedback.restOver();
        toast(t("session.restOver"));
      }
    }
  }, [left, restUntil, now, stopRest, t]);

  if (!restUntil) return null;
  return (
    <Animated.View
      entering={SlideInDown.duration(240)}
      exiting={SlideOutDown.duration(200)}
      style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(16, insets.bottom + 8) }}
      testID="rest-timer"
    >
      <View className="w-full max-w-[448px] flex-row items-center gap-2.5 self-center rounded-full border border-line p-2" style={{ paddingEnd: 12, backgroundColor: theme.surface, boxShadow: shadows(theme).lift }}>
        <Ring value={restTotal ? left / restTotal : 0} size={54} stroke={4}>
          <Text weight="600" variant="label" tabular maxFontSizeMultiplier={1.1} style={{ writingDirection: "ltr" }} testID="rest-left">
            {formatClock(left)}
          </Text>
        </Ring>
        <View className="flex-1">
          <Text variant="label" numberOfLines={1} maxFontSizeMultiplier={roomy ? MAX_FONT_SCALE : 1.1} adjustsFontSizeToFit>
            {t("session.rest")}
          </Text>
          {roomy && <Text variant="small">{t("session.restSub")}</Text>}
        </View>
        <Adjust text="−15" label={t("session.minus15")} onPress={() => addRest(-15)} testID="rest-minus" />
        <Adjust text="+15" label={t("session.plus15")} onPress={() => addRest(15)} testID="rest-plus" />
        <Button label={t("session.skip")} size="sm" onPress={stopRest} testID="rest-skip" />
      </View>
    </Animated.View>
  );
}

function Adjust({ text, label, onPress, testID }: { text: string; label: string; onPress: () => void; testID: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4} testID={testID} className="h-10 w-10 items-center justify-center rounded-full bg-raised active:scale-95">
      <Text weight="600" variant="small" tabular maxFontSizeMultiplier={1.1} className="text-fg" style={{ writingDirection: "ltr" }}>
        {/* The mark keeps the sign before the number in Arabic. */}
        {`\u200E${text}`}
      </Text>
    </Pressable>
  );
}
