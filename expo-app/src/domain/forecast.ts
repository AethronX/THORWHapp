/**
 * Looking ahead (D-062). Three questions people ask before it is too late:
 *  - When will this budget run out at the pace I am spending?
 *  - When will I actually reach my goal at the pace I am saving?
 *  - (see state/selectors.ts upcoming) What is about to be paid?
 *
 * Every answer is a straight line through the user's OWN record — no model,
 * no network — and says so on screen ("at your current pace"). Each refuses to
 * guess when the record is too short. Money in integer minor units.
 * Tests: __tests__/forecast.test.ts.
 */
import { addMonths, Day, daysInMonth, monthOf, YearMonth } from '../core/dates';

/** Before this day of the month a daily pace is mostly noise (one shop moves it). */
export const RUNOUT_MIN_DAY = 5;
/** Goals younger than this have no pace yet (same rule as goalPace). */
export const ETA_MIN_AGE_DAYS = 30;

export type BudgetOutlook =
  | { status: 'needsData' }
  /** Already at or over the limit; `overMinor` ≥ 0. */
  | { status: 'reached'; overMinor: number }
  /** At this pace the limit is crossed on `day` (of the current month). */
  | { status: 'willExceed'; day: number; projectedMinor: number }
  | { status: 'within'; projectedMinor: number };

/**
 * Spending pace of the month so far (spent ÷ days elapsed, today included),
 * carried to the month's last day.
 */
export function budgetOutlook(args: { spentMinor: number; limitMinor: number; today: Day }): BudgetOutlook {
  const { spentMinor, limitMinor, today } = args;
  if (limitMinor <= 0) return { status: 'needsData' };
  if (spentMinor >= limitMinor) return { status: 'reached', overMinor: spentMinor - limitMinor };
  if (today.day < RUNOUT_MIN_DAY) return { status: 'needsData' };
  const dim = daysInMonth(today.year, today.month);
  if (spentMinor <= 0) return { status: 'within', projectedMinor: 0 };
  const perDay = spentMinor / today.day;
  const projectedMinor = Math.round(perDay * dim);
  if (projectedMinor <= limitMinor) return { status: 'within', projectedMinor };
  // spent < limit, so limit / perDay > today.day: the crossing is still ahead.
  const day = Math.min(dim, Math.max(today.day + 1, Math.ceil(limitMinor / perDay)));
  return { status: 'willExceed', day, projectedMinor };
}

export type GoalEta =
  | { status: 'needsData' }
  /** Nothing put in recently: no date can be read from the record. */
  | { status: 'noPace' }
  | { status: 'eta'; month: YearMonth; months: number; paceMonthlyMinor: number; onTime: boolean };

/**
 * The month a goal is reached if the user keeps putting in what they did over
 * the last 90 days (or since the goal began, if younger). Not a promise.
 */
export function goalEta(args: { targetMinor: number; savedMinor: number; recent90Minor: number; ageDays: number; today: Day; targetDate: Day }): GoalEta {
  if (args.ageDays < ETA_MIN_AGE_DAYS) return { status: 'needsData' };
  const months = Math.min(3, args.ageDays / 30);
  const pace = Math.round(args.recent90Minor / months);
  if (pace <= 0) return { status: 'noPace' };
  const remaining = Math.max(0, args.targetMinor - args.savedMinor);
  const n = Math.ceil(remaining / pace);
  const month = addMonths(monthOf(args.today), n);
  const deadline = monthOf(args.targetDate);
  const onTime = month.year < deadline.year || (month.year === deadline.year && month.month <= deadline.month);
  return { status: 'eta', month, months: n, paceMonthlyMinor: pace, onTime };
}
