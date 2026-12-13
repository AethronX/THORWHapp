/** @jest-environment node */
import { currencyFromCode } from '../src/core/currency';
import { averageSpending, budgetPace, categoryBreakdown, change, daysLeftInMonth, daysUntilPayday, daysToNextPayday, healthScore, projectMonthEndSpending, safeToSpendPerDay } from '../src/domain/analytics';
import type { Category, CategorySpend } from '../src/domain/models';
import { parseProfile, suggestPlan, DEFAULT_PROFILE } from '../src/domain/profile';

const d = (year: number, month: number, day: number) => ({ year, month, day });
const cat = (id: number): Category => ({ id, key: null, name: `c${id}`, iconCode: 11, isEssential: false, archived: false });
const spend = (id: number, spentMinor: number): CategorySpend => ({ category: cat(id), spentMinor, limitMinor: null });
const OMR = currencyFromCode('OMR');

describe('categoryBreakdown', () => {
  test('top 5 plus one grouped slice; shares sum to 1', () => {
    const r = categoryBreakdown([spend(1, 100), spend(2, 700), spend(3, 50), spend(4, 300), spend(5, 200), spend(6, 400), spend(7, 0)]);
    expect(r.map((s) => s.categoryId)).toEqual([2, 6, 4, 5, 1, null]);
    expect(r[5].amountMinor).toBe(50);
    expect(r.reduce((a, s) => a + s.share, 0)).toBeCloseTo(1, 10);
  });
  test('no spending -> empty; few categories -> no "other" slice', () => {
    expect(categoryBreakdown([spend(1, 0)])).toEqual([]);
    expect(categoryBreakdown([spend(1, 10), spend(2, 30)]).map((s) => s.categoryId)).toEqual([2, 1]);
  });
});

test('change: delta and percentage, null when previous is 0', () => {
  expect(change(1200, 1000)).toEqual({ deltaMinor: 200, pct: 0.2 });
  expect(change(800, 1000)).toEqual({ deltaMinor: -200, pct: -0.2 });
  expect(change(500, 0)).toEqual({ deltaMinor: 500, pct: null });
});

describe('pace & payday', () => {
  test('linear month-end projection', () => {
    expect(projectMonthEndSpending(31000, d(2026, 10, 10))).toBe(96100);
    expect(projectMonthEndSpending(5000, d(2026, 2, 28))).toBe(5000);
  });

  test('fixed bills are counted once, not extrapolated', () => {
    // rent 350.000 + everyday 31.000 over 10 of 31 days → 350.000 + 96.100
    expect(projectMonthEndSpending(31000, d(2026, 10, 10), 350000)).toBe(446100);
    expect(projectMonthEndSpending(0, d(2026, 10, 1), 350000)).toBe(350000);
  });

  test('days until payday incl. short months and year end', () => {
    expect(daysUntilPayday(d(2026, 10, 9), 25)).toBe(16);
    expect(daysUntilPayday(d(2026, 10, 25), 25)).toBe(0);
    // On payday the salary must last until next month's payday: Oct 25 → Nov 25 = 31 days; Jan 31 → Feb 28.
    expect(daysToNextPayday(d(2026, 10, 25), 25)).toBe(31);
    expect(daysToNextPayday(d(2027, 1, 31), 31)).toBe(28);
    expect(daysUntilPayday(d(2026, 10, 26), 25)).toBe(30);
    expect(daysUntilPayday(d(2026, 2, 10), 31)).toBe(18); // paid on Feb 28
    expect(daysUntilPayday(d(2026, 1, 31), 30)).toBe(28); // next: Feb 28
    expect(daysUntilPayday(d(2026, 12, 20), 5)).toBe(16);
  });

  test('safe to spend per day rounds DOWN and never goes negative', () => {
    expect(safeToSpendPerDay({ incomeMinor: 800000, spentMinor: 300000, plannedSavingMinor: 120000, daysLeft: 16 })).toBe(23750);
    expect(safeToSpendPerDay({ incomeMinor: 1000, spentMinor: 0, plannedSavingMinor: 0, daysLeft: 3 })).toBe(333);
    expect(safeToSpendPerDay({ incomeMinor: 100, spentMinor: 200, plannedSavingMinor: 0, daysLeft: 5 })).toBe(0);
    expect(safeToSpendPerDay({ incomeMinor: 1000, spentMinor: 0, plannedSavingMinor: 0, daysLeft: 0 })).toBe(1000);
  });

  test('days left in month includes today', () => {
    expect(daysLeftInMonth(d(2026, 10, 9))).toBe(23);
    expect(daysLeftInMonth(d(2026, 10, 31))).toBe(1);
  });
});

