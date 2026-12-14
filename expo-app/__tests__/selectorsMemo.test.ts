/**
 * D-227: selectors are pure functions of the immutable state, so each result is cached per state object
 * (WeakMap). A Home render asks for the same figures from several cards; after the first, they are free.
 */
import { initialState, type AppState } from '../src/state/appState';
import { monthSpendStats, safeToSpend, spends, transactions, wealth, weekPlan } from '../src/state/selectors';
import type { Category, Expense } from '../src/domain/models';

const today = { year: 2026, month: 12, day: 14 };

function bigState(n: number): AppState {
  const cats: Category[] = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, key: null, name: `c${i}`, iconCode: 0, isEssential: false, archived: false }));
  const history: Expense[] = Array.from({ length: n }, (_, i) => ({ id: i + 1, amountMinor: 500 + (i % 97) * 10, categoryId: (i % 12) + 1, date: { year: 2026, month: 12 - (i % 4), day: (i % 28) + 1 }, note: '' }));
  const base = initialState(today);
  return {
    ...base,
    status: 'ready',
    month: { year: 2026, month: 12 },
    categories: cats,
    categoriesById: new Map(cats.map((c) => [c.id, c])),
    history,
    expenses: history.filter((e) => e.date.month === 12 && e.date.day <= 14),
    incomes: [{ id: 1, amountMinor: 900_000, label: 'x', month: { year: 2026, month: 12 } } as never],
    budgets: new Map(cats.slice(0, 6).map((c) => [c.id, 50_000])),
  };
}

test('the same state gives the same object back; a new state is computed afresh', () => {
  const a = bigState(200);
  expect(safeToSpend(a)).toBe(safeToSpend(a));
  expect(spends(a)).toBe(spends(a));
  expect(weekPlan(a)).toBe(weekPlan(a));
  const b = { ...a, expenses: [...a.expenses, { id: 99999, amountMinor: 1000, categoryId: 1, date: today, note: '' }] };
  expect(safeToSpend(b)).not.toBe(safeToSpend(a));
  expect(safeToSpend(b)!.spentMinor).toBe(safeToSpend(a)!.spentMinor + 1000);
});

test('a Home-sized burst of reads on 5,000 records stays fast', () => {
  const st = bigState(5000);
  const t0 = performance.now();
  // What Home and its cards ask for in one render, each card on its own.
  for (let i = 0; i < 8; i++) {
    safeToSpend(st);
    spends(st);
    wealth(st);
    weekPlan(st);
    monthSpendStats(st);
    transactions(st);
  }
  const ms = performance.now() - t0;
  // eslint-disable-next-line no-console
  console.log(`selector burst: ${ms.toFixed(1)} ms`);
  expect(ms).toBeLessThan(1000);
});
