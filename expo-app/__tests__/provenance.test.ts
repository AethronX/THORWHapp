/** @jest-environment node */
import { FinanceRepository } from '../src/data/repository';
import { migrate, migrateTo, SCHEMA_VERSION } from '../src/data/schema';
import { buildBackup, parseBackup } from '../src/domain/backup';
import { runRecurring } from '../src/state/autoPlans';
import { SqlJsDriver } from './helpers/sqlJsDriver';

/** D-240 — transaction provenance (schema v6). */
const clock = () => new Date(2026, 11, 10, 12);
const d = (day: number) => ({ year: 2026, month: 12, day });
const M = { year: 2026, month: 12 };

test('the schema is at v6', () => expect(SCHEMA_VERSION).toBe(6));

test('v5 → v6 keeps every row and marks the old ones unknown (never guessed)', async () => {
  const driver = new SqlJsDriver();
  let db = await driver.open();
  await migrateTo(db, 5);
  const now = clock().getTime();
  await db.run("INSERT INTO expenses (amount_minor, category_id, day, note, created_at, updated_at) VALUES (12500, 2, '2026-12-01', 'old', ?, ?)", [now, now]);
  await db.run("INSERT INTO incomes (month, amount_minor, label, created_at, updated_at) VALUES ('2026-12', 800000, 'salary', ?, ?)", [now, now]);
  await db.close();

  db = await driver.open();
  await migrate(db);
  const repo = new FinanceRepository(db, clock);
  const [e] = await repo.expensesFor(M);
  expect(e).toEqual(expect.objectContaining({ amountMinor: 12500, note: 'old', source: 'unknown' }));
  const [i] = await repo.incomesFor(M);
  expect(i).toEqual(expect.objectContaining({ amountMinor: 800000, label: 'salary', source: 'unknown' }));
  await db.close();
});

test('new rows name their source; an explicit unknown is stored as manual (the app always knows)', async () => {
  const db = await new SqlJsDriver().open();
  await migrate(db);
  const repo = new FinanceRepository(db, clock);
  await repo.addExpense({ amountMinor: 1000, categoryId: 1, date: d(1), note: 'a' });
  await repo.addExpense({ amountMinor: 2000, categoryId: 1, date: d(2), note: 'b', source: 'sms' });
  await repo.addExpense({ amountMinor: 3000, categoryId: 1, date: d(3), note: 'c', source: 'import' });
  await repo.addExpense({ amountMinor: 4000, categoryId: 1, date: d(4), note: 'd', source: 'unknown' });
  const by = Object.fromEntries((await repo.expensesFor(M)).map((e) => [e.note, e.source]));
  expect(by).toEqual({ a: 'manual', b: 'sms', c: 'import', d: 'manual' });
  await repo.addIncome(M, 500000, 'x');
  await repo.addIncome(M, 600000, 'y', 'recurring');
  expect((await repo.incomesFor(M)).map((i) => i.source)).toEqual(['manual', 'recurring']);
  await db.close();
});

test('a refund is manual; a recurring plan posts with source recurring', async () => {
  const db = await new SqlJsDriver().open();
  await migrate(db);
  const repo = new FinanceRepository(db, clock);
  const id = await repo.addExpense({ amountMinor: 5000, categoryId: 1, date: d(1), note: 'buy' });
  await repo.addRefund({ amountMinor: 1000, date: d(2), note: 'back', refundOf: id });
  const plan = { id: 'p1', categoryId: 1, amountMinor: 9000, day: 5, note: 'rent', appliedThrough: '2026-11' };
  await runRecurring(repo, [plan], d(10), new Set([1]));
  const rows = await repo.expensesFor(M);
  expect(rows.find((e) => e.kind === 'refund')?.source).toBe('manual');
  expect(rows.find((e) => e.note === 'rent')?.source).toBe('recurring');
  await db.close();
});

test('provenance survives a backup round-trip; a backup from before v6 restores as unknown', async () => {
  const db = await new SqlJsDriver().open();
  await migrate(db);
  const repo = new FinanceRepository(db, clock);
  await repo.addExpense({ amountMinor: 2000, categoryId: 1, date: d(2), note: 'b', source: 'sms' });
  const file = JSON.stringify(buildBackup({ schemaVersion: SCHEMA_VERSION, now: clock(), tables: await repo.exportTables() }));
  const parsed = parseBackup(file, SCHEMA_VERSION);
  expect(parsed.ok).toBe(true);
  if (!parsed.ok) return;
  await repo.restoreTables(parsed.tables);
  expect((await repo.expensesFor(M))[0].source).toBe('sms');

  // The same data as a v5 file has no source column at all.
  const old = JSON.parse(file);
  for (const r of old.tables.expenses) delete r.source;
  for (const r of old.tables.incomes) delete r.source;
  old.schemaVersion = 5;
  const parsedOld = parseBackup(JSON.stringify(old), SCHEMA_VERSION);
  expect(parsedOld.ok).toBe(true);
  if (!parsedOld.ok) return;
  await repo.restoreTables(parsedOld.tables);
  expect((await repo.expensesFor(M))[0]).toEqual(expect.objectContaining({ amountMinor: 2000, source: 'unknown' }));
  await db.close();
});
