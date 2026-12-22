import fs from "fs";
import path from "path";
// Ported, platform-independent workout logic.
import { generate, replacement } from "@/core/generator";
import { prescribe, estimateMinutes, formatClock } from "@/core/training";
import { ZONES, estimateHrMax, zoneRange, zoneMinutes, CARDIO_SESSIONS, totalSeconds } from "@/core/cardio";
import { SPLITS } from "@/core/splits";
import { e1rm, bests } from "@/core/progress";
import { targets, bmi } from "@/core/profile";
import { DICTS, deviceLocale, pickLocale, setActiveLocale, translator } from "@/i18n";
import { sampleSession } from "@/test/helpers";

afterEach(() => setActiveLocale("en"));

describe("training", () => {
  it("prescribes sets, reps and rest by goal", () => {
    expect(prescribe("strength", "compound").reps).toMatch(/\d/);
    expect(prescribe("muscle", "isolation").sets).toBeGreaterThan(0);
    expect(formatClock(125)).toBe("2:05");
    expect(estimateMinutes([{ sets: 3, rest: 90 }])).toBeGreaterThan(0);
  });

  it("generates a varied workout that respects equipment and never repeats an exercise", () => {
    for (let i = 0; i < 20; i++) {
      const { exercises } = generate({ equipment: ["barbell", "dumbbell", "cable"], muscles: ["chest", "lats", "shoulders"], goal: "strength", count: 6 });
      expect(new Set(exercises.map((e) => e.id)).size).toBe(exercises.length);
      for (const e of exercises) expect(["barbell", "dumbbell", "cable"]).toContain(e.equipment);
    }
  });

  it("finds a swap for an exercise", () => {
    const { exercises } = generate({ equipment: ["dumbbell"], muscles: ["biceps"], goal: "muscle", count: 2 });
    const swap = replacement({ muscle: "biceps", equipment: ["dumbbell"], exclude: exercises.map((e) => e.id), goal: "muscle" });
    expect(swap?.id).toBeDefined();
    expect(exercises.map((e) => e.id)).not.toContain(swap!.id);
  });
});

describe("cardio", () => {
  it("has five ordered heart-rate zones", () => {
    expect(ZONES).toHaveLength(5);
    const hr = estimateHrMax(30);
    const ranges = ZONES.map((z) => zoneRange(z, hr));
    for (let i = 1; i < ranges.length; i++) expect(ranges[i][0]).toBeGreaterThanOrEqual(ranges[i - 1][0]);
  });

  it("sessions add up their phases", () => {
    for (const s of CARDIO_SESSIONS) {
      const phases = s.build();
      const mins = zoneMinutes(phases).reduce((a, b) => a + b, 0);
      // zoneMinutes rounds each of the five zones to 0.1 min (≤ 3 s each).
      expect(Math.abs(mins * 60 - totalSeconds(phases))).toBeLessThanOrEqual(15);
      expect(totalSeconds(phases)).toBeGreaterThan(0);
    }
  });
});

describe("progress and profile", () => {
  it("estimates one-rep max and personal bests", () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(100, 10)).toBeCloseTo(133.3, 0);
    expect(bests([sampleSession()]).get("Barbell_Bench_Press_-_Medium_Grip")).toBeDefined();
  });

  it("computes daily targets and BMI", () => {
    const p = { sex: "male" as const, age: 30, heightCm: 180, weightKg: 80, activity: "moderate" as const, goal: "muscle" as const };
    expect(targets(p).calories).toBeGreaterThan(2000);
    expect(bmi(p)!.value).toBeCloseTo(24.7, 1);
  });

  it("ships the weekly splits", () => {
    expect(SPLITS.length).toBeGreaterThanOrEqual(4);
  });
});

describe("i18n", () => {
  it("translates in English, French and Arabic with English fallback", () => {
    expect(translator("en")("nav.train")).toBe("Train");
    expect(translator("fr")("nav.train")).not.toBe("Train");
    expect(translator("ar")("common.exercises", { count: 654 })).toContain("654");
    expect(Object.keys(DICTS)).toEqual(["en", "fr", "ar"]);
  });

  it.each(["en", "fr", "ar"] as const)("calls the Train tab by its name in %s", (l) => {
    const t = translator(l);
    expect(t("me.following", { name: "PPL", days: 6 })).toContain(t("nav.train"));
  });

  it("has a text for every key used in the code", () => {
    const files = fs.readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/__tests__|^i18n/.test(f));
    const known = (key: string) => key.split(".").reduce<unknown>((d, k) => (d as Record<string, unknown> | undefined)?.[k], DICTS.en) !== undefined;
    const missing = files.flatMap((f) => [...fs.readFileSync(path.join("src", f), "utf8").matchAll(/\bt[r]?\(\s*"([\w.-]+)"/g)].map((m) => m[1]).filter((k) => !known(k)).map((k) => `${f}: ${k}`));
    expect(files.length).toBeGreaterThan(50);
    expect(missing).toEqual([]);
  });

  it("follows the active language in core helpers", () => {
    expect(ZONES[0].name).toBe(translator("en")("cardio.zones.1.name"));
    setActiveLocale("fr");
    expect(ZONES[0].name).toBe(translator("fr")("cardio.zones.1.name"));
    expect(ZONES[0].name).not.toBe(translator("en")("cardio.zones.1.name"));
  });

  it("picks the first supported device language", () => {
    expect(pickLocale(["de-DE", "fr-CA", "en"])).toBe("fr");
    expect(pickLocale(["ar-MA"])).toBe("ar");
    expect(pickLocale(["ja-JP"])).toBe("en");
    expect(["en", "fr", "ar"]).toContain(deviceLocale());
  });

  it("has every mobile string in every language", () => {
    // A plural entry ({ one, other, … }) is one key: Arabic legitimately has more forms than English.
    const isPlural = (v: object) => typeof (v as { other?: unknown }).other === "string";
    const keys = (o: object, p = ""): string[] =>
      Object.entries(o).flatMap(([k, v]) => (typeof v === "object" && !isPlural(v) ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
    const en = keys(DICTS.en.mobile).sort();
    expect(keys(DICTS.fr.mobile).sort()).toEqual(en);
    expect(keys(DICTS.ar.mobile).sort()).toEqual(en);
  });
});
