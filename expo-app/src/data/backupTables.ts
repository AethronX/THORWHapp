/** Manual backup: export every table, and restore one all-or-nothing (D-054, D-058). */
import { BACKUP_TABLES, type BackupRow, type BackupTable } from '../domain/backup';
import type { Db } from './db';
import { SettingKeys } from './settingKeys';
import { ValidationError } from './validation';

/** Tables included in a backup (fixed list — never interpolate user input into SQL). */
/** One list for export and restore, so a table can never be backed up but not restored. */
const EXPORT_TABLES = BACKUP_TABLES;

  /** Every table, as stored, for a manual backup file. */
export async function exportTables(db: Db): Promise<Record<string, Record<string, unknown>[]>> {
    const out: Record<string, Record<string, unknown>[]> = {};
    // One transaction, so a write landing mid-export cannot produce a file
    // whose tables disagree with each other (D-054).
    await db.transaction(async (tx) => {
      for (const t of EXPORT_TABLES) out[t] = await tx.all<Record<string, unknown>>(`SELECT * FROM ${t} ORDER BY rowid`);
    });
    return out;
  }

  /**
   * Replaces EVERYTHING with the rows of a parsed backup, in one transaction
   * (D-058). Any failure — an unknown column, a row whose category does not
   * exist, a constraint — rolls the whole thing back and the current data is
   * left exactly as it was. Table names come from our own fixed list and every
   * column is checked against the real table, so nothing in the file is ever
   * spliced into SQL unchecked. This device's app-lock setting is kept: it
   * belongs to the phone, not to the data.
   */
export async function restoreTables(db: Db, tables: Partial<Record<BackupTable, BackupRow[]>>): Promise<void> {
    await db.transaction(async (tx) => {
      const keep = await tx.all<{ key: string; value: string }>('SELECT key, value FROM settings WHERE key = ?', [SettingKeys.appLock]);
      for (const t of [...BACKUP_TABLES].reverse()) await tx.run(`DELETE FROM ${t}`);
      for (const t of BACKUP_TABLES) {
        const rows = tables[t];
        if (!rows || rows.length === 0) continue;
        const columns = new Set((await tx.all<{ name: string }>(`PRAGMA table_info(${t})`)).map((c) => c.name));
        for (const row of rows) {
          const keys = Object.keys(row);
          if (keys.length === 0) throw new ValidationError(`Empty row in ${t}`);
          for (const k of keys) if (!columns.has(k)) throw new ValidationError(`Unknown column ${t}.${k}`);
          await tx.run(
            `INSERT INTO ${t} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
            keys.map((k) => row[k]),
          );
        }
      }
      await tx.run('DELETE FROM settings WHERE key = ?', [SettingKeys.appLock]);
      for (const r of keep) await tx.run('INSERT INTO settings (key, value) VALUES (?, ?)', [r.key, r.value]);
      // Verify BEFORE commit (THARWATI_AUDIT F-04): every row landed and every
      // reference points at a row that exists. Any doubt throws, and the
      // transaction rolls back to the data the user had.
      for (const t of BACKUP_TABLES) {
        if (t === 'settings') continue;
        const want = tables[t]?.length ?? 0;
        const got = await tx.first<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t}`);
        if ((got?.n ?? 0) !== want) throw new ValidationError(`Restore count mismatch in ${t}`);
      }
      const broken = await tx.all<{ table: string }>('PRAGMA foreign_key_check');
      if (broken.length > 0) throw new ValidationError(`Restore left ${broken.length} broken reference(s)`);
    });
  }
