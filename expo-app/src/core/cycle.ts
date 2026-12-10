/**
 * The financial month (D-176). Most people in the Gulf are paid on the 25th, not the 1st, so «this month» can run
 * from day `s` to day `s - 1` of the next month. `s = 1` is the calendar month, and every function here then
 * returns exactly what the calendar functions do — the default changes nothing.
 *
 * A cycle is named by the month it STARTS in: with s = 25, «December» is 25 Dec → 24 Jan.
 * `s` is limited to 1..28 so every month has the start day.
 */
import { addDays, addMonths, Day, daysInMonth, monthOf, YearMonth } from './dates';

export const CYCLE_MAX = 28;

export const clampCycleStart = (n: number) => (Number.isFinite(n) ? Math.min(CYCLE_MAX, Math.max(1, Math.round(n))) : 1);

/** The cycle (named by its start month) that `d` belongs to. */
export const cycleOf = (d: Day, s: number): YearMonth => (d.day >= s ? monthOf(d) : addMonths(monthOf(d), -1));

export const cycleStartDay = (m: YearMonth, s: number): Day => ({ year: m.year, month: m.month, day: s });

/** The last day of the cycle: the day before the next cycle starts. */
export const cycleEndDay = (m: YearMonth, s: number): Day => {
  const next = addMonths(m, 1);
  return addDays({ year: next.year, month: next.month, day: s }, -1);
};

/**
 * `d` moved back by `s - 1` days. In that shifted time a cycle is a calendar month: the day number is the day
 * within the cycle and `daysInMonth` is the cycle's length. Used ONLY for pace maths (days left, projections);
 * never for dates that are shown or stored.
 */
export const paceDay = (d: Day, s: number): Day => (s === 1 ? d : addDays(d, -(s - 1)));

/** Days in the cycle, and days left in it counting today (like `daysLeftInMonth`). */
export const cycleLength = (m: YearMonth, s: number): number => {
  const p = paceDay(cycleStartDay(m, s), s);
  return daysInMonth(p.year, p.month);
};
export const cycleDaysLeft = (today: Day, s: number): number => {
  const p = paceDay(today, s);
  return daysInMonth(p.year, p.month) - p.day + 1;
};