describe('healthScore', () => {
  test('worked example from docs/ANALYTICS.md', () => {
    const h = healthScore({
      incomeMinor: 1000000,
      expensesMinor: 800000,
      budgetedCategories: 4,
      categoriesOverBudget: 1,
      totalSavedMinor: 2400000,
      monthlySpendingMinor: 800000,
    });
    expect(h.components.map((c) => c.points)).toEqual([40, 19, 13, 10]);
    expect(h.score).toBe(82);
    expect(h.grade).toBe('excellent');
    expect(h.focus).toBe('cushion');
  });

  test('D-201: with nothing recorded there is no score at all (missing ≠ bad)', () => {
    const h = healthScore({ incomeMinor: 0, expensesMinor: 0, budgetedCategories: 0, categoriesOverBudget: 0, totalSavedMinor: 0, monthlySpendingMinor: 0 });
    expect(h.score).toBeNull();
    expect(h.grade).toBeNull();
    expect(h.components.filter((c) => c.measured).map((c) => c.key)).toEqual(['tracking']);
    expect(h.focus).toBe('tracking'); // «record this month's income and expenses»
  });

  test('D-201: spending recorded but no income — savings is not counted as zero', () => {
    // Before D-201 this user got 0/40 for savings and a «needs attention» grade only because income was missing.
    const h = healthScore({ incomeMinor: 0, expensesMinor: 300000, budgetedCategories: 0, categoriesOverBudget: 0, totalSavedMinor: 1800000, monthlySpendingMinor: 300000 });
    const byKey = Object.fromEntries(h.components.map((c) => [c.key, c.measured]));
    expect(byKey).toEqual({ savings: false, budgets: false, cushion: true, tracking: true });
    // cushion 6 months = 25/25, tracking 5/10 → 30/35 → 86
    expect(h.score).toBe(86);
    expect(h.grade).toBe('excellent');
  });

  test('D-201: no budgets set is left out, not given made-up points', () => {
    const withNone = healthScore({ incomeMinor: 1000000, expensesMinor: 800000, budgetedCategories: 0, categoriesOverBudget: 0, totalSavedMinor: 2400000, monthlySpendingMinor: 800000 });
    expect(withNone.components.find((c) => c.key === 'budgets')?.measured).toBe(false);
    // savings 40 + cushion 13 + tracking 10 = 63 of 75 → 84
    expect(withNone.score).toBe(84);
  });

  test('D-201: focus goes to the biggest measured gap, else to the first missing part', () => {
    const perfect = healthScore({ incomeMinor: 1000000, expensesMinor: 500000, budgetedCategories: 0, categoriesOverBudget: 0, totalSavedMinor: 9000000, monthlySpendingMinor: 500000 });
    expect(perfect.score).toBe(100);
    expect(perfect.focus).toBe('budgets');
  });

  test('overspending gets no savings points; score stays within 0..100', () => {
    const h = healthScore({ incomeMinor: 500000, expensesMinor: 900000, budgetedCategories: 2, categoriesOverBudget: 2, totalSavedMinor: 99999999, monthlySpendingMinor: 900000 });
    expect(h.components[0].points).toBe(0);
    expect(h.components[1].points).toBe(0);
    expect(h.components[2].points).toBe(25);
    expect(h.score).toBeGreaterThanOrEqual(0);
    expect(h.score).toBeLessThanOrEqual(100);
  });
});

