import { Directory, File, Paths } from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { openWithKey, sealWithKey } from '../../domain/backupCrypto';

/**
 * D-240 — the automatic safety copy taken right before a restore replaces the
 * data. Sealed (XChaCha20-Poly1305) with a random 32-byte key that lives only
 * in the platform secure store (Keychain / Keystore), never next to the file.
 * The last KEEP copies are kept so a mistaken restore can be undone.
 */
const KEY_NAME = 'tharwati.safetyKey.v1';
const KEEP = 3;
const PREFIX = 'tharwati-safety-';

const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const fromHex = (h: string) => Uint8Array.from(h.match(/../g) ?? [], (x) => parseInt(x, 16));
const random = (n: number) => Crypto.getRandomBytes(n);

async function deviceKey(create: boolean): Promise<Uint8Array | null> {
  const have = await SecureStore.getItemAsync(KEY_NAME);
  if (have && /^[0-9a-f]{64}$/.test(have)) return fromHex(have);
  if (!create) return null;
  const k = random(32);
  await SecureStore.setItemAsync(KEY_NAME, toHex(k), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  return k;
}

function dir(): Directory {
  const d = new Directory(Paths.document, 'safety');
  if (!d.exists) d.create();
  return d;
}

function copies(): File[] {
  try {
    return dir()
      .list()
      .filter((f): f is File => f instanceof File && f.name.startsWith(PREFIX))
      .sort((a, b) => b.name.localeCompare(a.name));
  } catch {
    return [];
  }
}

/** Writes the sealed copy and verifies it reads back before returning; throws (→ restore aborts) otherwise. */
export async function writeSafetyCopy(currentBackupJson: string, now: Date): Promise<void> {
  const key = (await deviceKey(true))!;
  const sealed = sealWithKey(currentBackupJson, key, random);
  const file = new File(dir(), `${PREFIX}${now.getTime()}.json`);
  file.create({ overwrite: true });
  file.write(sealed);
  const back = openWithKey(await file.text(), key);
  if (!back.ok || back.text !== currentBackupJson) {
    try { file.delete(); } catch { /* the throw below is what matters */ }
    throw new Error('safety copy did not verify');
  }
  for (const old of copies().slice(KEEP)) {
    try { old.delete(); } catch { /* best effort */ }
  }
}

export function latestSafetyCopyDate(): Date | null {
  const f = copies()[0];
  const ms = f ? Number(f.name.slice(PREFIX.length).replace('.json', '')) : NaN;
  return Number.isFinite(ms) ? new Date(ms) : null;
}

/** The newest safety copy, opened with the device key; null when none exists or it cannot be opened. */
export async function readLatestSafetyCopy(): Promise<string | null> {
  const f = copies()[0];
  const key = await deviceKey(false);
  if (!f || !key) return null;
  const opened = openWithKey(await f.text(), key);
  return opened.ok ? opened.text : null;
}

/** Removes every safety copy and the key (delete-all-data). */
export async function clearSafetyCopies(): Promise<void> {
  for (const f of copies()) {
    try { f.delete(); } catch { /* best effort */ }
  }
  try { await SecureStore.deleteItemAsync(KEY_NAME); } catch { /* best effort */ }
}
