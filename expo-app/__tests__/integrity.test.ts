/** @jest-environment node */
/**
 * D-229 data reliability: upgrades keep user data, a failed operation leaves nothing half-written, and the
 * refund rules hold at the database. Synthetic amounts only.
 */
import { FinanceRepository } from '../src/data/repository';
import { migrate, migrateTo, SCHEMA_VERSION } from '../src/data/schema';
import { SqlJsDriver } from './helpers/sqlJsDriver';

const d = (day: number, month = 10, year = 2026) => ({ year, month, day });
const clock = () => new Date(2026, 9, 20, 12);

async function fresh() {
  const db = await new SqlJsDriver().open();
  await migrate(db);
  const repo = new FinanceRepository(db, clock);
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 500000, incomeLabel: 'x' });
  return { db, repo, cats: await repo.categories() };
}
const net = async (db: Awaited<ReturnType<typeof fresh>>['db']) =>
  (await db.first<{ s: number | null }>("SELECT SUM(CASE kind WHEN 'refund' THEN -amount_minor ELSE amount_minor END) AS s FROM expenses"))?.s ?? 0;

test('every old version upgrades to the current one and keeps its rows', async () => {
  for (let from = 1; from < SCHEMA_VERSION; from++) {
    const db = await new SqlJsDriver().open();
    await migrateTo(db, from);
    const cat = await db.first<{ id: number }>('SELECT id FROM categories ORDER BY id LIMIT 1');
    await db.run('INSERT INTO expenses (amount_minor, category_id, day, note, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)', [12345, cat!.id, '2026-10-05', 'old']);
    await migrate(db);
    expect((await db.first<{ user_version: number }>('PRAGMA user_version'))?.user_version).toBe(SCHEMA_VERSION);
    const row = await db.first<{ amount_minor: number; note: string }>('SELECT amount_minor, note FROM expenses');
    expect(row).toEqual({ amount_minor: 12345, note: 'old' });
    // Upgrading twice changes nothing.
    await migrate(db);
    expect((await db.first<{ n: number }>('SELECT COUNT(*) AS n FROM expenses'))?.n).toBe(1);
  }
});

test('deleting a purchase keeps its refund as money that came back (D-225 rule), and nothing else changes', async () => {
  const { db, repo, cats } = await fresh();
  const e = await repo.addExpense({ amountMinor: 10000, categoryId: cats[0].id, date: d(10), note: '' });
  await repo.addRefund({ amountMinor: 8000, date: d(11), note: '', refundOf: e });
  await repo.deleteExpense(e);
  expect(await net(db)).toBe(-8000);
  expect((await db.first<{ r: number | null }>("SELECT refund_of AS r FROM expenses WHERE kind = 'refund'"))?.r).toBeNull();
});

test('refunds can never exceed what was paid, and a refused refund leaves no row', async () => {
  const { db, repo, cats } = await fresh();
  const e = await repo.addExpense({ amountMinor: 10000, categoryId: cats[0].id, date: d(10), note: '' });
  await repo.addRefund({ amountMinor: 6000, date: d(11), note: '', refundOf: e });
  await expect(repo.addRefund({ amountMinor: 4001, date: d(12), note: '', refundOf: e })).rejects.toThrow('exceeds');
  expect((await db.first<{ n: number }>("SELECT COUNT(*) AS n FROM expenses WHERE kind = 'refund'"))?.n).toBe(1);
  await repo.addRefund({ amountMinor: 4000, date: d(12), note: '', refundOf: e });
  expect(await net(db)).toBe(0);
});

test('a failed write inside a transaction rolls every step back', async () => {
  const { db, repo, cats } = await fresh();
  const before = await net(db);
  await expect(
    db.transaction(async (tx) => {
      await tx.run('INSERT INTO expenses (amount_minor, category_id, day, note, created_at, updated_at) VALUES (5000, ?, ?, ?, 1, 1)', [cats[0].id, '2026-10-02', 'half']);
      await tx.run('INSERT INTO expenses (amount_minor, category_id, day, note, created_at, updated_at) VALUES (-1, ?, ?, ?, 1, 1)', [cats[0].id, '2026-10-02', 'bad']);
    }),
  ).rejects.toBeTruthy();
  expect(await net(db)).toBe(before);
  expect((await repo.expensesFor({ year: 2026, month: 10 })).length).toBe(0);
});

test('transfers move money between accounts and never touch income or spending', async () => {
  const { db, repo } = await fresh();
  const a = await repo.accounts.add({ name: 'A', kind: 'bank', openingMinor: 100000, today: d(1) });
  const b = await repo.accounts.add({ name: 'B', kind: 'savings', openingMinor: 0, today: d(1) });
  await repo.accounts.addTransfer({ fromId: a, toId: b, amountMinor: 30000, day: d(12) });
  const bal = new Map((await repo.accounts.balances()).map((x) => [x.name, x.balanceMinor]));
  expect(bal.get('A')).toBe(70000);
  expect(bal.get('B')).toBe(30000);
  expect([...bal.values()].reduce((x, y) => x + y, 0)).toBe(100000); // the total never changes
  expect(await net(db)).toBe(0);
  await expect(repo.accounts.addTransfer({ fromId: a, toId: a, amountMinor: 1, day: d(12) })).rejects.toBeTruthy();
});

test('three-decimal OMR amounts, a leap day and a month boundary are stored exactly', async () => {
  const { db, repo, cats } = await fresh();
  await repo.addExpense({ amountMinor: 1, categoryId: cats[0].id, date: d(29, 2, 2028), note: '' }); // 0.001 OMR on 29 Feb 2028
  await repo.addExpense({ amountMinor: 999, categoryId: cats[0].id, date: d(31, 10), note: '' });
  await repo.addExpense({ amountMinor: 1000, categoryId: cats[0].id, date: d(1, 11), note: '' });
  expect((await repo.expensesFor({ year: 2028, month: 2 })).map((x) => x.amountMinor)).toEqual([1]);
  expect((await repo.expensesFor({ year: 2026, month: 10 })).map((x) => x.amountMinor)).toEqual([999]);
  expect((await repo.expensesFor({ year: 2026, month: 11 })).map((x) => x.amountMinor)).toEqual([1000]);
  expect(await net(db)).toBe(2000);
});
