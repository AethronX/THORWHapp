/**
 * The logging habit (D-118): small, on-device algorithms that make the daily
 * entry faster and its reminder better timed. They follow three ideas from
 * habit research, and nothing in them pushes, shames or hides how it works:
 *
 *  - A prompt works when it comes at the moment the person usually acts
 *    (Fogg's behaviour model: B = MAP — motivation, ability, prompt). So the
 *    reminder is timed by the user's own logging time, not a fixed hour.
 *  - Repetition in a stable context builds a habit, and one missed day does
 *    not undo it (Lally et al., 2010, European Journal of Social Psychology).
 *    So an honest day without spending counts, and a lapsed user is left alone
 *    after a few quiet days instead of being chased.
 *  - Fewer steps raise the odds of doing it (ability). So the shortcuts follow
 *    what the user logs now (recency and time of day), and a repeated note
 *    offers its usual amount.
 *
 * Everything here reads the user's own records on this device. Nothing is
 * sent anywhere and nothing is scored against other people.
 */
import { addDays, type Day, dayFromDate, dayKey } from '../core/dates';
import type { Category, Expense } from './models';
import { isRefund } from './models';
import { normalizeText } from './smart';

// -- when the user usually logs ------------------------------------------------

/** Days of history read to learn the usual logging time. */
export const LOG_TIME_WINDOW_DAYS = 45;
/** Same-day entries needed, on at least this many different days, before a time is learned. */
export const LOG_TIME_MIN_ENTRIES = 5;
export const LOG_TIME_MIN_DAYS = 3;

const localMinutes = (ms: number) => {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes();
};

/**
 * The minute of the day (local) at which the user usually records spending,
 * learned from entries recorded on the day they happened. Null until there is
 * a clear habit: back-filled entries say nothing about when the user logs.
 * The median, so one late night does not move it.
 */
export function usualLogMinute(history: readonly Expense[], today: Day): number | null {
  const from = dayKey(addDays(today, -LOG_TIME_WINDOW_DAYS));
  const samples: number[] = [];
  const days = new Set<string>();
  for (const e of history) {
    if (e.loggedAt == null) continue;
    const key = dayKey(e.date);
    if (key < from || key > dayKey(today)) continue;
    // Recorded on the day it happened: a real-time entry.
    if (dayKey(dayFromDate(new Date(e.loggedAt))) !== key) continue;
    samples.push(localMinutes(e.loggedAt));
    days.add(key);
  }
  if (samples.length < LOG_TIME_MIN_ENTRIES || days.size < LOG_TIME_MIN_DAYS) return null;
  samples.sort((a, b) => a - b);
  const mid = samples.length >> 1;
  const median = samples.length % 2 ? samples[mid] : Math.round((samples[mid - 1] + samples[mid]) / 2);
  return Math.round(median / 15) * 15;
}

// -- the shortcuts on home -----------------------------------------------------

/** A use from three weeks ago counts half as much as one today. */
export const SHORTCUT_HALF_LIFE_DAYS = 21;
/** Uses at about this time of day (± 2 hours) count this much more. */
export const SAME_TIME_BOOST = 1.5;
const NEAR_MINUTES = 120;

/**
 * Categories for one-tap logging, where this person spends most first (D-164):
 * each past expense counts by its amount, fading with age (recency), and more
 * when it was logged near the current time of day. Categories never used are
 * left out; the caller fills the row with defaults.
 */
export function rankShortcuts(history: readonly Expense[], candidates: readonly Category[], today: Day, nowMinutes: number): Category[] {
  const allowed = new Set(candidates.map((c) => c.id));
  const score = new Map<number, number>();
  const t0 = Date.UTC(today.year, today.month - 1, today.day);
  for (const e of history) {
    if (!allowed.has(e.categoryId) || isRefund(e)) continue;
    const age = Math.max(0, (t0 - Date.UTC(e.date.year, e.date.month - 1, e.date.day)) / 86400000);
    let w = Math.pow(0.5, age / SHORTCUT_HALF_LIFE_DAYS) * Math.max(1, e.amountMinor);
    if (e.loggedAt != null) {
      const diff = Math.abs(localMinutes(e.loggedAt) - nowMinutes);
      if (Math.min(diff, 1440 - diff) <= NEAR_MINUTES) w *= SAME_TIME_BOOST;
    }
    score.set(e.categoryId, (score.get(e.categoryId) ?? 0) + w);
  }
  return candidates.filter((c) => score.has(c.id)).sort((a, b) => score.get(b.id)! - score.get(a.id)! || a.id - b.id);
}

// -- the usual amount for a note -------------------------------------------------

/** Times a note must have been used with the same amount before it is offered. */
export const USUAL_AMOUNT_MIN = 2;

/**
 * The amount the user usually records with this note («قهوة» → 1.500), when
 * one amount is clearly the habit: used at least twice and more often than
 * any other. Offered as a chip the user taps, never filled in on its own.
 */
export function usualAmount(note: string, history: readonly Expense[]): number | null {
  const key = normalizeText(note);
  if (!key) return null;
  const counts = new Map<number, number>();
  for (const e of history) if (!isRefund(e) && normalizeText(e.note) === key) counts.set(e.amountMinor, (counts.get(e.amountMinor) ?? 0) + 1);
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (sorted.length === 0 || sorted[0][1] < USUAL_AMOUNT_MIN) return null;
  if (sorted.length > 1 && sorted[1][1] === sorted[0][1]) return null; // no single habit
  return sorted[0][0];
}

// -- days without spending -------------------------------------------------------

/** Days kept in the "nothing spent" list (older ones are dropped). */
export const REST_KEEP_DAYS = 120;

/** Adds `day` to the list of days the user said nothing was spent; keeps it sorted and bounded. */
export function markRestDay(days: readonly string[], day: Day): string[] {
  const from = dayKey(addDays(day, -REST_KEEP_DAYS));
  return [...new Set([...days, dayKey(day)])].filter((k) => k >= from).sort();
}

export function parseRestDays(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)).sort() : [];
  } catch {
    return [];
  }
}
