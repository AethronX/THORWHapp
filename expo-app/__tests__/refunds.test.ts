/** @jest-environment node */
// D-225: refunds — schema v5 migration, totals, balances, limits, and the unified history.
import { currencyFromCode } from '../src/core/currency';
import { FinanceRepository } from '../src/data/repository';
import { migrate, migrateTo, SCHEMA_VERSION } from '../src/data/schema';
import { AppController } from '../src/state/appController';
import { expenseTotal, incomeTotal, netCashFlow, refundedOf, savingsRate, spends, transactions, wealth } from '../src/state/selectors';
import { flowOf } from '../src/domain/transactions';
import { SqlJsDriver } from './helpers/sqlJsDriver';

let t = new Date(2026, 10, 20, 12).getTime();
const now = () => new Date(t);
const day = (d: number) => ({ year: 2026, month: 11, day: d });
let app: AppController;
const s = () => app.getState();
const cat = (key: string) => s().categories.find((c) => c.key === key)!.id;

beforeEach(async () => {
  t = new Date(2026, 10, 20, 12).getTime();
  app = new AppController(new SqlJsDriver(), now);
  await app.init();
  await app.completeOnboarding({ currency: currencyFromCode('OMR'), monthlyIncomeMinor: 500000, incomeLabel: 'salary' });
});
afterEach(() => app.dispose());

test('v4 → v5 keeps every expense as an expense, untouched', async () => {
  const drv = new SqlJsDriver();
  const db = await drv.open();
  await migrateTo(db, 4);
  const food = await db.first<{ id: number }>("SELECT id FROM categories WHERE key = 'food'");
  await db.run("INSERT INTO expenses (amount_minor, category_id, day, note, created_at, updated_at) VALUES (12345, ?, '2026-11-02', 'old', 1, 1)", [food!.id]);
  await migrate(db);
  expect((await db.first<{ user_version: number }>('PRAGMA user_version'))?.user_version).toBe(SCHEMA_VERSION);
  expect(await db.first('SELECT amount_minor, kind, refund_of FROM expenses')).toEqual({ amount_minor: 12345, kind: 'expense', refund_of: null });
  // The CHECK holds: no other kind can be written.
  await expect(db.run("UPDATE expenses SET kind = 'income'")).rejects.toThrow();
  await db.close();
});

test('a refund lowers its category and the month by exactly its amount, and is never income', async () => {
  const shoes = await app.addExpense({ amountMinor: 30000, categoryId: cat('shopping'), date: day(5), note: 'shoes' });
  await app.addRefund({ amountMinor: 12500, note: 'returned one pair', refundOf: shoes, date: day(9) });
  expect(expenseTotal(s())).toBe(17500);
  expect(incomeTotal(s())).toBe(500000);
  expect(spends(s()).find((x) => x.category.key === 'shopping')?.spentMinor).toBe(17500);
  expect(refundedOf(s(), shoes)).toBe(12500);
  // The refund row is stored once, positive on disk, read as negative.
  const rows = s().expenses.filter((e) => e.refundOf === shoes);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ kind: 'refund', amountMinor: -12500 });
  // Unified history: one expense, one refund, one income; flow nets the refund out of spending.
  const tx = transactions(s());
  expect(tx.map((x) => x.type).sort()).toEqual(['expense', 'income', 'refund']);
  expect(flowOf(tx)).toEqual({ incomeMinor: 500000, spentMinor: 17500, refundedMinor: 12500, netMinor: 482500 });
});

test('refunds can never add up to more than the expense; editing respects the same bound', async () => {
  const id = await app.addExpense({ amountMinor: 10000, categoryId: cat('food'), date: day(5), note: '' });
  await app.addRefund({ amountMinor: 6000, note: '', refundOf: id });
  await expect(app.addRefund({ amountMinor: 4001, note: '', refundOf: id })).rejects.toThrow(/exceeds/);
  await app.addRefund({ amountMinor: 4000, note: '', refundOf: id });
  expect(expenseTotal(s())).toBe(0);
  // The original cannot be cut below what was refunded.
  const e = s().expenses.find((x) => x.id === id)!;
  await expect(app.updateExpense({ ...e, amountMinor: 9999 })).rejects.toThrow(/below/);
  // A refund edit keeps its kind and is re-checked.
  const r = s().expenses.find((x) => x.kind === 'refund' && x.amountMinor === -6000)!;
  await expect(app.updateExpense({ ...r, amountMinor: -6001 })).rejects.toThrow(/exceeds/);
  await app.updateExpense({ ...r, amountMinor: -5000 });
  expect(expenseTotal(s())).toBe(1000);
  expect(s().expenses.find((x) => x.id === r.id)).toMatchObject({ kind: 'refund', amountMinor: -5000 });
});

test('a refund goes back into the account the expense was paid from; deleting it reverses that', async () => {
  await app.addAccount({ name: 'Bank', kind: 'bank', openingMinor: 100000 });
  await app.addAccount({ name: 'Card', kind: 'card', openingMinor: 0 });
  t += 1000;
  const card = s().accounts.find((a) => a.name === 'Card')!.id;
  const id = await app.addExpense({ amountMinor: 20000, categoryId: cat('shopping'), date: day(20), note: '', accountId: card });
  expect(s().accounts.find((a) => a.id === card)!.balanceMinor).toBe(-20000);
  const before = wealth(s()).netMinor;
  const r = await app.addRefund({ amountMinor: 20000, note: '', refundOf: id, date: day(20) });
  expect(s().accounts.find((a) => a.id === card)!.balanceMinor).toBe(0);
  expect(wealth(s()).netMinor).toBe(before + 20000);
  await app.deleteExpense(r);
  expect(s().accounts.find((a) => a.id === card)!.balanceMinor).toBe(-20000);
  expect(wealth(s()).netMinor).toBe(before);
});

test('deleting the original keeps its refund (unlinked) instead of silently dropping money', async () => {
  const id = await app.addExpense({ amountMinor: 8000, categoryId: cat('food'), date: day(5), note: '' });
  await app.addRefund({ amountMinor: 3000, note: '', refundOf: id });
  await app.deleteExpense(id);
  const left = s().expenses;
  expect(left).toHaveLength(1);
  expect(left[0]).toMatchObject({ kind: 'refund', amountMinor: -3000, refundOf: null });
});

test('a refund with no expense behind it needs a category, and monthly SQL totals agree with the in-memory ones', async () => {
  await expect(app.addRefund({ amountMinor: 1000, note: '' })).rejects.toThrow(/category/);
  await app.addExpense({ amountMinor: 7000, categoryId: cat('food'), date: day(2), note: '' });
  await app.addRefund({ amountMinor: 1500, note: 'voucher', categoryId: cat('food'), date: day(3) });
  const r = (app as unknown as { r: FinanceRepository }).r;
  const [m] = await r.monthlyTotals({ year: 2026, month: 11 }, 1);
  expect(m.expensesMinor).toBe(expenseTotal(s()));
  expect(m.expensesMinor).toBe(5500);
});

test('a month whose refunds outweigh its purchases shows negative net spending instead of crashing', async () => {
  // A refund this month for something bought last month (no linked expense in view).
  await app.addRefund({ amountMinor: 5000, note: 'old order', categoryId: cat('shopping'), date: day(20) });
  expect(expenseTotal(s())).toBe(-5000);

  expect(netCashFlow(s())).toBe(505000);
  expect(savingsRate(s())).toBeCloseTo(1.01);
});
