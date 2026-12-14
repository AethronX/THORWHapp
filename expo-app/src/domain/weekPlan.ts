import { addDays, Day, dayKey, dayToDate } from '../core/dates';

/**
 * D-226: the week's share of the safe daily amount.
 *
 * The week ends on the last day of the country's weekend (Saturday where the
 * weekend is Friday–Saturday, Sunday where it is Saturday–Sunday), so «this
 * week» is the week people live in, not an ISO week. What is left for the week
 * is the safe daily amount times the days from today to the week's end, today
 * included, never past the money cycle's end. The week's limit is that plus
 * what was already spent since the week began.
 */
export interface WeekPlan {
  /** What can still be spent from today to the end of the week. */
  readonly leftMinor: number;
  /** Spent from the week's first day up to today (refunds lower it). */
  readonly spentMinor: number;
  /** The week's limit: left + spent. */
  readonly limitMinor: number;
  /** Days counted in `leftMinor` (today included). */
  readonly days: number;
  /** The week's last day (or the cycle's, when that comes first). */
  readonly ends: Day;
  /** 0..6, Sunday = 0, of `ends`. */
  readonly endsWeekday: number;
}

/** 0..6 (Sunday = 0): the last day of the weekend — the weekend day that a working day follows. */
export function weekEndDay(weekend: readonly number[]): number {
  if (weekend.length === 0) return 6;
  const last = weekend.find((d) => !weekend.includes((d + 1) % 7));
  return last ?? weekend[weekend.length - 1];
}

/** The first day of the week that holds `today`. */
export function weekStartOf(today: Day, weekend: readonly number[]): Day {
  const end = weekEndDay(weekend);
  const dow = dayToDate(today).getDay();
  const toEnd = (end - dow + 7) % 7;
  return addDays(today, toEnd - 6);
}

export function weekPlan(args: {
  today: Day;
  perDayMinor: number;
  /** Days left in the money cycle, today included. */
  cycleDaysLeft: number;
  weekend: readonly number[];
  /** Every expense the state has loaded (refunds negative). */
  expenses: readonly { date: Day; amountMinor: number }[];
}): WeekPlan {
  const end = weekEndDay(args.weekend);
  const dow = dayToDate(args.today).getDay();
  const toEnd = (end - dow + 7) % 7;
  const days = Math.max(1, Math.min(toEnd + 1, args.cycleDaysLeft));
  const start = dayKey(addDays(args.today, toEnd - 6));
  const todayKey = dayKey(args.today);
  let spent = 0;
  for (const e of args.expenses) {
    const k = dayKey(e.date);
    if (k >= start && k <= todayKey) spent += e.amountMinor;
  }
  const spentMinor = Math.max(0, spent);
  const leftMinor = Math.max(0, args.perDayMinor) * days;
  const ends = addDays(args.today, days - 1);
  return { leftMinor, spentMinor, limitMinor: leftMinor + spentMinor, days, ends, endsWeekday: dayToDate(ends).getDay() };
}
