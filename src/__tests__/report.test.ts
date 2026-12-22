// The PDF report: what is in it, in every language, and how it is made and shared.
import { Directory } from "expo-file-system";
import { printToFileAsync } from "expo-print";
import { shareAsync } from "expo-sharing";
import type { LoggedSession } from "@/core/types";
import { DATASET } from "@/data/dataset";
import { repos, resetDatabaseForTests } from "@/db";
import { loadReportData } from "@/features/me/report/data";
import { ATTEMPTS, createReport, RETRY_AFTER, saveReport, SETTLE, shareReport } from "@/features/me/report/export";
import { escapeHtml, reportHtml } from "@/features/me/report/html";
import { setActiveLocale, type Locale } from "@/i18n";
import { useAppStore } from "@/stores/app";
import { useLogStore } from "@/stores/log";
import { useProfileStore } from "@/stores/profile";
import { useSessionStore } from "@/stores/session";
import { sampleSession } from "@/test/helpers";
import { openNodeDb } from "@/test/nodeDb";

const files = (jest.requireMock("expo-file-system") as { File: { __files: Map<string, string> } }).File.__files;
const offlineFetch = (globalThis as unknown as { __offlineFetch: jest.Mock }).__offlineFetch;
const assets = { regular: "REG", semibold: "SEMI", display: "DISP", logo: "LOGO" };

const NOW = new Date(2026, 11, 22, 20);
const at = (day: number, hour = 9, month = 11) => new Date(2026, month, day, hour).toISOString();
const rower = (id: string, day: number, over: Partial<LoggedSession> = {}): LoggedSession =>
  sampleSession({
    id, kind: "cardio", title: "Norwegian 4×4 · Rower", completedAt: at(day, 18), durationMin: 40, volumeKg: 0, exercises: [], goal: undefined,
    cardio: { sessionId: "norwegian-4x4", modality: "Rower", machine: "row", zoneMinutes: [5, 19, 0, 0, 16], kcal: 412 },
    ...over,
  });

/** The text a reader sees: no styles, tags or direction marks. */
const visible = (html: string) =>
  html
    .replace(/<style>[\s\S]*?<\/style>|<title>.*?<\/title>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/[\u2066-\u2069]/g, "")
    .replace(/[\u00a0\u202f]/g, " ")
    .replace(/\s+/g, " ");
const report = async (locale: Locale = "en") => {
  setActiveLocale(locale);
  const html = reportHtml(await loadReportData(NOW), assets);
  return { html, text: visible(html) };
};

const profile = { sex: "male", age: 30, heightCm: 180, weightKg: 80, activity: "moderate", goal: "lose", targetWeightKg: 76, experience: "intermediate", daysPerWeek: 4, plan: "upper-lower", planSince: "2026-12-07" } as const;
async function fill() {
  useProfileStore.getState().update(profile);
  const log = useLogStore.getState();
  await log.saveSession(sampleSession({ id: "s1", completedAt: at(21) }));
  await log.saveSession(sampleSession({ id: "s2", completedAt: at(3, 9, 9), title: "Old push" }));
  await log.saveSession(rower("c1", 22));
  await log.toggleFavorite({ id: "Push_Up", name: "Push-Up" });
  for (const [day, kg] of [[1, 82], [8, 81.4], [15, 80.7], [22, 80]] as const) await log.logWeight(`2026-12-${String(day).padStart(2, "0")}`, kg);
}

beforeEach(async () => {
  jest.clearAllMocks();
  files.clear();
  resetDatabaseForTests();
  useAppStore.setState({ status: "idle", error: null, locale: "en", exerciseCount: 0 });
  useProfileStore.setState({ profile: {}, hydrated: false });
  useSessionStore.setState({ active: null, unit: "kg", hydrated: false });
  useLogStore.setState({ sessions: [], older: [], total: 0, favorites: [], weights: [], pendingSync: 0, hydrated: false });
  await useAppStore.getState().boot({ open: async () => openNodeDb(), dataset: DATASET });
  setActiveLocale("en");
});

