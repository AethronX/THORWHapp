/**
 * Financial health over time (D-201). One snapshot per financial month — the latest the user saw that month —
 * so the score can say WHY it moved: «+6 since November, mostly the savings rate». Only scores and part points
 * are kept (no amounts). Never back-filled: the first month on record has no change to explain.
 */
import type { HealthComponentKey, HealthScore } from './analytics';

export interface HealthPoint {
  /** 'YYYY-MM' of the financial month. */
  m: string;
  score: number;
  /** Points of each part that was measured that month (missing parts are absent, not zero). */
  parts: Partial<Record<HealthComponentKey, number>>;
}

export const MAX_HEALTH_POINTS = 24;
const KEYS: readonly HealthComponentKey[] = ['savings', 'budgets', 'cushion', 'tracking'];

export function parseHealthHistory(json: string | undefined): HealthPoint[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json) as unknown;
    if (!Array.isArray(v)) return [];
    const out: HealthPoint[] = [];
    for (const x of v) {
      if (!x || typeof x !== 'object') continue;
      const { m, score, parts } = x as Record<string, unknown>;
      if (typeof m !== 'string' || !/^\d{4}-\d{2}$/.test(m) || !Number.isInteger(score) || (score as number) < 0 || (score as number) > 100) continue;
      const clean: Partial<Record<HealthComponentKey, number>> = {};
      if (parts && typeof parts === 'object') for (const k of KEYS) { const n = (parts as Record<string, unknown>)[k]; if (Number.isInteger(n)) clean[k] = n as number; }
      out.push({ m, score: score as number, parts: clean });
    }
    return out.sort((a, b) => a.m.localeCompare(b.m)).slice(-MAX_HEALTH_POINTS);
  } catch {
    return [];
  }
}

/** The snapshot of a computed score; null when the score itself is null (nothing to remember). */
export function snapshot(m: string, h: HealthScore): HealthPoint | null {
  if (h.score == null) return null;
  const parts: Partial<Record<HealthComponentKey, number>> = {};
  for (const c of h.components) if (c.measured) parts[c.key] = c.points;
  return { m, score: h.score, parts };
}

/** Sets this month's snapshot. Returns the SAME array when nothing changed, so the caller knows not to write. */
export function recordHealth(history: readonly HealthPoint[], p: HealthPoint): readonly HealthPoint[] {
  const same = history.find((x) => x.m === p.m);
  if (same && same.score === p.score && KEYS.every((k) => same.parts[k] === p.parts[k])) return history;
  return [...history.filter((x) => x.m !== p.m), p].sort((a, b) => a.m.localeCompare(b.m)).slice(-MAX_HEALTH_POINTS);
}

export interface HealthChange {
  fromMonth: string;
  delta: number;
  /** The part that moved most and was measured in BOTH months; null when none moved. */
  driver: { key: HealthComponentKey; delta: number } | null;
}

/** Change against the latest EARLIER month on record; null while there is none (never invented). */
export function healthChange(history: readonly HealthPoint[], current: HealthPoint): HealthChange | null {
  const prev = [...history].reverse().find((p) => p.m < current.m);
  if (!prev) return null;
  let driver: HealthChange['driver'] = null;
  for (const k of KEYS) {
    const a = prev.parts[k];
    const b = current.parts[k];
    if (a == null || b == null || a === b) continue;
    if (!driver || Math.abs(b - a) > Math.abs(driver.delta)) driver = { key: k, delta: b - a };
  }
  return { fromMonth: prev.m, delta: current.score - prev.score, driver };
}
