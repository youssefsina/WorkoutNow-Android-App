// The subset of the expo-sqlite async API the app uses. Keeping it narrow lets tests run the
// real SQL against Node's built-in SQLite (see src/test/nodeDb.ts) instead of a mock.

export type BindValue = string | number | null;

export interface RunResult {
  lastInsertRowId: number;
  changes: number;
}

export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: BindValue[]): Promise<RunResult>;
  getFirstAsync<T>(sql: string, params?: BindValue[]): Promise<T | null>;
  getAllAsync<T>(sql: string, params?: BindValue[]): Promise<T[]>;
  /**
   * Runs `task` in an exclusive transaction. All statements of the transaction must go through
   * `tx`: on device it is a separate connection, so queries issued elsewhere meanwhile are not
   * pulled into it. Calling `transaction` on `tx` runs the nested task inline.
   * Code must not rely on ON DELETE CASCADE inside a transaction (the extra connection does not
   * enable foreign keys); delete child rows explicitly.
   */
  transaction(task: (tx: Db) => Promise<void>): Promise<void>;
}
