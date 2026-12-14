/**
 * D-240 — opens the database under SQLCipher when the native build has it, and
 * moves an existing plaintext database into an encrypted file without ever
 * deleting the original before the copy is verified.
 *
 * Everything native is injected (`ProtectEnv`) so the ORDER of operations — the
 * part that protects data — is unit-tested with a fake. What the fake cannot
 * prove is SQLCipher itself: that needs a real dev/production build on a device.
 *
 * Modes returned:
 *  - encrypted                : keyed database, readable
 *  - migrated                 : a plaintext database was converted this launch
 *  - plain-unsupported        : this runtime has no SQLCipher (Expo Go, web) → unchanged behaviour
 *  - plain-migration-failed   : conversion failed and was rolled back; the plaintext database is intact and in use
 */

export interface RawDb {
  execAsync(sql: string): Promise<void>;
  getFirstAsync<T>(sql: string): Promise<T | null>;
  getAllAsync<T>(sql: string): Promise<T[]>;
  closeAsync(): Promise<void>;
}

export interface ProtectEnv {
  open(name: string): Promise<RawDb>;
  files: { exists(name: string): boolean; remove(name: string): void; move(from: string, to: string): void; pathOf(name: string): string };
  keys: { get(): Promise<string | null>; set(hex: string): Promise<void> };
  randomHex(bytes: number): string;
}

export type ProtectMode = 'encrypted' | 'migrated' | 'plain-unsupported' | 'plain-migration-failed';

export class DbKeyMissingError extends Error {
  constructor() {
    super('The database is encrypted but its key is not on this device.');
    this.name = 'DbKeyMissingError';
  }
}

const KEY_RE = /^[0-9a-f]{64}$/;
const SIDECARS = ['-wal', '-shm', '-journal'];

const keyPragma = (hex: string) => `PRAGMA key = "x'${hex}'";`;
const quote = (v: string) => `'${v.replace(/'/g, "''")}'`;

async function readable(db: RawDb): Promise<boolean> {
  try {
    await db.getFirstAsync('SELECT count(*) AS n FROM sqlite_master');
    return true;
  } catch {
    return false;
  }
}

async function openKeyed(env: ProtectEnv, name: string, hex: string): Promise<RawDb | null> {
  const db = await env.open(name);
  try {
    await db.execAsync(keyPragma(hex));
    if (await readable(db)) return db;
  } catch {
    // fall through: wrong key / not an encrypted file
  }
  await db.closeAsync().catch(() => undefined);
  return null;
}

async function openPlain(env: ProtectEnv, name: string): Promise<RawDb | null> {
  const db = await env.open(name);
  if (await readable(db)) return db;
  await db.closeAsync().catch(() => undefined);
  return null;
}

async function supportsCipher(env: ProtectEnv): Promise<boolean> {
  let probe: RawDb | null = null;
  try {
    probe = await env.open(':memory:');
    const row = await probe.getFirstAsync<Record<string, unknown>>('PRAGMA cipher_version');
    return !!row && Object.values(row).some((v) => typeof v === 'string' && v.length > 0);
  } catch {
    return false;
  } finally {
    await probe?.closeAsync().catch(() => undefined);
  }
}

async function tableCounts(db: RawDb): Promise<Record<string, number>> {
  const tables = await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
  const out: Record<string, number> = {};
  for (const t of tables) {
    const r = await db.getFirstAsync<{ n: number }>(`SELECT count(*) AS n FROM "${t.name.replace(/"/g, '""')}"`);
    out[t.name] = Number(r?.n ?? 0);
  }
  return out;
}

