import { addDays, compareDays, dayKey, parseDayKey, type Day } from "../core/dates";
import type { Expense } from "./models";

/**
 * D-200 — the 7-day challenge with friends, with no server and no accounts.
 * A challenge is only a start day. Everyone who joins with the same code
 * counts their own days in the same seven-day window, so the race is fair.
 * They compare by sharing their progress: «يومي ٥ من ٧، وأنت؟».
 * Nothing about anyone's money leaves the phone; the code holds only a date.
 */
export const CHALLENGE_DAYS = 7;

export interface Challenge {
  /** YYYY-MM-DD of the first day. */
  start: string;
}

export function parseChallenge(raw: string | undefined | null): Challenge | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as { start?: unknown };
    if (typeof v.start !== "string") return null;
    parseDayKey(v.start);
    return { start: v.start };
  } catch {
    return null;
  }
}

/** The code friends type: the start day as DDMM, e.g. 11 Dec → "1112". */
export function challengeCode(c: Challenge): string {
  const d = parseDayKey(c.start);
  return `${String(d.day).padStart(2, "0")}${String(d.month).padStart(2, "0")}`;
}

const toLatin = (s: string) =>
  s.replace(/[٠-٩]/g, (x) => String(x.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (x) => String(x.charCodeAt(0) - 0x06f0));

export type CodeResult =
  | { ok: true; challenge: Challenge }
  | { ok: false; reason: "invalid" | "ended" };

/**
 * Read a code typed by a friend (Arabic or Latin digits, spaces ignored). The year is the one that puts
 * the start nearest to today. A start more than one day ahead is invalid; a window that already ended is «ended».
 */
export function readCode(input: string, today: Day): CodeResult {
  const digits = toLatin(input).replace(/\D/g, "");
  if (digits.length !== 4) return { ok: false, reason: "invalid" };
  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2));
  if (month < 1 || month > 12 || day < 1) return { ok: false, reason: "invalid" };
  const candidates = [today.year, today.year - 1, today.year + 1]
    .map((year) => ({ year, month, day }))
    .filter((d) => {
      const t = new Date(d.year, d.month - 1, d.day);
      return t.getDate() === d.day && t.getMonth() === d.month - 1;
    })
    .filter((d) => compareDays(d, addDays(today, 1)) <= 0);
  if (candidates.length === 0) return { ok: false, reason: "invalid" };
  const start = candidates.sort((a, b) => compareDays(b, a))[0];
  const end = addDays(start, CHALLENGE_DAYS - 1);
  if (compareDays(end, today) < 0) return { ok: false, reason: "ended" };
  return { ok: true, challenge: { start: dayKey(start) } };
}

export interface ChallengeProgress {
  /** One per challenge day, oldest first: counted, and whether that day has come yet. */
  days: { key: string; counted: boolean; future: boolean; isToday: boolean }[];
  /** Days counted so far (the score). */
  score: number;
  /** Which day of the challenge today is (1..7), or 0 before it starts. */
  dayNo: number;
  /** The window is over (today is after the last day). */
  finished: boolean;
  /** All seven days counted. */
  perfect: boolean;
}

export function challengeProgress(
  c: Challenge,
  history: readonly Expense[],
  restDays: readonly string[],
  today: Day,
): ChallengeProgress {
  const counted = new Set([...history.map((e) => dayKey(e.date)), ...restDays]);
  const start = parseDayKey(c.start);
  const todayKey = dayKey(today);
  const days = Array.from({ length: CHALLENGE_DAYS }, (_, i) => {
    const d = addDays(start, i);
    const key = dayKey(d);
    const future = compareDays(d, today) > 0;
    return { key, counted: !future && counted.has(key), future, isToday: key === todayKey };
  });
  const score = days.filter((d) => d.counted).length;
  const idx = days.findIndex((d) => d.isToday);
  const finished = compareDays(addDays(start, CHALLENGE_DAYS - 1), today) < 0;
  return { days, score, dayNo: finished ? CHALLENGE_DAYS : idx + 1, finished, perfect: score === CHALLENGE_DAYS };
}

/** The longest run of counted days ever: the person's own record to beat. */
export function bestStreak(history: readonly Expense[], restDays: readonly string[]): number {
  const keys = [...new Set([...history.map((e) => dayKey(e.date)), ...restDays])].sort();
  let best = 0;
  let run = 0;
  let prev: Day | null = null;
  for (const k of keys) {
    const d = parseDayKey(k);
    run = prev && dayKey(addDays(prev, 1)) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}
