/**
 * On-device usage log (D-081, docs/retention/RETENTION_ANALYTICS_SPEC.md, layer L1).
 *
 * What it keeps: how many times each product event happened per local day,
 * and the moment each event happened for the first time (for time to first
 * value). What it never keeps: amounts, notes, names, question text or any
 * identifier. It lives in the settings table on this device only, nothing
 * sends it anywhere, and "delete all my data" deletes it with the rest.
 */
import { addDays, type Day, dayFromDate, dayKey, parseDayKey } from '../core/dates';

export const EVENT_NAMES = [
  'app_opened',
  'onboarding_started',
  'onboarding_completed',
  'salary_setup_completed',
  'budget_created',
  'expense_added',
  'daily_allowance_viewed',
  'financial_insight_viewed',
  'assistant_used',
  'goal_created',
  'goal_progress_updated',
  'weekly_review_viewed',
  'monthly_report_viewed',
  'notification_received',
  'notification_opened',
] as const;
export type EventName = (typeof EVENT_NAMES)[number];

export interface EventLog {
  /** "YYYY-MM-DD" → event → count that day. */
  readonly days: Readonly<Record<string, Readonly<Partial<Record<EventName, number>>>>>;
  /** event → first time it happened (ISO, minute precision). */
  readonly first: Readonly<Partial<Record<EventName, string>>>;
}

export const EMPTY_EVENTS: EventLog = { days: {}, first: {} };

/** Days of counts kept; older days are dropped (90-day retention + margin). */
export const KEEP_DAYS = 120;

const isName = (x: string): x is EventName => (EVENT_NAMES as readonly string[]).includes(x);

/** Minute precision only: nothing finer than needed for time to first value. */
function minuteIso(now: Date): string {
  const d = new Date(now.getTime());
  d.setSeconds(0, 0);
  return d.toISOString();
}

/** The log with one more `name` on `now`'s local day; days older than KEEP_DAYS are dropped. */
export function record(log: EventLog, name: EventName, now: Date): EventLog {
  const today = dayFromDate(now);
  const key = dayKey(today);
  const oldest = dayKey(addDays(today, -(KEEP_DAYS - 1)));
  const days: Record<string, Partial<Record<EventName, number>>> = {};
  for (const [k, v] of Object.entries(log.days)) if (k >= oldest) days[k] = v;
  const day = days[key] ?? {};
  days[key] = { ...day, [name]: (day[name] ?? 0) + 1 };
  const first = log.first[name] ? log.first : { ...log.first, [name]: minuteIso(now) };
  return { days, first };
}

/** Defensive parse: unknown events, bad counts and bad keys are dropped. */
export function parseEvents(json: string | null | undefined): EventLog {
  if (!json) return EMPTY_EVENTS;
  try {
    const v = JSON.parse(json) as { days?: unknown; first?: unknown };
    const days: Record<string, Partial<Record<EventName, number>>> = {};
    if (v.days && typeof v.days === 'object') {
      for (const [k, counts] of Object.entries(v.days as Record<string, unknown>)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !counts || typeof counts !== 'object') continue;
        const c: Partial<Record<EventName, number>> = {};
        for (const [n, x] of Object.entries(counts as Record<string, unknown>)) if (isName(n) && Number.isInteger(x) && (x as number) > 0) c[n] = x as number;
        days[k] = c;
      }
    }
    const first: Partial<Record<EventName, string>> = {};
    if (v.first && typeof v.first === 'object') {
      for (const [n, x] of Object.entries(v.first as Record<string, unknown>)) if (isName(n) && typeof x === 'string' && !Number.isNaN(Date.parse(x))) first[n] = x;
    }
    return { days, first };
  } catch {
    return EMPTY_EVENTS;
  }
}

export function serializeEvents(log: EventLog): string {
  return JSON.stringify(log);
}

/**
 * Time to first value in whole minutes: from the start of onboarding to the
 * first "available today" figure or the first expense, whichever came first.
 * Null until both ends exist.
 */
export function timeToFirstValueMinutes(log: EventLog): number | null {
  const start = log.first.onboarding_started;
  const ends = [log.first.daily_allowance_viewed, log.first.expense_added].filter((x): x is string => !!x).map(Date.parse);
  if (!start || ends.length === 0) return null;
  return Math.max(0, Math.round((Math.min(...ends) - Date.parse(start)) / 60000));
}

/** Local days (oldest first) on which the app was opened, within the kept window. */
export function activeDays(log: EventLog): Day[] {
  return Object.keys(log.days)
    .filter((k) => (log.days[k].app_opened ?? 0) > 0)
    .sort()
    .map(parseDayKey);
}
