import { backupDue } from '../src/domain/backupReminder';

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 10);

test('nothing to save yet → no reminder', () => {
  expect(backupDue({ entries: 3, lastBackupAt: null, firstUseAt: now - 60 * DAY, now })).toBe(false);
});
test('a new user is not nagged in the first week', () => {
  expect(backupDue({ entries: 40, lastBackupAt: null, firstUseAt: now - 3 * DAY, now })).toBe(false);
  expect(backupDue({ entries: 40, lastBackupAt: null, firstUseAt: now - 8 * DAY, now })).toBe(true);
});
test('after a backup, again only after 30 days', () => {
  expect(backupDue({ entries: 40, lastBackupAt: now - 29 * DAY, firstUseAt: now - 90 * DAY, now })).toBe(false);
  expect(backupDue({ entries: 40, lastBackupAt: now - 30 * DAY, firstUseAt: now - 90 * DAY, now })).toBe(true);
});
test('unknown first-use date never reminds (nothing to measure from)', () => {
  expect(backupDue({ entries: 40, lastBackupAt: null, firstUseAt: null, now })).toBe(false);
});
