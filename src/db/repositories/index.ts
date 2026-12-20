import type { Db } from "../types";
import { exercisesRepository } from "./exercises";
import { favoritesRepository } from "./favorites";
import { sessionsRepository } from "./sessions";
import { settingsRepository } from "./settings";
import { syncQueueRepository } from "./syncQueue";
import { weightsRepository } from "./weights";

export function createRepositories(db: Db) {
  return {
    db,
    exercises: exercisesRepository(db),
    sessions: sessionsRepository(db),
    favorites: favoritesRepository(db),
    weights: weightsRepository(db),
    settings: settingsRepository(db),
    syncQueue: syncQueueRepository(db),
  };
}

export type Repositories = ReturnType<typeof createRepositories>;
export type { WeightEntry } from "./weights";
export type { OutboxEntry, SyncEntity, SyncOp } from "./syncQueue";
