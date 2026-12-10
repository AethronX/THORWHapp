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


/** A shop name reduced to a stable key: upper-case, letters and digits only, single spaces ("AL MAHA UNIVERSITY FS 12" → "AL MAHA UNIVERSITY FS"). */
export function merchantKey(name: string): string {
  return name
    .toUpperCase()
    .replace(/[^\p{L}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

/** merchant key → category id, as learned from the user's own choices (D-159). */
export function parseMerchantCats(raw: string | undefined): Record<string, number> {
  try {
    const o = raw ? JSON.parse(raw) : null;
    if (!o || typeof o !== 'object') return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(o)) if (typeof v === 'number' && Number.isInteger(v)) out[k] = v;
    return out;
  } catch {
    return {};
  }
}
