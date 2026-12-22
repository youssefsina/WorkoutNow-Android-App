// App lifecycle: database boot, language, theme. Screens render only once `status` is "ready".
import { create } from "zustand";
import { DATASET, type Dataset } from "@/data/dataset";
import { bootDatabase, repos, type Db } from "@/db";
import { deviceLocale, isLocale, setActiveLocale, type Locale } from "@/i18n";
import { DEFAULT_SCHEME, isColorScheme, type ColorScheme } from "@/theme/tokens";
import { useCardioStore } from "./cardio";
import { useLogStore } from "./log";
import { useProfileStore } from "./profile";
import { useSessionStore } from "./session";
import { useTrainStore } from "./train";

export const LOCALE_KEY = "locale";
export const THEME_KEY = "theme";

export interface BootOptions {
  open?: () => Promise<Db>;
  dataset?: Dataset;
}

interface AppState {
  status: "idle" | "booting" | "ready" | "error";
  error: string | null;
  locale: Locale;
  scheme: ColorScheme;
  exerciseCount: number;
  boot(options?: BootOptions): Promise<void>;
  setLocale(locale: Locale): Promise<void>;
  setScheme(scheme: ColorScheme): Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  status: "idle",
  error: null,
  locale: "en",
  scheme: DEFAULT_SCHEME,
  exerciseCount: 0,

  async boot({ open, dataset = DATASET } = {}) {
    if (get().status === "booting" || get().status === "ready") return;
    set({ status: "booting", error: null });
    let opened = false;
    try {
      const opener = open ?? (await import("@/db/expo")).openExpoDb;
      const { repos: r } = await bootDatabase(() => opener(), dataset);
      opened = true;
      const [saved, theme] = await Promise.all([r.settings.get<string | null>(LOCALE_KEY, null), r.settings.get<string | null>(THEME_KEY, null)]);
      const locale = isLocale(saved) ? saved : deviceLocale();
      setActiveLocale(locale);
      // Before the rest, so that a failure below is shown in the right language and theme.
      set({ locale, scheme: isColorScheme(theme) ? theme : DEFAULT_SCHEME });
      await useLogStore.getState().hydrate();
      await Promise.all([useTrainStore.getState().hydrate(), useSessionStore.getState().hydrate(), useProfileStore.getState().hydrate(), useCardioStore.getState().hydrate()]);
      set({ status: "ready", exerciseCount: await r.exercises.count() });
    } catch (e) {
      if (!opened) {
        const locale = deviceLocale();
        setActiveLocale(locale);
        set({ locale });
      }
      set({ status: "error", error: e instanceof Error ? e.message : String(e) });
    }
  },

  async setLocale(locale) {
    setActiveLocale(locale);
    set({ locale });
    await repos().settings.set(LOCALE_KEY, locale);
  },

  async setScheme(scheme) {
    set({ scheme });
    await repos().settings.set(THEME_KEY, scheme);
  },
}));
