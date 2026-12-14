/**
 * D-232: what the home screen shows. The owner picks how much information the home carries: a preset
 * (minimal / balanced / full) or each section on its own, plus «less detail» that drops the small secondary
 * lines under figures. Only the layout is stored (device only); every figure still comes from the same selectors.
 */
export const HOME_SECTIONS = ['heroCards', 'today', 'setup', 'quick', 'month', 'accounts', 'categories', 'recent', 'attention', 'week'] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

export interface HomeLayout {
  /** Sections the user turned off. Empty = everything the home style draws. */
  readonly hidden: readonly HomeSection[];
  /** Drop the secondary lines (comparisons, captions, the assets/debts line). */
  readonly compact: boolean;
}

export type HomePreset = 'minimal' | 'balanced' | 'full';

/**
 * D-234: the default is the calm home — the headline, what you can spend today, the one thing to watch and the
 * latest records. The month tiles, accounts, categories and the extra cards are one switch away («full»).
 */
export const BALANCED_HOME: HomeLayout = { hidden: ['heroCards', 'month', 'accounts', 'categories', 'week'], compact: true };
export const FULL_HOME: HomeLayout = { hidden: [], compact: false };
export const DEFAULT_HOME_LAYOUT: HomeLayout = BALANCED_HOME;

export const HOME_PRESETS: Record<HomePreset, HomeLayout> = {
  // The number, today and the one thing to watch.
  minimal: { hidden: ['heroCards', 'month', 'accounts', 'categories', 'recent', 'week', 'setup'], compact: true },
  balanced: BALANCED_HOME,
  full: FULL_HOME,
};

/** Which sections each home style can draw, in the order they appear. */
export const SECTIONS_BY_STYLE: Record<'simple' | 'rich', readonly HomeSection[]> = {
  rich: ['heroCards', 'today', 'setup', 'month', 'accounts', 'categories', 'recent', 'attention'],
  simple: ['today', 'setup', 'quick', 'attention', 'recent', 'week'],
};

export const isShown = (l: HomeLayout, id: HomeSection): boolean => !l.hidden.includes(id);

export function toggleSection(l: HomeLayout, id: HomeSection): HomeLayout {
  const hidden = l.hidden.includes(id) ? l.hidden.filter((x) => x !== id) : [...l.hidden, id];
  return { ...l, hidden: HOME_SECTIONS.filter((x) => hidden.includes(x)) };
}

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** The preset a layout equals for a home style, or null when it was tuned by hand («custom»). Sections the style never draws do not count. */
export function presetOf(l: HomeLayout, style: 'simple' | 'rich'): HomePreset | null {
  const own = SECTIONS_BY_STYLE[style];
  const mine = l.hidden.filter((x) => own.includes(x));
  for (const k of Object.keys(HOME_PRESETS) as HomePreset[]) {
    const p = HOME_PRESETS[k];
    if (p.compact === l.compact && sameSet(mine, p.hidden.filter((x) => own.includes(x)))) return k;
  }
  return null;
}

export const serializeHomeLayout = (l: HomeLayout): string => JSON.stringify({ hidden: l.hidden, compact: l.compact });

/** Read a stored layout; anything unknown or malformed falls back to the default (the calm home). */
export function parseHomeLayout(raw: string | undefined | null): HomeLayout {
  if (!raw) return DEFAULT_HOME_LAYOUT;
  try {
    const v = JSON.parse(raw) as { hidden?: unknown; compact?: unknown };
    const hidden = Array.isArray(v.hidden) ? HOME_SECTIONS.filter((x) => (v.hidden as unknown[]).includes(x)) : [];
    return { hidden, compact: v.compact === true };
  } catch {
    return DEFAULT_HOME_LAYOUT;
  }
}
