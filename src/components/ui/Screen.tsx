import { useEffect, useRef, useState, type ReactNode } from "react";
import { ScrollView, View, type ScrollViewInstance, type ScrollViewProps } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsRTL } from "@/hooks/useLocale";
import { AppHeader, HEADER_HEIGHT } from "../shell/AppHeader";
import { useTabBarSpace } from "../shell/metrics";
import { Glow } from "./Glow";

interface Props {
  children: ReactNode;
  testID?: string;
  /** A tab: shows the app header, the glow, and leaves room for the floating tab bar. */
  tab?: boolean;
  /** Floats above the tab bar (action bars). The content can always scroll clear of it. */
  footer?: ReactNode;
  /** Scrolls back to the top when it changes (e.g. the step of a flow). */
  page?: string | number;
  scrollProps?: ScrollViewProps;
}

/** Tab or modal screen on the app background. Lays out right-to-left in Arabic. */
export function Screen({ children, testID, tab = false, footer, page, scrollProps }: Props) {
  const rtl = useIsRTL();
  const insets = useSafeAreaInsets();
  const tabBar = useTabBarSpace();
  const [footerHeight, setFooterHeight] = useState(0);
  const scroll = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [page]);
  const below = tab ? tabBar : insets.bottom;

  return (
    <View className="flex-1 bg-bg" style={{ direction: rtl ? "rtl" : "ltr", paddingTop: tab ? 0 : insets.top }} testID={testID}>
      {tab ? <AppHeader /> : null}
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ flexGrow: 1, paddingTop: 16, paddingBottom: below + footerHeight + 24, paddingHorizontal: 16 }}
        {...scrollProps}
      >
        {tab ? <Glow offset={insets.top + HEADER_HEIGHT} /> : null}
        <Animated.View entering={FadeInDown.duration(320)} style={{ gap: 20 }}>
          {children}
        </Animated.View>
      </ScrollView>
      {footer ? (
        <View pointerEvents="box-none" onLayout={(e) => setFooterHeight(e.nativeEvent.layout.height)} style={{ position: "absolute", left: 16, right: 16, bottom: below + 8 }}>
          {footer}
        </View>
      ) : null}
    </View>
  );
}
