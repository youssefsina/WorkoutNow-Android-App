import type { Dataset } from "@/data/dataset";
import { migrate } from "@/db/migrations";
import { createRepositories } from "@/db/repositories";
import type { LoggedSession } from "@/core/types";
import { openNodeDb } from "./nodeDb";

export async function freshRepos() {
  const db = openNodeDb();
  await migrate(db);
  return { db, repos: createRepositories(db) };
}

/** Controllable clock: each call to `tick` moves time forward. */
export function fakeClock(start = "2026-12-20T10:00:00.000Z") {
  let t = Date.parse(start);
  return {
    now: () => new Date(t).toISOString(),
    tick: (ms = 1000) => {
      t += ms;
    },
  };
}

export const tinyDataset = (checksum = "test-1"): Dataset => ({
  checksum,
  exercises: [
    { id: "Push_Up", name: "Push-Up", level: "beginner", mechanic: "compound", force: "push", equipment: "body only", primary: ["chest"], secondary: ["triceps", "shoulders"], category: "strength", instructions: ["Down.", "Up."] },
    { id: "Barbell_Curl", name: "Barbell Curl", level: "beginner", mechanic: "isolation", force: "pull", equipment: "barbell", primary: ["biceps"], secondary: [], category: "strength", instructions: ["Curl."] },
  ],
  translations: { fr: { Push_Up: { name: "Pompe", instructions: ["Descendre.", "Monter."] } } },
});

export const sampleSession = (over: Partial<LoggedSession> = {}): LoggedSession => ({
  id: "6f1c2d4e-8a9b-4c3d-9e2f-1a2b3c4d5e6f",
  kind: "strength",
  title: "Push",
  completedAt: "2026-12-19T18:30:00.000Z",
  durationMin: 45,
  volumeKg: 1610,
  goal: "muscle",
  exercises: [
    { id: "Barbell_Bench_Press_-_Medium_Grip", name: "Barbell Bench Press", focus: "chest", sets: [{ reps: 8, weightKg: 60 }, { reps: 8, weightKg: 62.5 }] },
    { id: "Push_Up", name: "Push-Up", sets: [{ reps: 15, weightKg: 0 }] },
  ],
  ...over,
});
