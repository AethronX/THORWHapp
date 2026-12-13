/** @jest-environment node */
// D-225: the unified transaction history — order, filters, flow totals.
import { buildTransactions, filterTransactions, flowOf, isTxFiltering, type TxFilter, typesIn } from '../src/domain/transactions';
import type { Expense, IncomeEntry } from '../src/domain/models';
import type { Transfer } from '../src/domain/accounts';

const d = (day: number) => ({ year: 2026, month: 12, day });
const ex = (id: number, amountMinor: number, day: number, extra: Partial<Expense> = {}): Expense => ({ id, amountMinor, categoryId: 1, date: d(day), note: '', ...extra });
const expenses: Expense[] = [ex(1, 5000, 3, { note: 'قهوة' }), ex(2, 30000, 5, { categoryId: 2, accountId: 20 }), ex(3, -10000, 6, { categoryId: 2, kind: 'refund', refundOf: 2, accountId: 20 })];
const incomes: IncomeEntry[] = [{ id: 1, month: { year: 2026, month: 12 }, amountMinor: 800000, label: 'راتب' }];
const transfers: Transfer[] = [{ id: 1, fromId: 10, toId: 20, amountMinor: 50000, day: d(5), note: '' }];
const items = buildTransactions({ expenses, incomes, transfers, incomeDay: d(1) });
const names = { category: (id: number) => (id === 1 ? 'الطعام' : 'التسوق'), account: (id: number | null) => (id === 10 ? 'بنك' : 'بطاقة'), type: (t: string) => ({ expense: 'مصروف', income: 'دخل', transfer: 'تحويل', refund: 'استرجاع' })[t]! };
const none: TxFilter = { query: '', categoryId: null, accountId: null, defaultAccountId: 10, type: null };

test('one history, newest first; on one day: income, refunds, spending, transfers', () => {
  expect(items.map((t) => t.key)).toEqual(['e3', 'e2', 't1', 'e1', 'i1']);
  expect(items.every((t) => t.amountMinor > 0)).toBe(true); // sizes are positive; the type says the direction
  expect(typesIn(items)).toEqual(['expense', 'income', 'transfer', 'refund']);
});

test('transfers are neither income nor spending; refunds lower spending and are never income', () => {
  expect(flowOf(items)).toEqual({ incomeMinor: 800000, spentMinor: 25000, refundedMinor: 10000, netMinor: 775000 });
  expect(flowOf(items.filter((t) => t.type === 'transfer'))).toEqual({ incomeMinor: 0, spentMinor: 0, refundedMinor: 0, netMinor: 0 });
});

test('filters: type, category (spending rows only), account (incl. default and both sides of a transfer), words, period', () => {
  const f = (p: Partial<TxFilter>) => filterTransactions(items, { ...none, ...p }, names).map((t) => t.key);
  expect(f({ type: 'refund' })).toEqual(['e3']);
  expect(f({ type: 'income' })).toEqual(['i1']);
  expect(f({ categoryId: 2 })).toEqual(['e3', 'e2']);
  // Account 10 is the default: the unfiled coffee and the salary are on it, and so is the transfer's source.
  expect(f({ accountId: 10 })).toEqual(['t1', 'e1', 'i1']);
  expect(f({ accountId: 20 })).toEqual(['e3', 'e2', 't1']);
  expect(f({ query: 'استرجاع' })).toEqual(['e3']);
  expect(f({ query: 'راتب' })).toEqual(['i1']);
  expect(f({ query: 'بنك' })).toEqual(['t1']);
  expect(f({ from: d(5) })).toEqual(['e3', 'e2', 't1']);
  expect(isTxFiltering(none)).toBe(false);
  expect(isTxFiltering({ ...none, type: 'expense' })).toBe(true);
});
