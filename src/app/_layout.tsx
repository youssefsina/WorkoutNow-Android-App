import "../../global.css";

import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { BootError } from "@/components/BootError";
import { ToastHost } from "@/components/Toast";
import { useAppStore } from "@/stores/app";
import { flushAll } from "@/stores/persist";
import { loadFonts } from "@/theme/fonts";
import { ThemeProvider, useColorScheme, useTheme } from "@/theme/ThemeProvider";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const status = useAppStore((s) => s.status);
  const boot = useAppStore((s) => s.boot);

  const [fontsReady, setFontsReady] = useState(false);

  useEffect(() => {
    boot();
    void loadFonts().then(() => setFontsReady(true));
  }, [boot]);

  // The splash screen stays up while the database opens and the fonts load.
  const settled = fontsReady && (status === "ready" || status === "error");
  useEffect(() => {
    if (settled) SplashScreen.hideAsync().catch(() => {});
  }, [settled]);

  // Write any pending in-progress state before the OS can suspend or kill the app.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") void flushAll();
    });
    return () => sub.remove();
  }, []);

  return <ThemeProvider>{!settled ? null : status === "error" ? <BootError /> : <Navigator />}</ThemeProvider>;
}

function Navigator() {
  const theme = useTheme();
  const scheme = useColorScheme();
  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg }, animation: "default" }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="session" options={{ presentation: "fullScreenModal", animation: "slide_from_bottom", gestureEnabled: false }} />
        <Stack.Screen name="cardio-plan/[id]" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="cardio-run" options={{ presentation: "fullScreenModal", animation: "slide_from_bottom", gestureEnabled: false }} />
        <Stack.Screen name="profile" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="exercise/[id]" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
      </Stack>
      <ToastHost />
    </>
  );
}
