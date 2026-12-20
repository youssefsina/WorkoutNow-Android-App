// Forward-only schema migrations, tracked with SQLite's `PRAGMA user_version`.
// Never edit a shipped migration: append a new one. Each runs inside a transaction with its
// version bump, so a failure leaves the database on the previous version.
//
// Sync-ready tables (sessions, favorites, weights) share the same bookkeeping columns:
//   id          stable client-generated key (UUID, exercise id or YYYY-MM-DD), same on the server
//   updated_at  ISO-8601 UTC with milliseconds, set on every local write
//   deleted_at  tombstone; rows are soft-deleted so deletions can sync
//   rev         increments on each local write; tie-breaker for conflict resolution
//   synced_at   last time the server acknowledged this row (null = never)

import type { Db } from "./types";

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: "initial schema",
    sql: `
CREATE TABLE dataset_meta (
  key   TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE exercises (
  id           TEXT PRIMARY KEY NOT NULL,
  name         TEXT NOT NULL,
  level        TEXT NOT NULL,
  mechanic     TEXT NOT NULL,
  force        TEXT,
  equipment    TEXT NOT NULL,
  category     TEXT NOT NULL,
  primary_json TEXT NOT NULL,
  secondary_json TEXT NOT NULL,
  instructions_json TEXT NOT NULL,
  staple       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_exercises_equipment ON exercises (equipment);
CREATE INDEX idx_exercises_name ON exercises (name COLLATE NOCASE);

CREATE TABLE exercise_muscles (
  exercise_id TEXT NOT NULL REFERENCES exercises (id) ON DELETE CASCADE,
  muscle      TEXT NOT NULL,
  role        TEXT NOT NULL CHECK (role IN ('primary', 'secondary')),
  PRIMARY KEY (exercise_id, muscle, role)
) WITHOUT ROWID;
CREATE INDEX idx_exercise_muscles_muscle ON exercise_muscles (muscle, role);

CREATE TABLE exercise_translations (
  exercise_id TEXT NOT NULL REFERENCES exercises (id) ON DELETE CASCADE,
  locale      TEXT NOT NULL,
  name        TEXT NOT NULL,
  instructions_json TEXT NOT NULL,
  PRIMARY KEY (exercise_id, locale)
) WITHOUT ROWID;

CREATE TABLE sessions (
  id           TEXT PRIMARY KEY NOT NULL,
  kind         TEXT NOT NULL CHECK (kind IN ('strength', 'cardio')),
  title        TEXT NOT NULL,
  completed_at TEXT NOT NULL,
  duration_min INTEGER NOT NULL DEFAULT 0,
  volume_kg    REAL NOT NULL DEFAULT 0,
  goal         TEXT,
  cardio_json  TEXT,
  updated_at   TEXT NOT NULL,
  deleted_at   TEXT,
  rev          INTEGER NOT NULL DEFAULT 1,
  synced_at    TEXT
);
CREATE INDEX idx_sessions_completed ON sessions (completed_at DESC) WHERE deleted_at IS NULL;

CREATE TABLE session_exercises (
  session_id  TEXT NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
  position    INTEGER NOT NULL,
  exercise_id TEXT NOT NULL,
  name        TEXT NOT NULL,
  focus       TEXT,
  PRIMARY KEY (session_id, position)
) WITHOUT ROWID;
CREATE INDEX idx_session_exercises_exercise ON session_exercises (exercise_id);

CREATE TABLE session_sets (
  session_id TEXT NOT NULL,
  exercise_position INTEGER NOT NULL,
  position   INTEGER NOT NULL,
  reps       INTEGER NOT NULL,
  weight_kg  REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (session_id, exercise_position, position),
  FOREIGN KEY (session_id, exercise_position) REFERENCES session_exercises (session_id, position) ON DELETE CASCADE
) WITHOUT ROWID;

CREATE TABLE favorites (
  id          TEXT PRIMARY KEY NOT NULL,
  name        TEXT NOT NULL,
  focus       TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  deleted_at  TEXT,
  rev         INTEGER NOT NULL DEFAULT 1,
  synced_at   TEXT
);

CREATE TABLE weights (
  id          TEXT PRIMARY KEY NOT NULL,
  kg          REAL NOT NULL,
  updated_at  TEXT NOT NULL,
  deleted_at  TEXT,
  rev         INTEGER NOT NULL DEFAULT 1,
  synced_at   TEXT
);

CREATE TABLE settings (
  key        TEXT PRIMARY KEY NOT NULL,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE sync_queue (
  seq          INTEGER PRIMARY KEY AUTOINCREMENT,
  entity       TEXT NOT NULL CHECK (entity IN ('session', 'favorite', 'weight', 'settings')),
  entity_id    TEXT NOT NULL,
  op           TEXT NOT NULL CHECK (op IN ('upsert', 'delete')),
  payload_json TEXT,
  rev          INTEGER NOT NULL,
  created_at   TEXT NOT NULL,
  attempts     INTEGER NOT NULL DEFAULT 0,
  last_error   TEXT,
  next_attempt_at TEXT NOT NULL,
  UNIQUE (entity, entity_id)
);
CREATE INDEX idx_sync_queue_due ON sync_queue (next_attempt_at, seq);
`,
  },
];

export const LATEST_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

export async function schemaVersion(db: Db): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
  return row?.user_version ?? 0;
}

/** Applies pending migrations in order. Returns the versions applied. */
export async function migrate(db: Db, migrations: Migration[] = MIGRATIONS): Promise<number[]> {
  const current = await schemaVersion(db);
  const latest = migrations.length ? migrations[migrations.length - 1].version : 0;
  if (current > latest) {
    throw new Error(`Database schema v${current} is newer than this app (v${latest}). Update the app.`);
  }
  const applied: number[] = [];
  for (const m of migrations) {
    if (m.version <= current) continue;
    await db.transaction(async (tx) => {
      await tx.execAsync(m.sql);
      await tx.execAsync(`PRAGMA user_version = ${m.version}`);
    });
    applied.push(m.version);
  }
  return applied;
}
