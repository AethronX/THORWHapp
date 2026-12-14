/** @jest-environment node */
import { buildBackup, parseBackup } from '../src/domain/backup';
import { decryptBackup, encryptBackup, isEncryptedBackup, MIN_PASSWORD_LENGTH, openWithKey, sealWithKey, WeakPasswordError } from '../src/domain/backupCrypto';

/** D-240 — authenticated encryption of backups. Low scrypt N in tests for speed; the default is covered once. */
const rnd = (n: number) => globalThis.crypto.getRandomValues(new Uint8Array(n));
const FAST = { N: 2 ** 14 };
const PW = 'correct horse battery';
const plain = JSON.stringify(buildBackup({ schemaVersion: 6, now: new Date(Date.UTC(2026, 11, 10)), tables: { expenses: [{ id: 1, amount_minor: 12345, note: 'قهوة' }] } }));

test('round trip returns the exact plaintext (Arabic text intact)', async () => {
  const file = await encryptBackup(plain, PW, rnd, FAST);
  expect(isEncryptedBackup(file)).toBe(true);
  expect(file).not.toContain('12345');
  expect(file).not.toContain('قهوة');
  const r = await decryptBackup(file, PW);
  expect(r).toEqual({ ok: true, text: plain });
  const parsed = parseBackup((r as { text: string }).text, 6);
  expect(parsed.ok).toBe(true);
});

test('the default parameters (scrypt N = 2^15) round-trip too', async () => {
  const file = await encryptBackup(plain, PW, rnd);
  expect(JSON.parse(file).N).toBe(32768);
  expect(await decryptBackup(file, PW)).toEqual({ ok: true, text: plain });
}, 60_000);

test('a wrong password is rejected, and so is a near miss (case, whitespace)', async () => {
  const file = await encryptBackup(plain, PW, rnd, FAST);
  for (const bad of ['wrong password here', PW.toUpperCase(), PW + ' ', ' ' + PW, '']) {
    expect(await decryptBackup(file, bad)).toEqual({ ok: false, reason: 'wrongPasswordOrCorrupt' });
  }
});

test('a flipped bit anywhere in the ciphertext is rejected', async () => {
  const env = JSON.parse(await encryptBackup(plain, PW, rnd, FAST));
  for (const at of [0, 10, env.ct.length / 2, env.ct.length - 2]) {
    const i = Math.floor(at / 2) * 2;
    const flipped = env.ct.slice(0, i) + (env.ct[i] === '0' ? '1' : '0') + env.ct.slice(i + 1);
    expect(await decryptBackup(JSON.stringify({ ...env, ct: flipped }), PW)).toEqual({ ok: false, reason: 'wrongPasswordOrCorrupt' });
  }
});

test('truncation, a changed nonce, a changed salt and changed parameters are all rejected', async () => {
  const env = JSON.parse(await encryptBackup(plain, PW, rnd, FAST));
  const bad = async (o: object) => decryptBackup(JSON.stringify({ ...env, ...o }), PW);
  expect((await bad({ ct: env.ct.slice(0, env.ct.length - 2) })).ok).toBe(false);
  expect(await bad({ nonce: '00'.repeat(24) })).toEqual({ ok: false, reason: 'wrongPasswordOrCorrupt' });
  expect(await bad({ salt: '00'.repeat(16) })).toEqual({ ok: false, reason: 'wrongPasswordOrCorrupt' });
  // N changed to another legal value: the key differs AND the header (associated data) differs.
  expect(await bad({ N: 2 ** 15 })).toEqual({ ok: false, reason: 'wrongPasswordOrCorrupt' });
});

test('malformed or hostile envelopes never reach the KDF', async () => {
  const env = JSON.parse(await encryptBackup(plain, PW, rnd, FAST));
  const bad = (o: object) => decryptBackup(JSON.stringify({ ...env, ...o }), PW);
  expect(await bad({ N: 2 ** 30 })).toEqual({ ok: false, reason: 'unsupportedParams' }); // memory bomb
  expect(await bad({ N: 1000 })).toEqual({ ok: false, reason: 'unsupportedParams' }); // not a power of two
  expect(await bad({ N: 2 ** 10 })).toEqual({ ok: false, reason: 'unsupportedParams' }); // too weak
  expect(await bad({ r: 64 })).toEqual({ ok: false, reason: 'unsupportedParams' });
  expect(await bad({ p: 16 })).toEqual({ ok: false, reason: 'unsupportedParams' });
  expect(await bad({ cipher: 'aes-gcm' })).toEqual({ ok: false, reason: 'unsupportedParams' });
  expect(await bad({ kdf: 'pbkdf2' })).toEqual({ ok: false, reason: 'unsupportedParams' });
  expect(await bad({ salt: 'zz' })).toEqual({ ok: false, reason: 'malformed' });
  expect(await bad({ nonce: 'aa' })).toEqual({ ok: false, reason: 'malformed' });
  expect(await bad({ ct: '' })).toEqual({ ok: false, reason: 'malformed' });
  expect(await bad({ N: '16384' })).toEqual({ ok: false, reason: 'malformed' });
  expect(await decryptBackup('not json', PW)).toEqual({ ok: false, reason: 'notEncrypted' });
  expect(await decryptBackup(plain, PW)).toEqual({ ok: false, reason: 'notEncrypted' }); // a plain backup is not an envelope
  expect(isEncryptedBackup(plain)).toBe(false);
});

test('every encryption uses a fresh salt and nonce (same input, different output)', async () => {
  const a = JSON.parse(await encryptBackup(plain, PW, rnd, FAST));
  const b = JSON.parse(await encryptBackup(plain, PW, rnd, FAST));
  expect(a.salt).not.toBe(b.salt);
  expect(a.nonce).not.toBe(b.nonce);
  expect(a.ct).not.toBe(b.ct);
});

test('short passwords are refused at encryption time; Unicode passwords are normalised (NFKC)', async () => {
  await expect(encryptBackup(plain, 'x'.repeat(MIN_PASSWORD_LENGTH - 1), rnd, FAST)).rejects.toBeInstanceOf(WeakPasswordError);
  const file = await encryptBackup(plain, 'كلمة-سر-طويلة-123', rnd, FAST);
  expect((await decryptBackup(file, 'كلمة-سر-طويلة-123')).ok).toBe(true);
  const composed = await encryptBackup(plain, 'café-password', rnd, FAST);
  expect((await decryptBackup(composed, 'café-password')).ok).toBe(true); // é typed as e + combining accent
});

describe('device-key mode (automatic safety copy)', () => {
  const key = rnd(32);
  test('round trip; wrong key and tampering are rejected', () => {
    const f = sealWithKey(plain, key, rnd);
    expect(f).not.toContain('12345');
    expect(openWithKey(f, key)).toEqual({ ok: true, text: plain });
    expect(openWithKey(f, rnd(32)).ok).toBe(false);
    const o = JSON.parse(f);
    expect(openWithKey(JSON.stringify({ ...o, ct: o.ct.slice(0, -2) + (o.ct.endsWith('00') ? '11' : '00') }), key).ok).toBe(false);
  });
  test('a password envelope is not accepted as a safety copy and vice versa', async () => {
    expect(openWithKey(await encryptBackup(plain, PW, rnd, FAST), key)).toEqual({ ok: false, reason: 'notEncrypted' });
    expect((await decryptBackup(sealWithKey(plain, key, rnd), PW)).ok).toBe(false);
  });
  test('the key must be 32 bytes', () => expect(() => sealWithKey(plain, new Uint8Array(16), rnd)).toThrow());
});
