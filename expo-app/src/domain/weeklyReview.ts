import { addDays, compareDays, dayKey, dayToDate, parseDayKey, type Day } from '../core/dates';
import type { Expense, SavingsGoal } from './models';

/*
 * The weekly review (D-075): two calm minutes once a week, when the weekend
 * starts. A habit of LOOKING at money, not of spending it: the only streak in
 * the app counts reviews, never days with spending (D-037). It shows the
 * week against the user's own usual week, the change in their freedom days,
 * what is due next week, and, when the week came in under the usual, the
 * suggestion to move that difference to savings.
 */

/** What is remembered between reviews (settings table, this device only). */
export interface ReviewLog {
  /** Day of the last completed review. */
  last: Day | null;
  /** Weeks in a row with a completed review. */
  streak: number;
  /** Freedom days at the last review, to show the change. */
  days: number | null;
  /** Day the user last said "not now": hides the card until next week. */
  skipped: Day | null;
}

export const EMPTY_LOG: ReviewLog = { last: null, streak: 0, days: null, skipped: null };

/** Weeks of history behind "your usual week". */
export const USUAL_WEEKS = 4;
/** Weeks with spending needed before "usual" means anything. */
export const MIN_USUAL_WEEKS = 2;
/** Within this share of the usual week, the week is "as usual" (no verdict on noise). */
export const USUAL_BAND = 0.1;

export function parseReviewLog(json: string | null | undefined): ReviewLog {
  if (!json) return EMPTY_LOG;
  try {
    const o = JSON.parse(json) as Record<string, unknown>;
    const day = (v: unknown) => {
      try {
        return typeof v === 'string' ? parseDayKey(v) : null;
      } catch {
        return null;
      }
    };
    const streak = typeof o.streak === 'number' && Number.isInteger(o.streak) && o.streak >= 0 ? o.streak : 0;
    const days = typeof o.days === 'number' && Number.isFinite(o.days) && o.days >= 0 ? Math.floor(o.days) : null;
    return { last: day(o.last), streak, days, skipped: day(o.skipped) };
  } catch {
    return EMPTY_LOG;
  }
}

export function serializeReviewLog(log: ReviewLog): string {
  return JSON.stringify({ last: log.last && dayKey(log.last), streak: log.streak, days: log.days, skipped: log.skipped && dayKey(log.skipped) });
}

/** The first day of the weekend (Friday where the weekend is Fri–Sat, Saturday where it is Sat–Sun). */
export function firstWeekendDay(weekend: readonly number[]): number {
  return weekend.find((d) => !weekend.includes((d + 6) % 7)) ?? weekend[0] ?? 5;
}

/** The day this week's review opened: the latest first-weekend-day on or before `today`. */
export function reviewOpens(today: Day, weekend: readonly number[]): Day {
  const start = firstWeekendDay(weekend);
  return addDays(today, -((dayToDate(today).getDay() - start + 7) % 7));
}

/** Due from the start of the weekend until done (or "not now") for this week. */
export function reviewDue(today: Day, log: ReviewLog, weekend: readonly number[]): boolean {
  const opens = reviewOpens(today, weekend);
  const before = (d: Day | null) => d == null || compareDays(d, opens) < 0;
  return before(log.last) && before(log.skipped);
}

/** The log after a completed review: the streak continues if last week was reviewed too. */
export function completeReview(log: ReviewLog, today: Day, weekend: readonly number[], freedomDays: number | null): ReviewLog {
  const opens = reviewOpens(today, weekend);
  const previous = addDays(opens, -7);
  const already = log.last != null && compareDays(log.last, opens) >= 0;
  const continued = log.last != null && compareDays(log.last, previous) >= 0;
  return { last: today, streak: already ? log.streak : continued ? log.streak + 1 : 1, days: freedomDays, skipped: null };
}

export interface WeekSummary {
  /** Spent in the last 7 days, today included. */
  spentMinor: number;
  count: number;
  /** Average of the previous 4 seven-day blocks that had spending, or null with fewer than 2. */
  usualMinor: number | null;
  /** 'under' / 'over' only outside the ±10 % band around the usual week. */
  verdict: 'under' | 'over' | 'usual' | null;
  /** The category with the most spending this week. */
  top: { categoryId: number; amountMinor: number } | null;
}

