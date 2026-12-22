import { router } from "expo-router";
import { useState } from "react";
import { Linking, Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsRTL } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { useAppStore } from "@/stores/app";
import { useTheme } from "@/theme/ThemeProvider";
import { shadows } from "@/theme/tokens";
import { Icon } from "../icons/Icon";
import { LanguageOptions } from "../LanguageOptions";
import { saveFailed, toast } from "../Toast";
import { IconButton } from "../ui/Button";
import { Glow } from "../ui/Glow";
import { Logo } from "./Logo";

export const HEADER_HEIGHT = 56;
export const SOURCE_URL = "https://github.com/youssefsina/WorkoutNow";

/** Logo, source code, language and theme. Shown at the top of every tab. */
export function AppHeader() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const dark = useAppStore((s) => s.scheme === "dark");

  // Opens the GitHub app when it is installed, otherwise the browser.
  const openSource = () => Linking.openURL(SOURCE_URL).catch(() => toast(t("mobile.header.linkFailed")));

  const toggleTheme = () => {
    const { scheme, setScheme } = useAppStore.getState();
    setScheme(scheme === "dark" ? "light" : "dark").catch(saveFailed);
  };

  return (
    <View className="overflow-hidden border-b border-line" style={{ height: insets.top + HEADER_HEIGHT, paddingTop: insets.top }} testID="app-header">
      <Glow />
      <View className="absolute inset-0 bg-bg/70" />
      <View className="flex-1 flex-row items-center px-4">
        <Pressable onPress={() => router.navigate("/")} accessibilityRole="button" accessibilityLabel={t("nav.home")} hitSlop={8} testID="header-home">
          <Logo />
        </Pressable>
        <View className="flex-1" />
        <IconButton icon="github" label={t("nav.source")} tone="muted" onPress={openSource} testID="header-github" />
        <LanguageMenu />
        <IconButton icon={dark ? "sun" : "moon"} label={t(dark ? "mobile.header.toLight" : "mobile.header.toDark")} tone="muted" onPress={toggleTheme} testID="header-theme" />
      </View>
    </View>
  );
}

function LanguageMenu() {
  const t = useT();
  const rtl = useIsRTL();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t("nav.language")}
        accessibilityState={{ expanded: open }}
        hitSlop={{ top: 4, bottom: 4 }}
        testID="header-language"
        className="h-10 flex-row items-center gap-1 rounded-full px-2.5 active:bg-fg/5"
      >
        <Icon name="globe" size={17} color="muted" />
        <Icon name="chevronDown" size={13} color="muted" />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
        <View className="flex-1" style={{ direction: rtl ? "rtl" : "ltr" }}>
          <Pressable className="absolute inset-0" onPress={close} accessibilityLabel={t("common.close")} testID="language-backdrop" />
          <View
            className="rounded-2xl border border-line bg-surface p-1.5"
            style={{ position: "absolute", top: insets.top + HEADER_HEIGHT - 6, end: 12, width: 208, boxShadow: shadows(theme).lift }}
            testID="language-menu"
          >
            <LanguageOptions onPicked={close} testIDPrefix="menu-lang" />
          </View>
        </View>
      </Modal>
    </>
  );
}
