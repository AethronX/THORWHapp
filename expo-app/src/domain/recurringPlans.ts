/**
 * Fixed monthly payments the app records by itself (rent, instalments, subscriptions) — D-173.
 *
 * Rules, in one place so they can be tested:
 *  - a plan starts at its NEXT occurrence (never back-dates, never doubles what the user typed today);
 *  - each month's payment is recorded once, on its day (a day past the month's end → the last day);
 *  - after the phone was off for a while, the missed months are recorded on their own dates, at most
 *    `MAX_CATCH_UP` of them — older ones are skipped rather than invented;
 *  - the record is `appliedThrough` ("YYYY-MM"): running again never duplicates.
 */
import { Day, daysInMonth, monthKey, parseMonthKey } from '../core/dates';

export interface RecurringPlan {
  id: string;
  amountMinor: number;
  categoryId: number;
  /** Day of the month, 1..31 (clamped to the month's last day). */
  day: number;
  note: string;
  /** Last month ("YYYY-MM") already recorded or deliberately skipped. */
  appliedThrough: string;
}

export const MAX_CATCH_UP = 3;
const MAX_PLANS = 30;

export function parseRecurringPlans(raw: string | undefined): RecurringPlan[] {
  try {
    const a = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(a)) return [];
    const out: RecurringPlan[] = [];
    for (const o of a) {
      if (!o || typeof o.id !== 'string' || !(o.amountMinor > 0) || !Number.isSafeInteger(o.amountMinor) || !Number.isInteger(o.categoryId) || !(o.day >= 1 && o.day <= 31) || !/^\d{4}-\d{2}$/.test(o.appliedThrough)) continue;
      out.push({ id: o.id, amountMinor: o.amountMinor, categoryId: o.categoryId, day: Math.round(o.day), note: typeof o.note === 'string' ? o.note.slice(0, 120) : '', appliedThrough: o.appliedThrough });
    }
    return out.slice(0, MAX_PLANS);
  } catch {
    return [];
  }
}

export const canAddPlan = (plans: RecurringPlan[]) => plans.length < MAX_PLANS;

function prevMonthKey(d: Day): string {
  return d.month === 1 ? monthKey({ year: d.year - 1, month: 12 }) : monthKey({ year: d.year, month: d.month - 1 });
}

/** The `appliedThrough` of a plan created today: the first payment is this month's if its day is still ahead, else next month's. */
export function firstApplied(today: Day, day: number): string {
  const due = Math.min(day, daysInMonth(today.year, today.month));
  return due > today.day ? prevMonthKey(today) : monthKey({ year: today.year, month: today.month });
}

/** Every payment date that has already arrived since `appliedThrough`, oldest first. */
function elapsed(plan: RecurringPlan, today: Day): Day[] {
  const out: Day[] = [];
  let m = parseMonthKey(plan.appliedThrough);
  for (let i = 0; i < 24; i++) {
    m = m.month === 12 ? { year: m.year + 1, month: 1 } : { year: m.year, month: m.month + 1 };
    const at: Day = { ...m, day: Math.min(plan.day, daysInMonth(m.year, m.month)) };
    if (at.year > today.year || (at.year === today.year && (at.month > today.month || (at.month === today.month && at.day > today.day)))) break;
    out.push(at);
  }
  return out;
}

/** Payments to record now, oldest first, each on its own date (only the newest `MAX_CATCH_UP`). */
export const dueOccurrences = (plan: RecurringPlan, today: Day): Day[] => elapsed(plan, today).slice(-MAX_CATCH_UP);

/** The month a plan is settled through after recording: every elapsed month, including ones beyond the catch-up cap. */
export function appliedAfter(plan: RecurringPlan, today: Day): string {
  const all = elapsed(plan, today);
  return all.length === 0 ? plan.appliedThrough : monthKey(all[all.length - 1]);
}
