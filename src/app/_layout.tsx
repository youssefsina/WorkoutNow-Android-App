import "../../global.css";

import { NativeTabs } from "expo-router/native-tabs";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { BootError } from "@/components/BootError";
import { useT } from "@/hooks/useT";
import { useAppStore } from "@/stores/app";
import { theme } from "@/theme/tokens";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const status = useAppStore((s) => s.status);
  const boot = useAppStore((s) => s.boot);
  const t = useT();

  useEffect(() => {
    boot();
  }, [boot]);

  useEffect(() => {
    if (status === "ready" || status === "error") SplashScreen.hideAsync().catch(() => {});
  }, [status]);

  if (status === "error") return <BootError />;
  if (status !== "ready") return null; // splash screen stays up while the database opens

  return (
    <>
      <StatusBar style="light" />
      <NativeTabs
        backgroundColor={theme.surface}
        tintColor={theme.accent}
        iconColor={{ default: theme.muted, selected: theme.onAccent }}
        indicatorColor={theme.accent}
        rippleColor={theme.raised}
        labelStyle={{ default: { color: theme.muted }, selected: { color: theme.fg } }}
        labelVisibilityMode="labeled"
      >
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Label>{t("nav.train")}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="dumbbell.fill" md="fitness_center" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="cardio">
          <NativeTabs.Trigger.Label>{t("nav.cardio")}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="heart.fill" md="favorite" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="splits">
          <NativeTabs.Trigger.Label>{t("nav.splits")}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="log">
          <NativeTabs.Trigger.Label>{t("nav.log")}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="clock.arrow.circlepath" md="history" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="me">
          <NativeTabs.Trigger.Label>{t("nav.me")}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="person.crop.circle" md="person" />
        </NativeTabs.Trigger>
      </NativeTabs>
    </>
  );
}
