/**
 * When to remind the user to save a copy of their data (D-174). The data lives only on this phone, so a lost
 * or replaced phone loses everything unless a copy exists. Rules: only once there is something worth saving,
 * and not more often than needed.
 */
export const BACKUP_MIN_ENTRIES = 10;
export const BACKUP_EVERY_DAYS = 30;
/** After the first entries, wait a week before the first reminder so a new user is not nagged on day one. */
export const BACKUP_FIRST_WAIT_DAYS = 7;
const DAY_MS = 86_400_000;

export function backupDue(args: { entries: number; lastBackupAt: number | null; firstUseAt: number | null; now: number }): boolean {
  if (args.entries < BACKUP_MIN_ENTRIES) return false;
  if (args.lastBackupAt != null) return args.now - args.lastBackupAt >= BACKUP_EVERY_DAYS * DAY_MS;
  return args.firstUseAt != null && args.now - args.firstUseAt >= BACKUP_FIRST_WAIT_DAYS * DAY_MS;
}
