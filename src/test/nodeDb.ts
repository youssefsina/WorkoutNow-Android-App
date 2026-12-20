/// <reference types="node" />
// Test driver: runs the app's real SQL on Node's built-in SQLite (node:sqlite, Node 22.5+).
// Transactions are serialised with a promise chain, like the exclusive transactions on device.
import type { BindValue, Db } from "@/db/types";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");

export interface NodeDb extends Db {
  close(): void;
}

export function openNodeDb(path = ":memory:"): NodeDb {
  const raw = new DatabaseSync(path);
  raw.exec("PRAGMA foreign_keys = ON;");
  let chain: Promise<unknown> = Promise.resolve();

  const base = (inTx: boolean): Db => {
    const db: Db = {
      execAsync: async (sql) => void raw.exec(sql),
      runAsync: async (sql, params: BindValue[] = []) => {
        const r = raw.prepare(sql).run(...params);
        return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
      },
      getFirstAsync: async <T>(sql: string, params: BindValue[] = []) =>
        ((raw.prepare(sql).get(...params) as T | undefined) ?? null),
      getAllAsync: async <T>(sql: string, params: BindValue[] = []) => raw.prepare(sql).all(...params) as T[],
      transaction: (task) => {
        if (inTx) return task(db);
        const run = chain.then(async () => {
          raw.exec("BEGIN IMMEDIATE");
          try {
            await task(base(true));
            raw.exec("COMMIT");
          } catch (e) {
            raw.exec("ROLLBACK");
            throw e;
          }
        });
        chain = run.catch(() => undefined);
        return run;
      },
    };
    return db;
  };

  return Object.assign(base(false), { close: () => raw.close() });
}
