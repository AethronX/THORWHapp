/** @jest-environment node */
import { budgetPerformance, budgetState, categoryComparison, incomeVsSpending } from '../src/domain/monthReport';
import type { Category, CategorySpend, Expense } from '../src/domain/models';

const ex = (id: number, categoryId: number, amountMinor: number, month: number, day: number): Expense => ({ id, categoryId, amountMinor, date: { year: 2026, month, day }, note: '' });
const cat = (id: number): Category => ({ id, key: null, name: `c${id}`, iconCode: 11, isEssential: false, archived: false });
const sp = (id: number, spentMinor: number, limitMinor: number | null): CategorySpend => ({ category: cat(id), spentMinor, limitMinor });

test('income vs spending: saved and rate from the two totals; no rate without income', () => {
  expect(incomeVsSpending(800000, 140050)).toEqual({ incomeMinor: 800000, spentMinor: 140050, savedMinor: 659950, rate: 659950 / 800000 });
  expect(incomeVsSpending(100000, 125000).savedMinor).toBe(-25000);
  expect(incomeVsSpending(0, 5000).rate).toBeNull();
});

test('category comparison uses the same days of last month while the month runs; refunds net out', () => {
  const h = [ex(1, 1, 10000, 12, 3), ex(2, 1, 4000, 11, 2), ex(3, 1, 9000, 11, 25), ex(4, 2, 3000, 11, 5), ex(5, 1, -2000, 12, 4)];
  // Through day 13: Nov 25 is left out of the comparison.
  expect(categoryComparison(h, { year: 2026, month: 12 }, 1, 13)).toEqual([
    { categoryId: 1, nowMinor: 8000, beforeMinor: 4000, deltaMinor: 4000 },
    { categoryId: 2, nowMinor: 0, beforeMinor: 3000, deltaMinor: -3000 },
  ]);
  // A finished month: all of both months.
  expect(categoryComparison(h, { year: 2026, month: 12 }, 1, null)[0]).toEqual({ categoryId: 1, nowMinor: 8000, beforeMinor: 13000, deltaMinor: -5000 });
});

test('category comparison follows a salary-day cycle (starts on the 25th)', () => {
  // Cycle «December» = 25 Dec … 24 Jan; «November» = 25 Nov … 24 Dec.
  const h = [ex(1, 1, 1000, 12, 26), ex(2, 1, 500, 11, 26), ex(3, 1, 700, 12, 10)];
  expect(categoryComparison(h, { year: 2026, month: 12 }, 25, null)).toEqual([{ categoryId: 1, nowMinor: 1000, beforeMinor: 1200, deltaMinor: -200 }]);
});

test('budget performance: one near/over rule, attention first, nothing without limits', () => {
  expect(budgetState(81, 100)).toBe('near');
  expect(budgetState(80, 100)).toBe('near');
  expect(budgetState(79, 100)).toBe('within');
  expect(budgetState(101, 100)).toBe('over');
  expect(budgetState(100, 100)).toBe('near');
  const r = budgetPerformance([sp(1, 48000, 50000), sp(2, 3750, 30000), sp(3, 9000, null), sp(4, 120000, 100000)])!;
  expect(r.items.map((i) => [i.categoryId, i.state])).toEqual([[4, 'over'], [1, 'near'], [2, 'within']]);
  expect(r).toMatchObject({ limitMinor: 180000, spentMinor: 171750, within: 1, near: 1, over: 1 });
  expect(budgetPerformance([sp(3, 9000, null)])).toBeNull();
});
