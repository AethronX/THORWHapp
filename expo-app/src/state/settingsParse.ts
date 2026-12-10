/** Tolerant readers for settings stored as JSON: malformed input is ignored, never thrown. */

export function parseCarryOverrides(raw: string | undefined): Record<string, number> {
  try {
    const o = raw ? JSON.parse(raw) : {};
    const out: Record<string, number> = {};
    if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (/^\d{4}-\d{2}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) out[k] = v;
    return out;
  } catch {
    return {};
  }
}

export interface SalaryPlan {
  amountMinor: number;
  /** Day of the month the salary arrives (1..31; clamped to the month's last day). */
  day: number;
  label: string;
}

export function parseSalaryPlan(raw: string | undefined): SalaryPlan | null {
  try {
    const o = raw ? JSON.parse(raw) : null;
    if (!o || typeof o.amountMinor !== 'number' || !(o.amountMinor > 0) || typeof o.day !== 'number' || o.day < 1 || o.day > 31) return null;
    return { amountMinor: Math.round(o.amountMinor), day: Math.round(o.day), label: typeof o.label === 'string' ? o.label : '' };
  } catch {
    return null;
  }
}

/** Defensive parse of the dismissed-guidance setting (string → string map only). */
export function parseDismissed(json: string | undefined): Record<string, string> {
  if (!json) return {};
  try {
    const v = JSON.parse(json) as unknown;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === 'string'));
  } catch {
    return {};
  }
}
