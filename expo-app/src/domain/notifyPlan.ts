/**
 * Local reminders (D-081, docs/retention/NOTIFICATION_STRATEGY.md).
 *
 * A pure planner: given what is true today, it returns the few reminders
 * worth scheduling on this device in the next two weeks. The app cancels and
 * rebuilds the whole schedule on every open and every change, so a reminder
 * whose reason is gone (income recorded, review done, instalment paid) simply
 * disappears.
 *
 * Rules enforced here and tested:
 *  - Only reminders about things that happen with time passing. Things that
 *    only change while the user is in the app (a budget filling up, a goal
 *    deposit) are already shown there and are never sent as notifications.
 *  - At most one reminder per day and MAX_PER_WEEK in any 7 days.
 *  - Never between QUIET_START and QUIET_END local time.
 *  - The texts carry no amounts, names or numbers (see i18n `notify*`).
 */
import { addDays, compareDays, type Day, dayKey } from '../core/dates';

export const NOTIFY_KINDS = ['commitmentDue', 'payday', 'weeklyReview', 'logNudge', 'morning'] as const;
export type NotifyKind = (typeof NOTIFY_KINDS)[number];

export interface NotifyPrefs {
  /** The user turned reminders on (and the system allowed them). Off by default. */
  readonly enabled: boolean;
  readonly kinds: Readonly<Record<NotifyKind, boolean>>;
  /** Morning reminder time, minutes after local midnight. */
  readonly morningMinutes: number;
}

export const DEFAULT_NOTIFY: NotifyPrefs = {
  enabled: false,
  kinds: { commitmentDue: true, payday: true, weeklyReview: true, logNudge: true, morning: false },
  morningMinutes: 8 * 60 + 30,
};

/** Quiet hours, local time: nothing from 22:00 to 08:00. */
export const QUIET_START = 22 * 60;
export const QUIET_END = 8 * 60;
export const HORIZON_DAYS = 14;
export const MAX_PER_WEEK = 4;
/** Morning times the user can pick (all outside quiet hours). */
export const MORNING_CHOICES = [8 * 60, 8 * 60 + 30, 9 * 60 + 30, 12 * 60 + 30] as const;

/** When each kind goes off, unless it is the morning reminder. */
const AT: Record<Exclude<NotifyKind, 'morning' | 'logNudge'>, number> = { commitmentDue: 10 * 60, payday: 10 * 60 + 30, weeklyReview: 11 * 60 };
/** One reminder per day: the most useful wins. */
const PRIORITY: Record<NotifyKind, number> = { commitmentDue: 0, payday: 1, weeklyReview: 2, logNudge: 3, morning: 4 };
/** A commitment is announced this many days before it is due. */
export const DUE_NOTICE_DAYS = 2;

export interface NotifyFacts {
  today: Day;
  /** Minutes after local midnight, now. */
  nowMinutes: number;
  /** Due days of instalments and repeating payments not yet paid. */
  dueDays: readonly Day[];
  /** Paydays (this month and next) for which no income is recorded yet. */
  paydays: readonly Day[];
  /** Days the weekly review opens and is not done yet. */
  reviewDays: readonly Day[];
  /** The minute the user usually logs (domain/habit.ts); null until there is a habit to follow. */
  logMinute?: number | null;
  /** Something (or «nothing spent») is already recorded today. */
  loggedToday?: boolean;
}

/**
 * The logging nudge (D-118) comes this long after the user's usual time, and
 * only on the next NUDGE_DAYS days counted from the last time the app was
 * opened (the schedule is rebuilt on every open): a user who stops opening
 * the app gets at most that many and then silence — never a chase.
 */
export const NUDGE_DELAY = 45;
export const NUDGE_DAYS = 3;

export interface PlannedReminder {
  kind: NotifyKind;
  day: Day;
  minutes: number;
}

const inQuiet = (m: number) => m >= QUIET_START || m < QUIET_END;

export function plan(facts: NotifyFacts, prefs: NotifyPrefs): PlannedReminder[] {
  if (!prefs.enabled) return [];
  const { today, nowMinutes } = facts;
  const last = addDays(today, HORIZON_DAYS - 1);
  const inWindow = (d: Day, minutes: number) =>
    compareDays(d, today) >= 0 && compareDays(d, last) <= 0 && !(compareDays(d, today) === 0 && minutes <= nowMinutes) && !inQuiet(minutes);

  const all: PlannedReminder[] = [];
  const add = (kind: NotifyKind, day: Day, minutes: number) => {
    if (prefs.kinds[kind] && inWindow(day, minutes)) all.push({ kind, day, minutes });
  };
  for (const d of facts.dueDays) {
    // Two days ahead, or as early as still possible when the due day is closer.
    const notice = addDays(d, -DUE_NOTICE_DAYS);
    add('commitmentDue', compareDays(notice, today) < 0 ? today : notice, AT.commitmentDue);
  }
  for (const d of facts.paydays) add('payday', d, AT.payday);
  for (const d of facts.reviewDays) add('weeklyReview', d, AT.weeklyReview);
  if (facts.logMinute != null) {
    // Shifted into allowed hours: a late-night logger is reminded before quiet hours start.
    const at = Math.min(Math.max(facts.logMinute + NUDGE_DELAY, QUIET_END), QUIET_START - 15);
    for (let i = facts.loggedToday ? 1 : 0; i < NUDGE_DAYS; i++) add('logNudge', addDays(today, i), at);
  }
  for (let i = 0; i < HORIZON_DAYS; i++) add('morning', addDays(today, i), prefs.morningMinutes);

  // One per day (most useful first), then at most MAX_PER_WEEK in any 7 days.
  const byDay = new Map<string, PlannedReminder>();
  for (const r of all.sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind])) if (!byDay.has(dayKey(r.day))) byDay.set(dayKey(r.day), r);
  const ordered = [...byDay.values()].sort((a, b) => compareDays(a.day, b.day));
  const kept: PlannedReminder[] = [];
  for (const r of ordered) {
    const weekAgo = addDays(r.day, -6);
    const inLast7 = kept.filter((k) => compareDays(k.day, weekAgo) >= 0).length;
    if (inLast7 < MAX_PER_WEEK) kept.push(r);
  }
  return kept;
}

export function parseNotifyPrefs(json: string | null | undefined): NotifyPrefs {
  if (!json) return DEFAULT_NOTIFY;
  try {
    const v = JSON.parse(json) as Partial<{ enabled: unknown; kinds: Record<string, unknown>; morningMinutes: unknown }>;
    const kinds = { ...DEFAULT_NOTIFY.kinds };
    for (const k of NOTIFY_KINDS) if (typeof v.kinds?.[k] === 'boolean') kinds[k] = v.kinds[k] as boolean;
    const m = v.morningMinutes;
    return {
      enabled: v.enabled === true,
      kinds,
      morningMinutes: typeof m === 'number' && Number.isInteger(m) && !inQuiet(m) ? m : DEFAULT_NOTIFY.morningMinutes,
    };
  } catch {
    return DEFAULT_NOTIFY;
  }
}