export function weekSummary(history: readonly Expense[], today: Day): WeekSummary {
  const block = (k: number) => {
    // k = 0 is the last 7 days; k = 1 the 7 before them, and so on.
    const from = dayKey(addDays(today, -7 * k - 6));
    const to = dayKey(addDays(today, -7 * k));
    return history.filter((e) => {
      const key = dayKey(e.date);
      return key >= from && key <= to;
    });
  };
  const week = block(0);
  const spent = week.reduce((t, e) => t + e.amountMinor, 0);
  const past = Array.from({ length: USUAL_WEEKS }, (_, i) => block(i + 1).reduce((t, e) => t + e.amountMinor, 0)).filter((t) => t > 0);
  const usual = past.length >= MIN_USUAL_WEEKS ? Math.round(past.reduce((a, b) => a + b, 0) / past.length) : null;
  const verdict = usual == null ? null : spent < usual * (1 - USUAL_BAND) ? 'under' : spent > usual * (1 + USUAL_BAND) ? 'over' : 'usual';
  const byCat = new Map<number, number>();
  for (const e of week) byCat.set(e.categoryId, (byCat.get(e.categoryId) ?? 0) + e.amountMinor);
  const best = [...byCat.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  return { spentMinor: spent, count: week.length, usualMinor: usual, verdict, top: best ? { categoryId: best[0], amountMinor: best[1] } : null };
}

// -- review v2 (D-081): last week, budgets, savings, one idea -----------------

/** Within ±5 % of last week reads as "about the same". */
const SAME_BAND = 0.05;
/** A budget at 80 % or more is "close to its limit". */
const NEAR_LIMIT = 0.8;

export type WeekTip =
  | { kind: 'overBudget'; categoryId: number }
  | { kind: 'nearBudget'; categoryId: number }
  | { kind: 'setLimit'; categoryId: number };

export interface WeekExtras {
  /** Spent in the 7 days before this week; null when nothing was recorded then (no comparison). */
  lastWeekMinor: number | null;
  /** (this − last) ÷ last, as a fraction; null without a last week. */
  change: number | null;
  /** 'down' / 'up' only outside ±5 %. */
  direction: 'down' | 'up' | 'same' | null;
  /** Budgets this month so far: how many are still within their limit. Null without budgets. */
  budgets: { within: number; total: number } | null;
  /** Active goals together. Null without active goals. */
  savings: { savedMinor: number; targetMinor: number; fraction: number; addedThisWeek: boolean } | null;
  /** One practical idea, or null when there is nothing worth saying. */
  tip: WeekTip | null;
}

export function weekExtras(args: {
  history: readonly Expense[];
  monthExpenses: readonly Expense[];
  budgets: ReadonlyMap<number, number>;
  goals: readonly SavingsGoal[];
  today: Day;
  week: WeekSummary;
}): WeekExtras {
  const { history, monthExpenses, budgets, goals, today, week } = args;
  const from = dayKey(addDays(today, -13));
  const to = dayKey(addDays(today, -7));
  const last = history.filter((e) => dayKey(e.date) >= from && dayKey(e.date) <= to).reduce((t, e) => t + e.amountMinor, 0);
  const lastWeekMinor = last > 0 ? last : null;
  const change = lastWeekMinor == null ? null : (week.spentMinor - lastWeekMinor) / lastWeekMinor;
  const direction = change == null ? null : change < -SAME_BAND ? 'down' : change > SAME_BAND ? 'up' : 'same';

  const spentBy = new Map<number, number>();
  for (const e of monthExpenses) spentBy.set(e.categoryId, (spentBy.get(e.categoryId) ?? 0) + e.amountMinor);
  const limits = [...budgets.entries()].filter(([, limit]) => limit > 0);
  const budgetsLine = limits.length ? { within: limits.filter(([id, limit]) => (spentBy.get(id) ?? 0) <= limit).length, total: limits.length } : null;

  const active = goals.filter((g) => !g.paused && g.targetMinor > 0);
  const weekStart = dayKey(addDays(today, -6));
  const savedMinor = active.reduce((t, g) => t + Math.min(g.savedMinor, g.targetMinor), 0);
  const targetMinor = active.reduce((t, g) => t + g.targetMinor, 0);
  const savings = active.length
    ? { savedMinor, targetMinor, fraction: savedMinor / targetMinor, addedThisWeek: active.some((g) => !!g.lastContributionDay && dayKey(g.lastContributionDay) >= weekStart) }
    : null;

  // One idea, most useful first: a budget already over, one close to its limit,
  // then a limit for the biggest category of the week when there are no budgets.
  const ratio = ([id, limit]: [number, number]) => (spentBy.get(id) ?? 0) / limit;
  const byRatio = [...limits].sort((a, b) => ratio(b) - ratio(a) || a[0] - b[0]);
  let tip: WeekTip | null = null;
  if (byRatio.length && ratio(byRatio[0]) > 1) tip = { kind: 'overBudget', categoryId: byRatio[0][0] };
  else if (byRatio.length && ratio(byRatio[0]) >= NEAR_LIMIT) tip = { kind: 'nearBudget', categoryId: byRatio[0][0] };
  else if (!limits.length && week.top) tip = { kind: 'setLimit', categoryId: week.top.categoryId };

  return { lastWeekMinor, change, direction, budgets: budgetsLine, savings, tip };
}
