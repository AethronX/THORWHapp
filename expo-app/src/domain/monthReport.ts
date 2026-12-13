/**
 * D-225 Insights: the month's report, computed only from recorded rows — no estimates, no advice
 * the numbers do not support. Pure and tested (__tests__/monthReport.test.ts).
 */
import { cycleOf, paceDay } from '../core/cycle';
import { addMonths, type YearMonth, sameMonth } from '../core/dates';
import type { CategorySpend, Expense } from './models';

/** Where a budget stands: used ≥ NEAR_AT of the limit is «near», above the limit «over». One rule app-wide. */
export const NEAR_AT = 0.8;
export type BudgetState = 'within' | 'near' | 'over';
export const budgetState = (spentMinor: number, limitMinor: number): BudgetState =>
  spentMinor > limitMinor ? 'over' : limitMinor > 0 && spentMinor / limitMinor >= NEAR_AT ? 'near' : 'within';

export interface IncomeVsSpending {
  incomeMinor: number;
  /** Net of refunds. */
  spentMinor: number;
  /** income − spending (negative = spent more than came in). */
  savedMinor: number;
  /** saved ÷ income; null without income (no rate can be claimed). */
  rate: number | null;
}

export function incomeVsSpending(incomeMinor: number, spentMinor: number): IncomeVsSpending {
  const savedMinor = incomeMinor - spentMinor;
  return { incomeMinor, spentMinor, savedMinor, rate: incomeMinor > 0 ? savedMinor / incomeMinor : null };
}

export interface CategoryChange {
  categoryId: number;
  nowMinor: number;
  beforeMinor: number;
  deltaMinor: number;
}

/**
 * Each category this month against the month before. While a month is still running, both sides
 * cover the same days of their cycle (`throughDay`, 1-based), so a half month is never compared with a
 * whole one; for a finished month pass null. Categories with nothing on either side are left out;
 * largest change first.
 */
export function categoryComparison(history: readonly Expense[], month: YearMonth, cycleStart: number, throughDay: number | null): CategoryChange[] {
  const prev = addMonths(month, -1);
  const now = new Map<number, number>();
  const before = new Map<number, number>();
  for (const e of history) {
    const m = cycleOf(e.date, cycleStart);
    if (throughDay != null && paceDay(e.date, cycleStart).day > throughDay) continue;
    const into = sameMonth(m, month) ? now : sameMonth(m, prev) ? before : null;
    if (into) into.set(e.categoryId, (into.get(e.categoryId) ?? 0) + e.amountMinor);
  }
  const ids = new Set([...now.keys(), ...before.keys()]);
  return [...ids]
    .map((categoryId) => {
      const n = now.get(categoryId) ?? 0;
      const b = before.get(categoryId) ?? 0;
      return { categoryId, nowMinor: n, beforeMinor: b, deltaMinor: n - b };
    })
    .filter((c) => c.nowMinor !== 0 || c.beforeMinor !== 0)
    .sort((a, b) => Math.abs(b.deltaMinor) - Math.abs(a.deltaMinor) || a.categoryId - b.categoryId);
}

export interface BudgetPerformance {
  limitMinor: number;
  spentMinor: number;
  within: number;
  near: number;
  over: number;
  /** Limited categories, those needing attention first (over, near, within), then by share used. */
  items: { categoryId: number; limitMinor: number; spentMinor: number; used: number; state: BudgetState }[];
}

/** Only categories with a limit. Null when no limit is set — there is nothing to measure. */
export function budgetPerformance(spends: readonly CategorySpend[]): BudgetPerformance | null {
  const rank: Record<BudgetState, number> = { over: 0, near: 1, within: 2 };
  const items = spends
    .filter((x) => x.limitMinor != null && x.limitMinor > 0)
    .map((x) => {
      const limitMinor = x.limitMinor as number;
      return { categoryId: x.category.id, limitMinor, spentMinor: x.spentMinor, used: x.spentMinor / limitMinor, state: budgetState(x.spentMinor, limitMinor) };
    })
    .sort((a, b) => rank[a.state] - rank[b.state] || b.used - a.used || a.categoryId - b.categoryId);
  if (items.length === 0) return null;
  const count = (st: BudgetState) => items.filter((i) => i.state === st).length;
  return {
    limitMinor: items.reduce((t, i) => t + i.limitMinor, 0),
    spentMinor: items.reduce((t, i) => t + i.spentMinor, 0),
    within: count('within'),
    near: count('near'),
    over: count('over'),
    items,
  };
}
