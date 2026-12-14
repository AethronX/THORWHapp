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

/** D-226: three quick figures under the month's spending. */
export interface SpendStats {
  /** Purchases (refunds not counted). */
  readonly count: number;
  /** Net spending ÷ days so far in the cycle. */
  readonly perDayMinor: number;
  /** The single biggest purchase, or null with none. */
  readonly biggest: Expense | null;
}

export function spendStats(expenses: readonly Expense[], daysSoFar: number): SpendStats | null {
  const buys = expenses.filter((e) => e.amountMinor > 0);
  if (buys.length === 0) return null;
  const net = expenses.reduce((a, e) => a + e.amountMinor, 0);
  const biggest = buys.reduce((m, e) => (e.amountMinor > m.amountMinor ? e : m));
  return { count: buys.length, perDayMinor: Math.round(Math.max(0, net) / Math.max(1, daysSoFar)), biggest };
}

/** Above this many whole units a limit is checked with the user when there is no income to compare with. */
export const HUGE_LIMIT_UNITS = 100_000;

/**
 * D-226: a category limit that cannot be meant — more than the whole month's
 * income, or (with no income yet) an amount that looks like extra zeros. The
 * app asks before saving; it never refuses, the user may know better.
 */
export function budgetSanity(limitMinor: number, incomeMinor: number, exponent: number): 'ok' | 'overIncome' | 'huge' {
  if (limitMinor <= 0) return 'ok';
  if (incomeMinor > 0) return limitMinor > incomeMinor ? 'overIncome' : 'ok';
  return limitMinor >= HUGE_LIMIT_UNITS * 10 ** exponent ? 'huge' : 'ok';
}

/**
 * D-228: shares in tenths of a percent that always add up to exactly 100.0 (largest remainder):
 * each part gets its floor, and the tenths left over go to the parts with the biggest remainders
 * (ties: the bigger part first, then the earlier one). Zero or negative parts get 0.
 */
export function sharesTenths(values: readonly number[]): number[] {
  const parts = values.map((v) => Math.max(0, v));
  const total = parts.reduce((a, v) => a + v, 0);
  if (total <= 0) return parts.map(() => 0);
  const exact = parts.map((v) => (v * 1000) / total);
  const out = exact.map((x) => Math.floor(x));
  let left = 1000 - out.reduce((a, v) => a + v, 0);
  const order = exact.map((_x, i) => i).sort((a, b) => exact[b] - out[b] - (exact[a] - out[a]) || parts[b] - parts[a] || a - b);
  for (const i of order) {
    if (left <= 0) break;
    if (parts[i] === 0) continue;
    out[i] += 1;
    left -= 1;
  }
  return out;
}
