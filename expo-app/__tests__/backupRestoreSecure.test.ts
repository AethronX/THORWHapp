/** @jest-environment node */
import { currencyFromCode } from '../src/core/currency';
import { SCHEMA_VERSION } from '../src/data/schema';
import { buildBackup } from '../src/domain/backup';
import { decryptBackup, encryptBackup, openWithKey, sealWithKey } from '../src/domain/backupCrypto';
import { AppController } from '../src/state/appController';
import { expenseTotal, incomeTotal } from '../src/state/selectors';
import { SqlJsDriver } from './helpers/sqlJsDriver';

/** D-240 — encrypted backup → restore, safety copy before restore, interrupted/invalid restore leaves data whole. */
const now = () => new Date(2026, 10, 20, 12);
const rnd = (n: number) => globalThis.crypto.getRandomValues(new Uint8Array(n));
const FAST = { N: 2 ** 14 };
const PW = 'a long enough passphrase';
let app: AppController;
const s = () => app.getState();
const food = () => s().categories.find((c) => c.key === 'food')!.id;
const exportJson = async () => JSON.stringify(buildBackup({ schemaVersion: SCHEMA_VERSION, now: now(), tables: await app.exportTables() }));
const snapshot = () => ({ income: incomeTotal(s()), spent: expenseTotal(s()), n: s().expenses.length, notes: s().expenses.map((e) => e.note).sort() });

beforeEach(async () => {
  app = new AppController(new SqlJsDriver(), now);
  await app.init();
  await app.completeOnboarding({ currency: currencyFromCode('OMR'), monthlyIncomeMinor: 1_200_000, incomeLabel: 'راتب' });
  await app.addExpense({ amountMinor: 18_750, categoryId: food(), date: { year: 2026, month: 11, day: 3 }, note: 'لولو' });
  await app.addExpense({ amountMinor: 4_200, categoryId: food(), date: { year: 2026, month: 11, day: 5 }, note: 'قهوة' });
});
afterEach(() => app.dispose());

test('encrypted backup → change data → decrypt → restore: everything reads back exactly', async () => {
  const file = await encryptBackup(await exportJson(), PW, rnd, FAST);
  const before = snapshot();
  await app.addExpense({ amountMinor: 99_000, categoryId: food(), date: { year: 2026, month: 11, day: 9 }, note: 'خطأ' });
  expect(snapshot()).not.toEqual(before);
  const opened = await decryptBackup(file, PW);
  expect(opened.ok).toBe(true);
  if (!opened.ok) return;
  expect((await app.restoreBackup(opened.text)).ok).toBe(true);
  expect(snapshot()).toEqual(before);
});

test('wrong password or a damaged file never reaches the database', async () => {
  const file = await encryptBackup(await exportJson(), PW, rnd, FAST);
  const before = snapshot();
  expect((await decryptBackup(file, 'not the passphrase')).ok).toBe(false);
  const env = JSON.parse(file);
  expect((await decryptBackup(JSON.stringify({ ...env, ct: env.ct.slice(0, -4) }), PW)).ok).toBe(false);
  expect(snapshot()).toEqual(before);
});

test('a safety copy of the CURRENT data is handed over before anything is replaced', async () => {
  const backup = await exportJson();
  await app.addExpense({ amountMinor: 7_000, categoryId: food(), date: { year: 2026, month: 11, day: 8 }, note: 'after backup' });
  const withExtra = snapshot();
  let copy = '';
  let seenDuringHook = -1;
  await app.restoreBackup(backup, { beforeReplace: async (json) => { copy = json; seenDuringHook = s().expenses.length; } });
  expect(seenDuringHook).toBe(withExtra.n); // still the old data when the hook ran
  expect(snapshot().n).toBe(withExtra.n - 1); // now replaced by the backup
  // The safety copy is itself a restorable backup that brings the pre-restore state back.
  await app.restoreBackup(copy);
  expect(snapshot()).toEqual(withExtra);
});

test('if the safety copy cannot be written, the restore does not start and nothing changes', async () => {
  const backup = await exportJson();
  await app.addExpense({ amountMinor: 7_000, categoryId: food(), date: { year: 2026, month: 11, day: 8 }, note: 'keep me' });
  const before = snapshot();
  await expect(app.restoreBackup(backup, { beforeReplace: async () => { throw new Error('disk full'); } })).rejects.toThrow('disk full');
  expect(snapshot()).toEqual(before);
  await app.dispose();
});

test('an invalid row in the middle of a restore rolls everything back — no partial replacement', async () => {
  const good = JSON.parse(await exportJson());
  const before = snapshot();
  // Tables restore in order; the bad row is in expenses, AFTER categories/incomes rows were already inserted.
  const bad = JSON.parse(JSON.stringify(good));
  bad.tables.expenses.push({ id: 9999, amount_minor: 100, category_id: 1 /* day, created_at missing: NOT NULL */ });
  await expect(app.restoreBackup(JSON.stringify(bad))).rejects.toBeDefined();
  expect(snapshot()).toEqual(before);
  // The same for a column this schema does not have, and for a dangling reference.
  const unknownCol = JSON.parse(JSON.stringify(good));
  unknownCol.tables.expenses[0].injected = 1;
  await expect(app.restoreBackup(JSON.stringify(unknownCol))).rejects.toBeDefined();
  const dangling = JSON.parse(JSON.stringify(good));
  dangling.tables.expenses[0].category_id = 424242;
  await expect(app.restoreBackup(JSON.stringify(dangling))).rejects.toBeDefined();
  expect(snapshot()).toEqual(before);
  // And the app still works after the failures.
  await app.addExpense({ amountMinor: 1_000, categoryId: food(), date: { year: 2026, month: 11, day: 10 }, note: 'still alive' });
  expect(snapshot().n).toBe(before.n + 1);
});

test('device-key safety copy round-trips through restore', async () => {
  const key = rnd(32);
  let sealed = '';
  const backup = await exportJson();
  await app.addExpense({ amountMinor: 7_000, categoryId: food(), date: { year: 2026, month: 11, day: 8 }, note: 'extra' });
  const withExtra = snapshot();
  await app.restoreBackup(backup, { beforeReplace: async (json) => { sealed = sealWithKey(json, key, rnd); } });
  expect(sealed).not.toContain('extra');
  const opened = openWithKey(sealed, key);
  expect(opened.ok).toBe(true);
  if (opened.ok) await app.restoreBackup(opened.text);
  expect(snapshot()).toEqual(withExtra);
});
