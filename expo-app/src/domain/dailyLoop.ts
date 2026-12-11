import { addDays, dayKey, type Day } from "../core/dates";
import type { Expense } from "./models";

/**
 * D-192 — the daily loop. Pure functions behind the home «week stamps» card:
 * seven stamps (one per day, filled when the day counted: an expense was recorded or the person
 * said «nothing spent»), the next step on the streak ladder, and one true line about today.
 * Nothing here invents a number: every figure comes from the person's own records.
 */
export interface Stamp {
  key: string;
  counted: boolean;
  isToday: boolean;
}

/** The last seven days, oldest first, today last. */
export function weekStamps(
  history: readonly Expense[],
  restDays: readonly string[],
  today: Day,
): Stamp[] {
  const counted = new Set([...history.map((e) => dayKey(e.date)), ...restDays]);
  return Array.from({ length: 7 }, (_, i) => {
    const key = dayKey(addDays(today, i - 6));
    return { key, counted: counted.has(key), isToday: i === 6 };
  });
}

/** The ladder of streak steps worth a small celebration. Early steps are close on purpose. */
export const STEPS = [3, 7, 14, 30, 60, 100, 200, 365] as const;

export function nextStep(
  streak: number,
): { target: number; left: number } | null {
  const target = STEPS.find((x) => x > streak);
  return target === undefined ? null : { target, left: target - streak };
}

export type DayInsight =
  | { kind: "underAverage"; savedMinor: number }
  | { kind: "daysOfWeek"; n: number }
  | null;

/**
 * One true thing about today, once it counted. Under the person's own average of the six days before →
 * say by how much (a day with nothing spent included); otherwise how many of the last seven days counted.
 */
export function dayInsight(
  history: readonly Expense[],
  restDays: readonly string[],
  today: Day,
): DayInsight {
  const stamps = weekStamps(history, restDays, today);
  const todayStamp = stamps[6];
  if (!todayStamp.counted) return null;
  const spent = new Map<string, number>();
  for (const e of history)
    spent.set(dayKey(e.date), (spent.get(dayKey(e.date)) ?? 0) + e.amountMinor);
  const before = stamps.slice(0, 6).map((x) => spent.get(x.key) ?? 0);
  const avg = Math.round(before.reduce((a, b) => a + b, 0) / 6);
  const now = spent.get(todayStamp.key) ?? 0;
  if (avg > 0 && now < avg)
    return { kind: "underAverage", savedMinor: avg - now };
  const n = stamps.filter((x) => x.counted).length;
  return n >= 3 ? { kind: "daysOfWeek", n } : null;
}
