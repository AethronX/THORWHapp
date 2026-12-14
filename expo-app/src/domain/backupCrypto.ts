/**
 * Authenticated encryption for backup files (D-240). No homemade cryptography: the primitives are the audited,
 * maintained `@noble/ciphers` (XChaCha20-Poly1305, an AEAD) and `@noble/hashes` (scrypt, a memory-hard KDF).
 * This file only chooses parameters, builds the envelope and checks it.
 *
 * Envelope (JSON, so it stays a text file the share sheet understands):
 *   { app: 'tharwati', format: 'enc1', kdf: 'scrypt', N, r, p, salt, cipher: 'xchacha20-poly1305', nonce, ct }
 *   salt (16 B), nonce (24 B) and ct are lowercase hex. ct = ciphertext || 16-byte Poly1305 tag.
 *   The header (everything except nonce and ct) is the AEAD's associated data: change any parameter and the tag fails.
 *
 * Password → key: scrypt(NFKC(password), salt, N = 2^15, r = 8, p = 1) → 32 bytes. 2^15 uses about 32 MiB.
 *   Decryption refuses parameters outside N ∈ {2^14 … 2^16}, r = 8, p = 1, so a crafted file cannot exhaust memory.
 *
 * Wrong password and a damaged file are indistinguishable by design (both fail the tag): one reason, one message.
 *
 * Device-key mode (`sealWithKey` / `openWithKey`) protects the automatic safety copy with a random 32-byte key kept in
 * platform-secure storage — no password, same AEAD, no KDF.
 *
 * Pure: randomness is injected (`RandomBytes`), so the caller uses the platform's CSPRNG (expo-crypto) and tests are
 * deterministic where they need to be. Not run on a real device yet — scrypt speed on a phone is unmeasured.
 */
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';

export type RandomBytes = (length: number) => Uint8Array;

export const ENC_FORMAT = 'enc1';
export const MIN_PASSWORD_LENGTH = 8;
export const SCRYPT_N = 2 ** 15;
const SCRYPT_N_MIN = 2 ** 14;
const SCRYPT_N_MAX = 2 ** 16;
const SALT_LEN = 16;
const NONCE_LEN = 24;
const KEY_LEN = 32;
const TAG_LEN = 16;

export type DecryptFailure = 'notEncrypted' | 'malformed' | 'unsupportedParams' | 'wrongPasswordOrCorrupt';

export class WeakPasswordError extends Error {
  constructor() {
    super('Password is too short');
    this.name = 'WeakPasswordError';
  }
}

interface Envelope {
  app: 'tharwati';
  format: typeof ENC_FORMAT;
  kdf: 'scrypt';
  N: number;
  r: number;
  p: number;
  salt: string;
  cipher: 'xchacha20-poly1305';
  nonce: string;
  ct: string;
}

const enc = new TextEncoder();
const dec = new TextDecoder('utf-8', { fatal: true });

/** The associated data: every envelope field that is not secret and not the message itself. */
const header = (e: Pick<Envelope, 'N' | 'r' | 'p' | 'salt'>) => enc.encode(`tharwati|${ENC_FORMAT}|scrypt|${e.N}|${e.r}|${e.p}|${e.salt}|xchacha20-poly1305`);

const passwordBytes = (password: string) => enc.encode(password.normalize('NFKC'));

const derive = (password: string, salt: Uint8Array, N: number, r: number, p: number) =>
  scryptAsync(passwordBytes(password), salt, { N, r, p, dkLen: KEY_LEN, asyncTick: 10 });

/** True when the text is one of our encrypted envelopes (cheap check; says nothing about the password). */
export function isEncryptedBackup(text: string): boolean {
  try {
    const o = JSON.parse(text) as { app?: unknown; format?: unknown };
    return !!o && typeof o === 'object' && o.app === 'tharwati' && o.format === ENC_FORMAT;
  } catch {
    return false;
  }
}

