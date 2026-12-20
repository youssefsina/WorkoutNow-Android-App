// Database lifecycle: open → migrate → seed, then expose repositories to the rest of the app.
import type { Dataset } from "@/data/dataset";
import { migrate } from "./migrations";
import { createRepositories, type Repositories } from "./repositories";
import { seedExercises, type SeedResult } from "./seed";
import type { Db } from "./types";

let current: Repositories | null = null;

export interface BootResult {
  repos: Repositories;
  migrations: number[];
  seed: SeedResult;
}

/** Prepares the database. Safe to call on every launch: migrations and seeding are idempotent. */
export async function bootDatabase(open: () => Promise<Db>, dataset: Dataset): Promise<BootResult> {
  const db = await open();
  const migrations = await migrate(db);
  const seed = await seedExercises(db, dataset);
  current = createRepositories(db);
  return { repos: current, migrations, seed };
}

/** Repositories for the open database. Throws if called before boot finishes. */
export function repos(): Repositories {
  if (!current) throw new Error("Database not ready: bootDatabase() has not completed.");
  return current;
}

export function resetDatabaseForTests() {
  current = null;
}

export type { Db } from "./types";
export type { Repositories } from "./repositories";
