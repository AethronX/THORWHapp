import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';

import type { Db, DbDriver, DbExecutor, SqlValue } from './db';
import { openProtected, type ProtectEnv } from './dbEncryption';

/**
 * A test build published with `npm run expo-go:fresh` carries a unique id (D-182) and opens its own empty database,
 * so it behaves like a brand-new user and never touches the real data in the same Expo Go. Normal builds: tharwati.db.
 */
const fresh = String(Constants.expoConfig?.extra?.fresh ?? '').replace(/[^0-9a-z]/gi, '');
export const DATABASE_NAME = fresh ? `tharwati-fresh-${fresh}.db` : 'tharwati.db';

const DB_KEY_NAME = 'tharwati.dbKey.v1';
const dirPath = () => String(SQLite.defaultDatabaseDirectory).replace(/^file:\/\//, '').replace(/\/$/, '');
const fileFor = (name: string) => new File(`file://${dirPath()}/${name}`);

/** D-240: the real expo-sqlite / SecureStore / file-system side of the (unit-tested) protect flow. */
const protectEnv: ProtectEnv = {
  open: (name) => SQLite.openDatabaseAsync(name),
  files: {
    exists: (n) => fileFor(n).exists,
    remove: (n) => fileFor(n).delete(),
    move: (a, b) => fileFor(a).move(fileFor(b)),
    pathOf: (n) => `${dirPath()}/${n}`,
  },
  keys: {
    get: () => SecureStore.getItemAsync(DB_KEY_NAME),
    set: (hex) => SecureStore.setItemAsync(DB_KEY_NAME, hex, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY }),
  },
  randomHex: (n) => Array.from(Crypto.getRandomBytes(n), (b) => b.toString(16).padStart(2, '0')).join(''),
};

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
    // D-240: SQLCipher when this build has it (dev/production builds); Expo Go has none, so it stays as before.
    const { db: raw } = await openProtected(protectEnv, DATABASE_NAME);
    const db = raw as unknown as SQLite.SQLiteDatabase;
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
  async setAside() {
    const kept = `${DATABASE_NAME.replace(/\.db$/, '')}-locked-${Date.now()}.db`;
    for (const side of ['', '-wal', '-shm', '-journal']) {
      if (protectEnv.files.exists(DATABASE_NAME + side)) protectEnv.files.move(DATABASE_NAME + side, kept + side);
    }
    return kept;
  },
  destroy: async () => {
    await SQLite.deleteDatabaseAsync(DATABASE_NAME);
    // The key goes with the data: a deleted database must not leave a usable key behind.
    await SecureStore.deleteItemAsync(DB_KEY_NAME).catch(() => undefined);
  },
};