describe("content", () => {
  it("has every section, with the numbers of the app", async () => {
    await fill();
    const { text } = await report();
    for (const part of [
      "Training report Generated 22 Dec 2026 3 Oct 2026 – 22 Dec 2026",
      "Workouts 3 Last 30 days 2 Training time 2.2 h Weight lifted 3,220 kg Cardio 40 min",
      "Goal Lose weight Sex / age Male, 30 years Height 180 cm Current weight 80 kg Target weight 76 kg BMI 24.7 · Healthy range",
      "Calories 2,260 kcal/day Maintenance 2,759 kcal/day Protein 128–176 g/day Cardio 250 min/week Strength days 4 per week Healthy pace Lose 0.4–0.8 kg per week",
      "Training split Upper / Lower · Followed since 7 Dec 2026",
      "Monday Upper A · Heavy Chest, Lats",
      "Wednesday Rest –",
      "Weight log 4 entries 82 kg on 1 Dec 2026 to 80 kg on 22 Dec 2026 (−2 kg)",
      "Trend: −0.7 kg per week",
      "22 Dec 2026 80 kg −0.7 kg 15 Dec 2026 80.7 kg −0.7 kg 8 Dec 2026 81.4 kg −0.6 kg 1 Dec 2026 82 kg –",
      "Sessions 1 Total time 40 min Average session 40 min Longest session 40 min Moderate minutes this week 51 of 250 min Estimated calories 412 kcal",
      "Personal bests Estimated 1-rep max (Epley) Exercise Best set Est. 1RM Date Barbell Bench Press 8 × 62.5 kg 79.2 kg 21 Dec 2026",
      "Workout history 2 strength · 1 cardio Norwegian 4×4 · Rower 22 Dec 2026 · 40 min Z1",
      "Push 21 Dec 2026 · 45 min · 1,610 kg Barbell Bench Press 8 × 60 kg · 8 × 62.5 kg Push-Up 15 reps",
      "Saved exercises 1 Push-Up",
    ])
      expect(text).toContain(part);
  });

  it("uses pounds when the app does", async () => {
    await fill();
    useSessionStore.getState().setUnit("lb");
    const { text } = await report();
    expect(text).toContain("Current weight 176.4 lb Target weight 167.6 lb");
    expect(text).toContain("8 × 137.8 lb 174.5 lb");
    expect(text).toContain("(−4.4 lb)");
    expect(text).not.toMatch(/\d kg/);
  });

  it("says what is missing instead of guessing", async () => {
    const { html, text } = await report();
    for (const part of [
      "Goal Not set Sex / age – Height – Current weight – Target weight – BMI – Experience – Activity –",
      "Calories Add sex, age, height and weight Maintenance – Protein – ",
      "No split followed.",
      "No weigh-ins logged yet.",
      "No cardio sessions logged yet.",
      "Log weights on your sets to see personal bests.",
      "No workouts logged yet.",
    ])
      expect(text).toContain(part);
    expect(text).not.toMatch(/undefined|null|NaN|Infinity/);
    expect(html).not.toContain("<svg");
    // With only the training days known, it can still suggest a split.
    useProfileStore.getState().update({ daysPerWeek: 4 });
    expect((await report()).text).toContain("No split followed. Suggested for this profile: Upper / Lower.");
  });

  it.each([
    ["fr", "ltr", ["Rapport d'entraînement Généré le 22 déc. 2026", "Perdre du poids", "Homme, 30 ans", "2 260 kcal/jour", "82 kg le 1 déc. 2026 à 80 kg le 22 déc. 2026 (−2 kg)", "lundi Haut A", "Tendance : −0,7 kg par semaine", "Temps par zone", "Développé couché à la barre"]],
    ["ar", "rtl", ["تقرير التدريب", "إنقاص الوزن", "ذكر، 30 سنة", "80 كغ", "الإثنين علوي أ", "الوقت في المناطق", "سجل التمارين"]],
  ] as const)("is complete in %s", async (locale, dir, parts) => {
    await fill();
    const { html, text } = await report(locale);
    expect(html).toContain(`<html lang="${locale}" dir="${dir}">`);
    for (const part of parts) expect(text).toContain(part);
    expect(text).not.toMatch(/\{\w+\}|\b(me|report|mobile|splits)\.[a-z_]+\b/);
    // Western digits, as everywhere in the app.
    expect(text).not.toMatch(/[\u0660-\u0669]/);
  });

  it("prints names as text, whatever is in them", async () => {
    const title = `<img src=x onerror="alert('1')"> & more`;
    await useLogStore.getState().saveSession(sampleSession({ title, exercises: [{ id: "custom", name: "<b>Row</b>", sets: [{ reps: 5, weightKg: 50 }] }] }));
    const { html, text } = await report();
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<b>Row</b>");
    expect(text).toContain(title);
    expect(escapeHtml(`<>&"'`)).toBe("&#60;&#62;&#38;&#34;&#39;");
  });

  it("covers the whole history, not only what the app keeps in memory", async () => {
    for (let i = 0; i < 230; i++) await repos().sessions.save(sampleSession({ id: `s${i}`, completedAt: new Date(2026, 0, 1 + Math.floor(i / 2), 10).toISOString(), title: `Workout ${i}` }));
    const { html, text } = await report();
    expect(html.match(/<article>/g)).toHaveLength(230);
    for (const i of [0, 1, 115, 229]) expect(text).toContain(`Workout ${i} `);
  });
});

