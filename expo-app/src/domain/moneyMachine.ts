/**
 * "Money leaks" (تسريبات المال): money that leaves every month in the same
 * small ways, priced over a year at the user's own rate. Two kinds:
 *
 * - subscription: a payment that repeats monthly (same note, similar day and
 *   amount — `detectRecurring`) outside bill-type categories (rent, utilities,
 *   telecom, education, debt are obligations, not choices);
 * - habit: the same note bought >= HABIT_MIN_COUNT times in the last
 *   HABIT_WINDOW_DAYS days (coffee, snacks, taxis) outside bill categories.
 *
 * Every figure is the user's own recorded spending × 12. Nothing is promised:
 * the screen says "at your current rate" and shows the multiplication.
 * Pure and deterministic; tested in __tests__/moneyMachine.test.ts.
 */
import { addDays, compareDays, Day, monthOf } from '../core/dates';
import type { Expense } from './models';
import { detectRecurring, normalizeText } from './smart';

/** A habit needs at least this many purchases… */
export const HABIT_MIN_COUNT = 4;
/** …within this many days (today included). */
export const HABIT_WINDOW_DAYS = 30;
/** At most this many lines on the screen, largest first. */
export const MAX_LEAKS = 6;

export interface Leak {
  kind: 'subscription' | 'habit';
  /** The user's own note of the latest purchase. */
  label: string;
  categoryId: number;
  /** One month at the current rate. */
  monthlyMinor: number;
  /** monthlyMinor × 12. */
  annualMinor: number;
  /** Subscription: months seen; habit: purchases in the window. */
  count: number;
}

export interface MoneyMachine {
  leaks: Leak[];
  /** Sum of every leak's annual cost. */
  annualMinor: number;
  /** Expenses the result rests on (for the data-sufficiency line). */
  basedOn: number;
}

export function moneyMachine(args: { history: readonly Expense[]; today: Day; billCategoryIds: ReadonlySet<number> }): MoneyMachine {
  const { history, today, billCategoryIds } = args;
  const leaks: Leak[] = [];
  let basedOn = 0;

  const subs = detectRecurring(history, monthOf(today), billCategoryIds).filter((r) => !billCategoryIds.has(r.categoryId) && r.label);
  const subKeys = new Set<string>();
  for (const r of subs) {
    subKeys.add(`${r.categoryId}:${normalizeText(r.label)}`);
    leaks.push({ kind: 'subscription', label: r.label, categoryId: r.categoryId, monthlyMinor: r.amountMinor, annualMinor: r.amountMinor * 12, count: r.months });
    basedOn += r.months;
  }

  const from = addDays(today, -(HABIT_WINDOW_DAYS - 1));
  const groups = new Map<string, Expense[]>();
  for (const e of history) {
    if (billCategoryIds.has(e.categoryId) || compareDays(e.date, from) < 0 || compareDays(e.date, today) > 0) continue;
    const note = normalizeText(e.note);
    if (!note) continue;
    const key = `${e.categoryId}:${note}`;
    if (subKeys.has(key)) continue;
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  for (const items of groups.values()) {
    if (items.length < HABIT_MIN_COUNT) continue;
    const latest = [...items].sort((a, b) => compareDays(b.date, a.date) || b.id - a.id)[0];
    const monthly = items.reduce((t, e) => t + e.amountMinor, 0);
    leaks.push({ kind: 'habit', label: latest.note.trim(), categoryId: latest.categoryId, monthlyMinor: monthly, annualMinor: monthly * 12, count: items.length });
    basedOn += items.length;
  }

  leaks.sort((a, b) => b.annualMinor - a.annualMinor || a.label.localeCompare(b.label));
  const top = leaks.slice(0, MAX_LEAKS);
  return { leaks: top, annualMinor: top.reduce((t, l) => t + l.annualMinor, 0), basedOn };
}