test('averageSpending ignores empty months', () => {
  const m = (month: number, inc: number, exp: number) => ({ month: { year: 2026, month }, incomeMinor: inc, expensesMinor: exp });
  expect(averageSpending([m(7, 0, 0), m(8, 1000, 300), m(9, 1000, 500)])).toBe(400);
  expect(averageSpending([m(7, 0, 0)])).toBeNull();
});

describe('questionnaire plan', () => {
  test('emergency saver who saves regularly, worried about food', () => {
    const plan = suggestPlan({ ...DEFAULT_PROFILE, goal: 'emergency', savingHabit: 'regularly', focusCategory: 'food' }, 800000, OMR);
    expect(plan.savingsRate).toBe(0.2);
    expect(plan.monthlySavingMinor).toBe(160000);
    expect(plan.goal).toEqual({ kind: 'emergency', targetMinor: 1200000, months: 12 });
    expect(plan.focusBudget).toEqual({ category: 'food', limitMinor: 80000 });
  });

  test('amounts rounded to whole currency units', () => {
    const plan = suggestPlan({ ...DEFAULT_PROFILE, savingHabit: 'sometimes' }, 650500, OMR);
    expect(plan.monthlySavingMinor).toBe(98000); // 97.575 -> 98 OMR
    expect(plan.goal).toBeNull();
  });

  test('purchase goal; no income -> no amounts', () => {
    expect(suggestPlan({ ...DEFAULT_PROFILE, goal: 'purchase', savingHabit: 'rarely' }, 500000, OMR).goal).toEqual({
      kind: 'purchase',
      targetMinor: 300000,
      months: 6,
    });
    const none = suggestPlan({ ...DEFAULT_PROFILE, goal: 'emergency', focusCategory: 'food' }, 0, OMR);
    expect([none.monthlySavingMinor, none.goal, none.focusBudget]).toEqual([0, null, null]);
  });

  test('stored profile is validated, never trusted', () => {
    expect(parseProfile(null)).toBeNull();
    expect(parseProfile('{not json')).toBeNull();
    expect(parseProfile('{"goal":"hack","payday":99,"focusCategory":"x","savingHabit":1}')).toEqual({
      ...DEFAULT_PROFILE,
      payday: null,
      focusCategory: null,
    });
    expect(parseProfile('{"goal":"debt","incomeType":"irregular","payday":25,"focusCategory":"food","savingHabit":"rarely"}')).toEqual({
      goal: 'debt',
      incomeType: 'irregular',
      payday: 25,
      focusCategory: 'food',
      savingHabit: 'rarely',
    });
  });
});

test('Arabic insights do not double the full stop after «ر.ع.»', () => {
  const { STRINGS } = require('../src/ui/i18n');
  const amount = '‎10.000‎ ر.ع.';
  expect(STRINGS.ar.insightNearBudget('السكن', amount)).toMatch(/ر\.ع\.$/);
  expect(STRINGS.ar.insightOverBudget('السكن', amount)).not.toMatch(/\.\.$/);
  expect(STRINGS.ar.payoffBase('35 شهرًا', 'سبتمبر 2029', amount)).not.toMatch(/\.\.$/);
  expect(STRINGS.ar.insightNearBudget('السكن', '‎10‎ د.إ')).toMatch(/د\.إ\.$/);
});

describe('budgetPace (D-224)', () => {
  it('spreads what is left of the budget over the days still to come, today included', () => {
    // 160.000 budget, 131.050 spent, 13 Dec (31 days) → 19 days left, 28.950 / 19 = 1.523 (floored).
    const r = budgetPace(160000, 131050, d(2026, 12, 13));
    expect(r.daysLeft).toBe(19);
    expect(r.perDayMinor).toBe(1523);
    expect(r.projectedMinor).toBe(Math.round((131050 / 13) * 31));
  });
  it('never goes below zero once the budget is spent', () => {
    expect(budgetPace(100000, 120000, d(2026, 12, 13)).perDayMinor).toBe(0);
  });
  it('counts the last day of the month as one day left', () => {
    expect(budgetPace(31000, 0, d(2026, 12, 31))).toEqual({ perDayMinor: 31000, projectedMinor: 0, daysLeft: 1 });
  });
});