describe("making the file", () => {
  it("is made on the device: fonts, logo and chart inside, nothing fetched", async () => {
    await fill();
    const file = await createReport();
    expect(file.name).toMatch(/^workoutnow-report-\d{4}-\d{2}-\d{2}\.pdf$/);
    const [options] = jest.mocked(printToFileAsync).mock.calls[0];
    expect(options).toMatchObject({ width: 595, height: 842, textZoom: 100 });
    const html = options!.html!;
    expect(html.match(/src:url\(data:font\/ttf;base64,base64\(/g)).toHaveLength(3);
    expect(html).toContain('src="data:image/png;base64,base64(');
    expect(html).toContain("<svg");
    expect(html).not.toMatch(/https?:\/\/|<script|<link|@import/);
    expect(html).toMatch(/^[\n -~]+$/);
    expect(offlineFetch).not.toHaveBeenCalled();
  });

  it("keeps only the latest report", async () => {
    await createReport();
    const file = await createReport();
    expect([...files.keys()]).toEqual([file.uri]);
  });

  // On Android, a print whose WebView is garbage collected never finishes.
  it("tries again when a print hangs, and takes the first that finishes", async () => {
    jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
    try {
      const print = jest.mocked(printToFileAsync);
      /** Up to the first print. */
      const settle = async () => {
        for (let i = 0; i < 20; i++) await new Promise(setImmediate);
        await jest.advanceTimersByTimeAsync(SETTLE);
      };
      let finishFirst!: (r: Awaited<ReturnType<typeof printToFileAsync>>) => void;
      print.mockReturnValueOnce(new Promise((r) => (finishFirst = r)));
      print.mockReturnValueOnce(new Promise(() => {}));
      const slow = createReport();
      await settle();
      await jest.advanceTimersByTimeAsync(RETRY_AFTER);
      expect(print).toHaveBeenCalledTimes(2);
      files.set("file:///cache/Print/slow.pdf", "slow");
      finishFirst({ uri: "file:///cache/Print/slow.pdf", numberOfPages: 1 });
      expect(files.get((await slow).uri)).toBe("slow");
      await jest.advanceTimersByTimeAsync(60_000);
      expect(print).toHaveBeenCalledTimes(2);

      print.mockClear();
      print.mockReturnValueOnce(new Promise(() => {}));
      const second = createReport();
      await settle();
      await jest.advanceTimersByTimeAsync(RETRY_AFTER);
      expect(files.get((await second).uri)).toContain("<!DOCTYPE html>");

      print.mockClear();
      for (let i = 0; i < ATTEMPTS; i++) print.mockReturnValueOnce(new Promise(() => {}));
      const never = createReport();
      const failed = expect(never).rejects.toThrow("The print never finished");
      await settle();
      await jest.advanceTimersByTimeAsync(60_000);
      await failed;
      expect(print).toHaveBeenCalledTimes(ATTEMPTS);
    } finally {
      jest.useRealTimers();
    }
  });

  it("opens the share sheet with a PDF", async () => {
    await shareReport();
    const [uri, options] = jest.mocked(shareAsync).mock.calls[0];
    expect(files.has(uri)).toBe(true);
    expect(options).toMatchObject({ mimeType: "application/pdf", dialogTitle: "Your report" });
  });

  it("saves a copy in the folder the user picks", async () => {
    expect(await saveReport()).toBe(true);
    const saved = [...files.keys()].find((k) => k.startsWith("content://picked/"))!;
    expect(saved).toMatch(/workoutnow-report-.*\.pdf$/);
    expect(files.get(saved)).toContain("<!DOCTYPE html>");
  });

  it("does nothing when no folder is picked, and reports real failures", async () => {
    const pick = jest.mocked(Directory.pickDirectoryAsync);
    pick.mockRejectedValueOnce(Object.assign(new Error("Call to function 'FileSystem.pickDirectoryAsync' has been rejected.\n→ Caused by: The file picker was cancelled by the user"), { code: "ERR_VQ1" }));
    expect(await saveReport()).toBe(false);
    pick.mockRejectedValueOnce(new Error("no file app"));
    await expect(saveReport()).rejects.toThrow("no file app");
    jest.mocked(printToFileAsync).mockRejectedValueOnce(new Error("printer"));
    await expect(shareReport()).rejects.toThrow("printer");
    expect(shareAsync).not.toHaveBeenCalled();
  });
});
