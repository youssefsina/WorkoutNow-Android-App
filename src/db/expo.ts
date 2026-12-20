// expo-sqlite driver for the app's Db interface.
import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";
import type { BindValue, Db } from "./types";

export const DATABASE_NAME = "workoutnow.db";

function wrap(conn: SQLiteDatabase, inTransaction = false): Db {
  const db: Db = {
    execAsync: (sql) => conn.execAsync(sql),
    runAsync: async (sql, params: BindValue[] = []) => {
      const r = await conn.runAsync(sql, params);
      return { lastInsertRowId: r.lastInsertRowId, changes: r.changes };
    },
    getFirstAsync: <T>(sql: string, params: BindValue[] = []) => conn.getFirstAsync<T>(sql, params),
    getAllAsync: <T>(sql: string, params: BindValue[] = []) => conn.getAllAsync<T>(sql, params),
    transaction: (task) =>
      inTransaction ? task(db) : conn.withExclusiveTransactionAsync((txn) => task(wrap(txn, true))),
  };
  return db;
}

export async function openExpoDb(name = DATABASE_NAME): Promise<Db> {
  const conn = await openDatabaseAsync(name);
  await conn.execAsync("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  return wrap(conn);
}
