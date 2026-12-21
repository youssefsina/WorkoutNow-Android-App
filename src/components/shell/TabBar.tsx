import type { BottomTabBarProps } from "expo-router/js-tabs";
import { useEffect, useState } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { useKeyboardVisible } from "@/hooks/useKeyboardVisible";
import { useIsRTL } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { useTheme } from "@/theme/ThemeProvider";
import { alpha, motion, shadows } from "@/theme/tokens";
import { Icon, type IconName } from "../icons/Icon";
import { Text } from "../ui/Text";
import { TAB_BAR_HEIGHT, useTabBarOffset } from "./metrics";

/** The tabs, in reading order. Arabic lays them out from the right. */
export const TABS: readonly { route: string; label: string; icon: IconName }[] = [
  { route: "index", label: "nav.train", icon: "dumbbell" },
  { route: "cardio", label: "nav.cardio", icon: "heartPulse" },
  { route: "splits", label: "nav.splits", icon: "calendarRange" },
  { route: "log", label: "nav.log", icon: "lineChart" },
  { route: "me", label: "nav.me", icon: "circleUser" },
];

const PADDING = 6;

/** Floating pill navigation. The highlight slides to the active tab; hidden while typing. */
export function TabBar({ state, emitter, navigateToTab }: Pick<BottomTabBarProps, "state" | "emitter" | "navigateToTab">) {
  const t = useT();
  const rtl = useIsRTL();
  const theme = useTheme();
  const bottom = useTabBarOffset();
  const keyboard = useKeyboardVisible();
  const narrow = useWindowDimensions().width < 360; // "Entraînement" has to fit
  const active = state.routes[state.index]?.name;
  if (keyboard) return null;

  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 12, right: 12, bottom, alignItems: "center" }}>
      <View
        accessibilityRole="tablist"
        testID="tab-bar"
        className="w-full max-w-[448px] flex-row rounded-[28px] border border-line"
        style={{ height: TAB_BAR_HEIGHT, padding: PADDING, direction: rtl ? "rtl" : "ltr", backgroundColor: theme.surface, boxShadow: shadows(theme).lift }}
      >
        <Highlight key={rtl ? "rtl" : "ltr"} index={TABS.findIndex((x) => x.route === active)} rtl={rtl} />
        {TABS.map((tab) => {
          const route = state.routes.find((r) => r.name === tab.route);
          if (!route) return null;
          const on = tab.route === active;
          return (
            <Pressable
              key={tab.route}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t(tab.label)}
              testID={`tab-${tab.route}`}
              onPress={() => {
                const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (!on && !event.defaultPrevented) navigateToTab(route.key);
              }}
              onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
              className="flex-1 items-center justify-center gap-0.5 active:scale-95"
            >
              <Icon name={tab.icon} size={21} strokeWidth={on ? 2.2 : 1.8} color={on ? "accentStrong" : "faint"} />
              <Text weight="500" variant="small" numberOfLines={1} maxFontSizeMultiplier={narrow ? 1 : 1.15} className={`text-center ${on ? "text-fg" : "text-faint"}`} style={{ fontSize: narrow ? 9 : 10.5, marginHorizontal: narrow ? -6 : 0, lineHeight: rtl ? 18 : 16 }}>
                {t(tab.label)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Highlight({ index, rtl }: { index: number; rtl: boolean }) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const position = useSharedValue(index);
  useEffect(() => {
    position.value = reduced ? index : withSpring(index, motion.spring);
  }, [index, position, reduced]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: position.value * width * (rtl ? -1 : 1) }] }));
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: PADDING, bottom: PADDING, left: PADDING, right: PADDING }} onLayout={(e) => setWidth(e.nativeEvent.layout.width / TABS.length)}>
      {width > 0 && index >= 0 ? (
        <Animated.View entering={FadeIn.duration(motion.fast)} style={{ width, flex: 1 }}>
          <Animated.View style={[{ flex: 1, borderRadius: 22, backgroundColor: alpha(theme.fg, 0.08) }, style]} />
        </Animated.View>
      ) : null}
    </View>
  );
}
