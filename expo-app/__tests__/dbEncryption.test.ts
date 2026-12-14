/** @jest-environment node */
import { DbKeyMissingError, openProtected, type ProtectEnv, type RawDb } from '../src/data/dbEncryption';

/**
 * A FAKE of expo-sqlite + SQLCipher: it models only "a file is plain or keyed, reading needs the right key, export copies tables".
 * It proves the ORDER of operations (nothing deleted before the copy is verified, rollback restores the original, the key is
 * stored before the encrypted file exists). It does NOT prove SQLCipher — that needs a real native build.
 */
type FileState = { key: string | null; tables: Record<string, number[]>; version: number };
interface World { files: Map<string, FileState>; keyStore: string | null; cipher: boolean; ops: string[]; fail: { export?: boolean; dropRow?: boolean; badSwapOpen?: boolean } }

function makeWorld(over: Partial<World> = {}): World {
  return { files: new Map(), keyStore: null, cipher: true, ops: [], fail: {}, ...over };
}

function env(w: World): ProtectEnv {
  let swapped = false;
  const open = async (name: string): Promise<RawDb> => {
    w.ops.push(`open ${name}`);
    const mem = name === ':memory:';
    if (!mem && !w.files.has(name)) w.files.set(name, { key: null, tables: {}, version: 0 });
    let keyed: string | null = null;
    const attached = new Map<string, string | null>();
    const me = () => w.files.get(name)!;
    const ok = () => {
      if (mem) return;
      const f = me();
      if (Object.keys(f.tables).length === 0 && f.version === 0) f.key = keyed; // a brand-new empty file takes whatever key is set first
      if (f.key !== keyed) throw new Error('file is not a database');
      if (w.fail.badSwapOpen && swapped && name === 'app.db') throw new Error('boom');
    };
    return {
      async execAsync(sql) {
        const k = /PRAGMA key = "x'([0-9a-f]+)'"/.exec(sql);
        if (k) { keyed = k[1]; return; }
        const a = /ATTACH DATABASE '(.+)' AS enc KEY "x'([0-9a-f]+)'"/.exec(sql);
        if (a) { attached.set('enc', a[2]); const n = a[1].split('/').pop()!; w.files.set(n, { key: a[2], tables: {}, version: 0 }); attached.set('path', n); return; }
        if (sql.includes("sqlcipher_export('enc')")) {
          if (w.fail.export) throw new Error('export failed');
          const dst = w.files.get(attached.get('path')!)!;
          dst.tables = Object.fromEntries(Object.entries(me().tables).map(([t, r]) => [t, [...r]]));
          if (w.fail.dropRow) { const t = Object.keys(dst.tables)[0]; dst.tables[t].pop(); }
          return;
        }
        const v = /PRAGMA enc\.user_version = (\d+)/.exec(sql);
        if (v) { w.files.get(attached.get('path')!)!.version = Number(v[1]); return; }
      },
      async getFirstAsync<T>(sql: string) {
        if (sql === 'PRAGMA cipher_version') return (w.cipher ? { cipher_version: '4.6' } : null) as T;
        ok();
        if (sql.includes('FROM sqlite_master')) return { n: Object.keys(me().tables).length } as T;
        if (sql === 'PRAGMA user_version') return { user_version: me().version } as T;
        const m = /FROM "(.+)"$/.exec(sql);
        if (m) return { n: me().tables[m[1]].length } as T;
        return null;
      },
      async getAllAsync<T>() { ok(); return Object.keys(me().tables).sort().map((name) => ({ name })) as T[]; },
      async closeAsync() { w.ops.push(`close ${name}`); },
    };
  };
  return {
    open,
    files: {
      exists: (n) => w.files.has(n),
      remove: (n) => { w.ops.push(`remove ${n}`); w.files.delete(n); },
      move: (a, b) => { w.ops.push(`move ${a}->${b}`); w.files.set(b, w.files.get(a)!); w.files.delete(a); if (b === 'app.db') swapped = true; },
      pathOf: (n) => `/data/SQLite/${n}`,
    },
    keys: { get: async () => w.keyStore, set: async (h) => { w.ops.push('key.set'); w.keyStore = h; } },
    randomHex: (n) => 'ab'.repeat(n),
  };
}

