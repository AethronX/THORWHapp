import { addDays, compareDays, dayKey, type Day, type YearMonth } from '../core/dates';
import type { MonthTotals } from './analytics';
import type { Expense } from './models';

/** The three figures of «ملخص الشهر» that open a trend page (D-214). */
export type TrendKind = 'spent' | 'income' | 'saved';

export const monthValue = (m: MonthTotals, kind: TrendKind) => (kind === 'spent' ? m.expensesMinor : kind === 'income' ? m.incomeMinor : m.incomeMinor - m.expensesMinor);

/**
 * One value per month, oldest first, from the first month that has any record:
 * months before the user started are not drawn as zeros.
 */
export function activeMonths(trend: readonly MonthTotals[]): readonly MonthTotals[] {
  const first = trend.findIndex((m) => m.incomeMinor !== 0 || m.expensesMinor !== 0);
  return first < 0 ? [] : trend.slice(first);
}

export const monthSeries = (trend: readonly MonthTotals[], kind: TrendKind): { month: YearMonth; value: number }[] => activeMonths(trend).map((m) => ({ month: m.month, value: monthValue(m, kind) }));

/**
 * Running totals through a cycle, one per day from `start`, for `days` days.
 * `spent` is what has gone out so far; `saved` is the income less that.
 */
export function dailySeries(expenses: readonly Expense[], start: Day, days: number, kind: 'spent' | 'saved', incomeMinor: number): { day: Day; value: number; spentMinor: number }[] {
  const byDay = new Map<string, number>();
  for (const e of expenses) byDay.set(dayKey(e.date), (byDay.get(dayKey(e.date)) ?? 0) + e.amountMinor);
  const out: { day: Day; value: number; spentMinor: number }[] = [];
  let run = 0;
  for (let i = 0; i < days; i++) {
    const day = addDays(start, i);
    const spentMinor = byDay.get(dayKey(day)) ?? 0;
    run += spentMinor;
    out.push({ day, value: kind === 'spent' ? run : incomeMinor - run, spentMinor });
  }
  return out;
}

/** Days of the cycle that have begun: from `start` through `today`, at most `length`. */
export function daysSoFar(start: Day, today: Day, length: number): number {
  if (compareDays(today, start) < 0) return 0;
  let n = 0;
  while (n < length && compareDays(addDays(start, n), today) <= 0) n++;
  return n;
}

/**
 * Spending per week, oldest first, for the `weeks` weeks ending on `end` (each
 * week ends on the same weekday as `end`); weeks before the first record are left out.
 */
export function weeklySeries(expenses: readonly Expense[], end: Day, weeks: number): { start: Day; end: Day; value: number }[] {
  const out: { start: Day; end: Day; value: number }[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const last = addDays(end, -7 * i);
    const first = addDays(last, -6);
    let value = 0;
    for (const e of expenses) if (compareDays(e.date, first) >= 0 && compareDays(e.date, last) <= 0) value += e.amountMinor;
    out.push({ start: first, end: last, value });
  }
  const firstRecord = expenses.reduce<Day | null>((a, e) => (a === null || compareDays(e.date, a) < 0 ? e.date : a), null);
  if (firstRecord === null) return [];
  return out.filter((w) => compareDays(w.end, firstRecord) >= 0);
}
