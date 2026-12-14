import Constants from 'expo-constants';
import * as SQLite from 'expo-sqlite';

import type { Db, DbDriver, DbExecutor, SqlValue } from './db';

/**
 * A test build published with `npm run expo-go:fresh` carries a unique id (D-182) and opens its own empty database,
 * so it behaves like a brand-new user and never touches the real data in the same Expo Go. Normal builds: tharwati.db.
 */
const fresh = String(Constants.expoConfig?.extra?.fresh ?? '').replace(/[^0-9a-z]/gi, '');
export const DATABASE_NAME = fresh ? `tharwati-fresh-${fresh}.db` : 'tharwati.db';

function wrap(db: SQLite.SQLiteDatabase): DbExecutor {
  return {
    exec: (sql) => db.execAsync(sql),
    run: async (sql, params: SqlValue[] = []) => {
      const r = await db.runAsync(sql, params);
      return { lastInsertRowId: r.lastInsertRowId, changes: r.changes };
    },
    all: <T>(sql: string, params: SqlValue[] = []) => db.getAllAsync<T>(sql, params),
    first: <T>(sql: string, params: SqlValue[] = []) => db.getFirstAsync<T>(sql, params),
  };
}

/** expo-sqlite driver (works in Expo Go and in standalone builds). */
export const expoDbDriver: DbDriver = {
  async open(): Promise<Db> {
    const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
    // D-227: write-ahead log (the expo-sqlite recommendation): reads don't wait for writes, and a commit is one
    // append instead of a rewrite. NORMAL sync is crash-safe in WAL mode. Backups export rows, never the .db file,
    // so the WAL side file never matters for a copy.
    await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON;');
    return {
      ...wrap(db),
      async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
        let result: T | undefined;
        // Exclusive: queries inside run on `txn` only, so nothing else can
        // interleave with the transaction.
        await db.withExclusiveTransactionAsync(async (txn) => {
          result = await fn(wrap(txn));
        });
        return result as T;
      },
      close: () => db.closeAsync(),
    };
  },
  destroy: () => SQLite.deleteDatabaseAsync(DATABASE_NAME),
};
