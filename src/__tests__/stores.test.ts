import { resetDatabaseForTests, repos } from "@/db";
import { activeLocale } from "@/i18n";
import { THEME_KEY, useAppStore } from "@/stores/app";
import { useLogStore } from "@/stores/log";
import { openNodeDb } from "@/test/nodeDb";
import { sampleSession, tinyDataset } from "@/test/helpers";

const reset = () => {
  resetDatabaseForTests();
  useAppStore.setState({ status: "idle", error: null, locale: "en", scheme: "dark", exerciseCount: 0 });
  useLogStore.setState({ sessions: [], favorites: [], weights: [], pendingSync: 0, hydrated: false });
};

describe("app store", () => {
  beforeEach(reset);

  it("boots the database and becomes ready", async () => {
    await useAppStore.getState().boot({ open: async () => openNodeDb(), dataset: tinyDataset() });
    expect(useAppStore.getState()).toMatchObject({ status: "ready", exerciseCount: 2, error: null });
    expect(useLogStore.getState().hydrated).toBe(true);
  });

  it("reports a boot failure instead of crashing", async () => {
    await useAppStore.getState().boot({ open: async () => Promise.reject(new Error("disk full")) });
    expect(useAppStore.getState()).toMatchObject({ status: "error", error: "disk full" });
  });

  it("persists the chosen language and restores it on the next boot", async () => {
    const db = openNodeDb();
    await useAppStore.getState().boot({ open: async () => db, dataset: tinyDataset() });
    await useAppStore.getState().setLocale("ar");
    expect(activeLocale()).toBe("ar");
    reset();
    await useAppStore.getState().boot({ open: async () => db, dataset: tinyDataset() });
    expect(useAppStore.getState().locale).toBe("ar");
  });

  it("starts dark, and restores the chosen theme on the next boot", async () => {
    const db = openNodeDb();
    await useAppStore.getState().boot({ open: async () => db, dataset: tinyDataset() });
    expect(useAppStore.getState().scheme).toBe("dark");
    await useAppStore.getState().setScheme("light");
    reset();
    await useAppStore.getState().boot({ open: async () => db, dataset: tinyDataset() });
    expect(useAppStore.getState().scheme).toBe("light");
  });

  it("ignores a damaged theme setting", async () => {
    const db = openNodeDb();
    await useAppStore.getState().boot({ open: async () => db, dataset: tinyDataset() });
    await repos().settings.set(THEME_KEY, "sepia");
    reset();
    await useAppStore.getState().boot({ open: async () => db, dataset: tinyDataset() });
    expect(useAppStore.getState()).toMatchObject({ status: "ready", scheme: "dark" });
  });

  it("shows a failure after the settings were read in the chosen language and theme", async () => {
    const db = openNodeDb();
    await useAppStore.getState().boot({ open: async () => db, dataset: tinyDataset() });
    await useAppStore.getState().setLocale("fr");
    await useAppStore.getState().setScheme("light");
    reset();
    const broken = jest.spyOn(useLogStore.getState(), "hydrate").mockRejectedValueOnce(new Error("disk I/O error"));
    await useAppStore.getState().boot({ open: async () => db, dataset: tinyDataset() });
    expect(useAppStore.getState()).toMatchObject({ status: "error", locale: "fr", scheme: "light" });
    broken.mockRestore();
  });
});

describe("log store", () => {
  beforeEach(async () => {
    reset();
    await useAppStore.getState().boot({ open: async () => openNodeDb(), dataset: tinyDataset() });
  });

  it("writes through to SQLite and tracks pending sync", async () => {
    const log = useLogStore.getState();
    await log.saveSession(sampleSession());
    expect(await log.toggleFavorite({ id: "Push_Up", name: "Push-Up" })).toBe(true);
    await log.logWeight("2026-12-20", 80);
    const s = useLogStore.getState();
    expect(s.sessions).toHaveLength(1);
    expect(s.favorites).toEqual([{ id: "Push_Up", name: "Push-Up" }]);
    expect(s.weights).toEqual([{ date: "2026-12-20", kg: 80 }]);
    expect(s.pendingSync).toBe(3);
    expect(await repos().sessions.count()).toBe(1);

    await log.removeSession(sampleSession().id);
    await log.removeWeight("2026-12-20");
    expect(useLogStore.getState().sessions).toEqual([]);
    expect(useLogStore.getState().weights).toEqual([]);
  });
});
