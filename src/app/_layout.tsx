import "../../global.css";

import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AppState } from "react-native";
import { BootError } from "@/components/BootError";
import { ToastHost } from "@/components/Toast";
import { useAppStore } from "@/stores/app";
import { flushAll } from "@/stores/persist";
import { theme } from "@/theme/tokens";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const status = useAppStore((s) => s.status);
  const boot = useAppStore((s) => s.boot);

  useEffect(() => {
    boot();
  }, [boot]);

  useEffect(() => {
    if (status === "ready" || status === "error") SplashScreen.hideAsync().catch(() => {});
  }, [status]);

  // Write any pending in-progress state before the OS can suspend or kill the app.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") void flushAll();
    });
    return () => sub.remove();
  }, []);

  if (status === "error") return <BootError />;
  if (status !== "ready") return null; // splash screen stays up while the database opens

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg }, animation: "default" }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="session" options={{ presentation: "fullScreenModal", animation: "slide_from_bottom", gestureEnabled: false }} />
        <Stack.Screen name="exercise/[id]" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
      </Stack>
      <ToastHost />
    </>
  );
}
