// App lifecycle: database boot, language. Screens render only once `status` is "ready".
import { create } from "zustand";
import { DATASET, type Dataset } from "@/data/dataset";
import { bootDatabase, repos, type Db } from "@/db";
import { deviceLocale, isLocale, setActiveLocale, type Locale } from "@/i18n";
import { useCardioStore } from "./cardio";
import { useLogStore } from "./log";
import { useProfileStore } from "./profile";
import { useSessionStore } from "./session";
import { useTrainStore } from "./train";

export const LOCALE_KEY = "locale";

export interface BootOptions {
  open?: () => Promise<Db>;
  dataset?: Dataset;
}

interface AppState {
  status: "idle" | "booting" | "ready" | "error";
  error: string | null;
  locale: Locale;
  exerciseCount: number;
  boot(options?: BootOptions): Promise<void>;
  setLocale(locale: Locale): Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  status: "idle",
  error: null,
  locale: "en",
  exerciseCount: 0,

  async boot({ open, dataset = DATASET } = {}) {
    if (get().status === "booting" || get().status === "ready") return;
    set({ status: "booting", error: null });
    try {
      const opener = open ?? (await import("@/db/expo")).openExpoDb;
      const { repos: r } = await bootDatabase(() => opener(), dataset);
      const saved = await r.settings.get<string | null>(LOCALE_KEY, null);
      const locale = isLocale(saved) ? saved : deviceLocale();
      setActiveLocale(locale);
      await useLogStore.getState().hydrate();
      await Promise.all([useTrainStore.getState().hydrate(), useSessionStore.getState().hydrate(), useProfileStore.getState().hydrate(), useCardioStore.getState().hydrate()]);
      set({ status: "ready", locale, exerciseCount: await r.exercises.count() });
    } catch (e) {
      set({ status: "error", error: e instanceof Error ? e.message : String(e) });
    }
  },

  async setLocale(locale) {
    setActiveLocale(locale);
    set({ locale });
    await repos().settings.set(LOCALE_KEY, locale);
  },
}));