const userVersion = async (db: RawDb) => Number((await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0);

function removeAll(env: ProtectEnv, name: string) {
  for (const f of [name, ...SIDECARS.map((s) => name + s)]) {
    try {
      if (env.files.exists(f)) env.files.remove(f);
    } catch {
      // best effort
    }
  }
}

/** Converts `plain` (open, readable) into `<name>` encrypted. Returns the open keyed db, or null after a full rollback. */
async function migrate(env: ProtectEnv, name: string, hex: string, plain: RawDb): Promise<{ db: RawDb | null; plain: RawDb | null }> {
  const tmp = `${name}.enc-tmp`;
  const old = `${name}.plain-old`;
  removeAll(env, tmp);
  removeAll(env, old);
  try {
    await plain.execAsync('PRAGMA wal_checkpoint(TRUNCATE);').catch(() => undefined);
    const version = await userVersion(plain);
    const before = await tableCounts(plain);
    await plain.execAsync(`ATTACH DATABASE ${quote(env.files.pathOf(tmp))} AS enc KEY "x'${hex}'";`);
    await plain.execAsync("SELECT sqlcipher_export('enc');");
    await plain.execAsync(`PRAGMA enc.user_version = ${version};`);
    await plain.execAsync('DETACH DATABASE enc;');

    // Verify the copy BEFORE the original is touched.
    const copy = await openKeyed(env, tmp, hex);
    if (!copy) throw new Error('encrypted copy unreadable');
    const after = await tableCounts(copy);
    const copyVersion = await userVersion(copy);
    await copy.closeAsync();
    if (copyVersion !== version || JSON.stringify(after) !== JSON.stringify(before)) throw new Error('encrypted copy differs');

    // Swap: the plaintext file is kept (renamed) until the encrypted one has been opened as the live database.
    await plain.closeAsync();
    env.files.move(name, old);
    for (const s of SIDECARS) {
      try {
        if (env.files.exists(name + s)) env.files.remove(name + s); // a stale WAL must never be replayed onto the new file
      } catch {
        // best effort
      }
    }
    env.files.move(tmp, name);
    const live = await openKeyed(env, name, hex);
    if (live && JSON.stringify(await tableCounts(live)) === JSON.stringify(before)) {
      removeAll(env, old);
      return { db: live, plain: null };
    }
    await live?.closeAsync().catch(() => undefined);
    // Roll back: put the plaintext file back exactly as it was.
    removeAll(env, name);
    env.files.move(old, name);
    return { db: null, plain: await openPlain(env, name) };
  } catch {
    try {
      await plain.execAsync('DETACH DATABASE enc;').catch(() => undefined);
    } catch {
      // ignore
    }
    removeAll(env, tmp);
    if (!env.files.exists(name) && env.files.exists(old)) {
      env.files.move(old, name); // we died between the two moves: restore the original
      await plain.closeAsync().catch(() => undefined);
      return { db: null, plain: await openPlain(env, name) };
    }
    return { db: null, plain };
  }
}

export async function openProtected(env: ProtectEnv, name: string): Promise<{ db: RawDb; mode: ProtectMode }> {
  if (!(await supportsCipher(env))) {
    return { db: await env.open(name), mode: 'plain-unsupported' };
  }
  const existed = env.files.exists(name);
  const stored = await env.keys.get();
  const key = stored && KEY_RE.test(stored) ? stored : null;

  if (!existed) {
    const hex = key ?? env.randomHex(32);
    if (!key) await env.keys.set(hex);
    const db = await openKeyed(env, name, hex);
    if (!db) throw new Error('could not create the encrypted database');
    return { db, mode: 'encrypted' };
  }

  if (key) {
    const db = await openKeyed(env, name, key);
    if (db) return { db, mode: 'encrypted' };
  }
  const plain = await openPlain(env, name);
  if (!plain) throw new DbKeyMissingError(); // not readable as plaintext and not with our key: leave the file alone

  const hex = key ?? env.randomHex(32);
  if (!key) await env.keys.set(hex); // persisted BEFORE the copy exists, so a crash can never leave an encrypted file without its key
  const r = await migrate(env, name, hex, plain);
  if (r.db) return { db: r.db, mode: 'migrated' };
  return { db: r.plain ?? (await env.open(name)), mode: 'plain-migration-failed' };
}
