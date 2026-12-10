/**
 * Net worth over time (D-179). The app keeps ONE figure per month — the latest it saw that month — so the user
 * can see whether the number is moving the right way. Figures are what the user entered (assets, debts), never
 * a market feed; the history only starts the day this shipped and is never back-filled.
 */
export interface NetWorthPoint {
  /** 'YYYY-MM' of the financial month the figure belongs to. */
  m: string;
  minor: number;
}

export const MAX_POINTS = 36;

export function parseNetWorthHistory(json: string | undefined): NetWorthPoint[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json) as unknown;
    if (!Array.isArray(v)) return [];
    return v
      .filter((p): p is NetWorthPoint => !!p && typeof p === 'object' && typeof (p as NetWorthPoint).m === 'string' && /^\d{4}-\d{2}$/.test((p as NetWorthPoint).m) && Number.isSafeInteger((p as NetWorthPoint).minor))
      .map((p) => ({ m: p.m, minor: p.minor }))
      .sort((a, b) => a.m.localeCompare(b.m))
      .slice(-MAX_POINTS);
  } catch {
    return [];
  }
}

/** Sets this month's figure. Returns the SAME array when nothing changed, so the caller knows not to write. */
export function recordNetWorth(history: readonly NetWorthPoint[], m: string, minor: number): readonly NetWorthPoint[] {
  const last = history[history.length - 1];
  if (last && last.m === m && last.minor === minor) return history;
  return [...history.filter((p) => p.m !== m), { m, minor }].sort((a, b) => a.m.localeCompare(b.m)).slice(-MAX_POINTS);
}

/** Change against the latest EARLIER month on record; null while there is none (never invented). */
export function netWorthChange(history: readonly NetWorthPoint[], m: string, currentMinor: number): { fromMonth: string; deltaMinor: number } | null {
  const prev = [...history].reverse().find((p) => p.m < m);
  return prev ? { fromMonth: prev.m, deltaMinor: currentMinor - prev.minor } : null;
}