const seedPlain = (w: World) => w.files.set('app.db', { key: null, tables: { expenses: [1, 2, 3], incomes: [1], goals: [] }, version: 6 });
const snap = (w: World, n: string) => JSON.stringify(w.files.get(n));

test('no SQLCipher in this runtime (Expo Go): untouched plain database', async () => {
  const w = makeWorld({ cipher: false }); seedPlain(w);
  const before = snap(w, 'app.db');
  const r = await openProtected(env(w), 'app.db');
  expect(r.mode).toBe('plain-unsupported');
  expect(snap(w, 'app.db')).toBe(before);
  expect(w.keyStore).toBeNull();
});

test('fresh install: key stored first, database created encrypted', async () => {
  const w = makeWorld();
  const r = await openProtected(env(w), 'app.db');
  expect(r.mode).toBe('encrypted');
  expect(w.keyStore).toMatch(/^[0-9a-f]{64}$/);
  expect(w.files.get('app.db')!.key).toBe(w.keyStore);
  expect(w.ops.indexOf('key.set')).toBeLessThan(w.ops.indexOf('open app.db'));
});

test('existing plaintext database is migrated: same rows, same user_version, key stored before the copy, original removed only at the end', async () => {
  const w = makeWorld(); seedPlain(w);
  const r = await openProtected(env(w), 'app.db');
  expect(r.mode).toBe('migrated');
  const f = w.files.get('app.db')!;
  expect(f.key).toBe(w.keyStore);
  expect(f.tables).toEqual({ expenses: [1, 2, 3], incomes: [1], goals: [] });
  expect(f.version).toBe(6);
  expect(w.files.has('app.db.plain-old')).toBe(false);
  expect(w.files.has('app.db.enc-tmp')).toBe(false);
  expect(w.ops.indexOf('key.set')).toBeLessThan(w.ops.findIndex((o) => o.startsWith('open app.db.enc-tmp')));
  // the plaintext file is only removed after the encrypted one was opened as the live database
  const removeOld = w.ops.indexOf('remove app.db.plain-old');
  const lastLiveOpen = w.ops.lastIndexOf('open app.db');
  expect(removeOld).toBeGreaterThan(lastLiveOpen);
});

test('second launch opens the encrypted file directly (no migration)', async () => {
  const w = makeWorld(); seedPlain(w);
  await openProtected(env(w), 'app.db');
  w.ops.length = 0;
  const r = await openProtected(env(w), 'app.db');
  expect(r.mode).toBe('encrypted');
  expect(w.ops.some((o) => o.includes('enc-tmp'))).toBe(false);
});

test('export failure: original untouched and still in use, temp copy removed', async () => {
  const w = makeWorld({ fail: { export: true } }); seedPlain(w);
  const before = snap(w, 'app.db');
  const r = await openProtected(env(w), 'app.db');
  expect(r.mode).toBe('plain-migration-failed');
  expect(snap(w, 'app.db')).toBe(before);
  expect(w.files.has('app.db.enc-tmp')).toBe(false);
});

test('copy with a missing row is rejected before the original is touched', async () => {
  const w = makeWorld({ fail: { dropRow: true } }); seedPlain(w);
  const before = snap(w, 'app.db');
  const r = await openProtected(env(w), 'app.db');
  expect(r.mode).toBe('plain-migration-failed');
  expect(snap(w, 'app.db')).toBe(before);
  expect(w.ops.some((o) => o.startsWith('move app.db->'))).toBe(false);
});

test('the swapped-in file cannot be opened: rolled back to the exact original plaintext', async () => {
  const w = makeWorld({ fail: { badSwapOpen: true } }); seedPlain(w);
  const orig = snap(w, 'app.db');
  const r = await openProtected(env(w), 'app.db');
  expect(r.mode).toBe('plain-migration-failed');
  expect(snap(w, 'app.db')).toBe(orig);
  expect(w.files.has('app.db.plain-old')).toBe(false);
});

test('encrypted file whose key is gone is never touched or replaced', async () => {
  const w = makeWorld();
  w.files.set('app.db', { key: 'cd'.repeat(32), tables: { expenses: [1] }, version: 6 });
  const before = snap(w, 'app.db');
  await expect(openProtected(env(w), 'app.db')).rejects.toBeInstanceOf(DbKeyMissingError);
  expect(snap(w, 'app.db')).toBe(before);
  expect(w.keyStore).toBeNull();
});
