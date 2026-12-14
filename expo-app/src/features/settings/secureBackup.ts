import { SCHEMA_VERSION } from '../../data/schema';
import { buildBackup } from '../../domain/backup';
import { decryptBackup, encryptBackup, isEncryptedBackup, type RandomBytes } from '../../domain/backupCrypto';

/**
 * D-240 — the pure flow behind encrypted export and restore. Everything native
 * (password dialog, random bytes, files) is injected so the logic is tested
 * without a device. Wrong password and a damaged file are deliberately the
 * same answer (see domain/backupCrypto).
 */

export type ReadResult =
  | { ok: true; text: string; wasEncrypted: boolean }
  | { ok: false; reason: 'cancelled' | 'wrongPasswordOrCorrupt' | 'malformed' | 'unsupportedParams' };

/** Turns a picked file into plain backup JSON, asking for the password only if the file is encrypted. */
export async function readBackupFile(text: string, askPassword: () => Promise<string | null>): Promise<ReadResult> {
  if (!isEncryptedBackup(text)) return { ok: true, text, wasEncrypted: false };
  const pw = await askPassword();
  if (pw == null) return { ok: false, reason: 'cancelled' };
  const opened = await decryptBackup(text, pw);
  if (opened.ok) return { ok: true, text: opened.text, wasEncrypted: true };
  return { ok: false, reason: opened.reason === 'notEncrypted' ? 'malformed' : opened.reason };
}

/** The exact JSON the app would write for a plain backup, then sealed with the user's password. */
export function encryptedBackupText(tables: Record<string, Record<string, unknown>[]>, now: Date, password: string, random: RandomBytes): Promise<string> {
  const json = JSON.stringify(buildBackup({ schemaVersion: SCHEMA_VERSION, now, tables }));
  return encryptBackup(json, password, random);
}
