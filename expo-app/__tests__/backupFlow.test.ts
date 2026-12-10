/** @jest-environment node */
import { currencyFromCode } from '../src/core/currency';
import { AppController } from '../src/state/appController';
import { backupIsDue } from '../src/state/selectors';
import { SqlJsDriver } from './helpers/sqlJsDriver';

let now: Date;
let app: AppController;
const s = () => app.getState();

beforeEach(async () => {
  now = new Date(2026, 9, 1, 9);
  app = new AppController(new SqlJsDriver(), () => now);
  await app.init();
  await app.completeOnboarding({ currency: currencyFromCode('OMR') });
});
afterEach(() => app.dispose());

test('reminder appears after a week of use with enough entries, and clears once a copy is shared (D-174)', async () => {
  const cat = s().categories[0].id;
  for (let i = 0; i < 12; i++) await app.addExpense({ amountMinor: 1000, categoryId: cat, date: { year: 2026, month: 10, day: 1 }, note: '' });
  expect(backupIsDue(s(), now.getTime())).toBe(false); // first day
  now = new Date(2026, 9, 10, 9);
  expect(backupIsDue(s(), now.getTime())).toBe(true);
  await app.markBackedUp();
  expect(s().lastBackupAt).toBe(now.getTime());
  expect(backupIsDue(s(), now.getTime())).toBe(false);
  expect(backupIsDue(s(), now.getTime() + 31 * 86_400_000)).toBe(true);
});

test('marking a backup records the time', async () => {
  await app.markBackedUp();
  const at = s().lastBackupAt;
  expect(at).not.toBeNull();
});
