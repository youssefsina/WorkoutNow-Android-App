import { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Icon, type IconName } from "@/components/icons/Icon";
import { Text } from "@/components/ui/Text";
import { useIsRTL, useNum } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import type { TrainStep } from "@/stores/train";
import { useTheme } from "@/theme/ThemeProvider";
import { motion, shadows } from "@/theme/tokens";

const STEPS: { key: string; icon: IconName }[] = [
  { key: "equipment", icon: "dumbbell" },
  { key: "muscles", icon: "personStanding" },
  { key: "workout", icon: "listChecks" },
];

/** The three steps on a track, with what was picked in each. Reachable steps can be tapped. */
export function StepHeader({ step, summaries, canReach, onStep }: { step: TrainStep; summaries: string[]; canReach: (i: number) => boolean; onStep: (s: TrainStep) => void }) {
  const t = useT();
  const num = useNum();
  const theme = useTheme();
  return (
    <View>
      <Track step={step} />
      <View className="flex-row">
        {STEPS.map(({ key, icon }, i) => {
          const state = i < step ? "done" : i === step ? "active" : "todo";
          const label = t(`train.steps.${key}`);
          return (
            <Pressable
              key={key}
              onPress={() => canReach(i) && onStep(i as TrainStep)}
              accessibilityRole="tab"
              accessibilityState={{ selected: state === "active", disabled: !canReach(i) }}
              accessibilityLabel={`${t("mobile.flow.stepOf", { n: i + 1 })}: ${label}`}
              testID={`step-${i}`}
              className="flex-1 items-center"
            >
              <View
                className={`h-10 w-10 items-center justify-center rounded-full ${state === "active" ? "bg-accent" : state === "done" ? "bg-ink" : "border border-line bg-surface"}`}
                style={state === "active" ? { boxShadow: shadows(theme).glow } : undefined}
              >
                {state === "done" ? <Icon name="check" size={18} strokeWidth={2.6} color="onInk" /> : <Icon name={icon} size={19} color={state === "active" ? "onAccent" : "faint"} />}
              </View>
              <Text weight="600" variant="label" numberOfLines={1} maxFontSizeMultiplier={1.2} className={`mt-2.5 text-center ${state === "todo" ? "text-faint" : "text-fg"}`} style={{ fontSize: 13 }}>
                <Text weight="600" variant="label" maxFontSizeMultiplier={1.2} className="text-faint" style={{ fontSize: 13 }}>
                  {`${num(i + 1, { minimumIntegerDigits: 2 })} `}
                </Text>
                {label}
              </Text>
              {/* Centred by the wrapper, not text-align: Android cuts into a centred Arabic line it shortens. */}
              <View className="w-full items-center px-2">
                <Text variant="small" numberOfLines={1} style={{ fontSize: 11 }}>
                  {summaries[i] || " "}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Track({ step }: { step: TrainStep }) {
  const rtl = useIsRTL();
  const progress = useSharedValue(step / 2);
  useEffect(() => {
    progress.value = withTiming(step / 2, { duration: motion.slow });
  }, [progress, step]);
  const style = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  return (
    <View className="absolute top-[19px] h-0.5 rounded-full bg-fg/10" style={{ left: "16.66%", right: "16.66%", alignItems: "flex-start", direction: rtl ? "rtl" : "ltr" }}>
      <Animated.View style={[{ height: "100%" }, style]}>
        <View className="flex-1 rounded-full bg-accent-strong" />
      </Animated.View>
    </View>
  );
}