export async function encryptBackup(plaintext: string, password: string, random: RandomBytes, opts: { N?: number } = {}): Promise<string> {
  if (password.normalize('NFKC').length < MIN_PASSWORD_LENGTH) throw new WeakPasswordError();
  const N = opts.N ?? SCRYPT_N;
  const salt = random(SALT_LEN);
  const nonce = random(NONCE_LEN);
  const key = await derive(password, salt, N, 8, 1);
  const e = { N, r: 8, p: 1, salt: bytesToHex(salt) };
  const ct = xchacha20poly1305(key, nonce, header(e)).encrypt(enc.encode(plaintext));
  key.fill(0);
  const env: Envelope = { app: 'tharwati', format: ENC_FORMAT, kdf: 'scrypt', N, r: 8, p: 1, salt: e.salt, cipher: 'xchacha20-poly1305', nonce: bytesToHex(nonce), ct: bytesToHex(ct) };
  return JSON.stringify(env);
}

type Opened = { ok: true; text: string } | { ok: false; reason: DecryptFailure };

const isHex = (v: unknown, bytes?: number): v is string => typeof v === 'string' && /^(?:[0-9a-f]{2})*$/.test(v) && (bytes == null || v.length === bytes * 2);

export async function decryptBackup(file: string, password: string): Promise<Opened> {
  let o: Partial<Envelope>;
  try {
    o = JSON.parse(file) as Partial<Envelope>;
  } catch {
    return { ok: false, reason: 'notEncrypted' };
  }
  if (!o || typeof o !== 'object' || o.app !== 'tharwati' || o.format !== ENC_FORMAT) return { ok: false, reason: 'notEncrypted' };
  if (o.kdf !== 'scrypt' || o.cipher !== 'xchacha20-poly1305') return { ok: false, reason: 'unsupportedParams' };
  const { N, r, p } = o;
  if (typeof N !== 'number' || typeof r !== 'number' || typeof p !== 'number') return { ok: false, reason: 'malformed' };
  if (!Number.isInteger(N) || (N & (N - 1)) !== 0 || N < SCRYPT_N_MIN || N > SCRYPT_N_MAX || r !== 8 || p !== 1) return { ok: false, reason: 'unsupportedParams' };
  if (!isHex(o.salt, SALT_LEN) || !isHex(o.nonce, NONCE_LEN) || !isHex(o.ct) || o.ct.length < TAG_LEN * 2) return { ok: false, reason: 'malformed' };
  try {
    const key = await derive(password, hexToBytes(o.salt), N, r, p);
    try {
      const plain = xchacha20poly1305(key, hexToBytes(o.nonce), header({ N, r, p, salt: o.salt })).decrypt(hexToBytes(o.ct));
      return { ok: true, text: dec.decode(plain) };
    } finally {
      key.fill(0);
    }
  } catch {
    return { ok: false, reason: 'wrongPasswordOrCorrupt' };
  }
}

/** Device-key mode: `key` is 32 random bytes from secure storage. Output is hex(nonce ‖ ct); the AAD binds the purpose. */
const KEY_MODE_AAD = enc.encode('tharwati|safety|xchacha20-poly1305');

export function sealWithKey(plaintext: string, key: Uint8Array, random: RandomBytes): string {
  if (key.length !== KEY_LEN) throw new Error('Key must be 32 bytes');
  const nonce = random(NONCE_LEN);
  const ct = xchacha20poly1305(key, nonce, KEY_MODE_AAD).encrypt(enc.encode(plaintext));
  return JSON.stringify({ app: 'tharwati', format: 'safety1', nonce: bytesToHex(nonce), ct: bytesToHex(ct) });
}

export function openWithKey(file: string, key: Uint8Array): Opened {
  try {
    const o = JSON.parse(file) as { app?: unknown; format?: unknown; nonce?: unknown; ct?: unknown };
    if (o.app !== 'tharwati' || o.format !== 'safety1') return { ok: false, reason: 'notEncrypted' };
    if (!isHex(o.nonce, NONCE_LEN) || !isHex(o.ct) || o.ct.length < TAG_LEN * 2) return { ok: false, reason: 'malformed' };
    return { ok: true, text: dec.decode(xchacha20poly1305(key, hexToBytes(o.nonce), KEY_MODE_AAD).decrypt(hexToBytes(o.ct))) };
  } catch {
    return { ok: false, reason: 'wrongPasswordOrCorrupt' };
  }
}
