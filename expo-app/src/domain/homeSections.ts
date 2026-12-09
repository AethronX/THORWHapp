/**
 * Home sections the user can turn on (D-125). Home stays simple by default
 * (D-116): the day's number, logging and the latest records always show; these
 * extra sections are a choice, and each one hides itself when it has nothing
 * real to say (no empty charts, no placeholder numbers).
 */
export const HOME_SECTIONS = ['month', 'upcoming', 'budgets', 'goals', 'netWorth'] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

/** On by default: the month in one line and what is about to be paid. */
export const DEFAULT_HOME_SECTIONS: readonly HomeSection[] = ['month', 'upcoming'];

/** Reads the stored JSON list; anything unknown or malformed falls back to the default. */
export function parseHomeSections(json: string | undefined): readonly HomeSection[] {
  if (!json) return DEFAULT_HOME_SECTIONS;
  try {
    const v = JSON.parse(json) as unknown;
    if (!Array.isArray(v)) return DEFAULT_HOME_SECTIONS;
    // Kept in the canonical order, whatever order they were stored in.
    return HOME_SECTIONS.filter((k) => v.includes(k));
  } catch {
    return DEFAULT_HOME_SECTIONS;
  }
}

/** Turns one section on or off, keeping the canonical order. */
export function toggleHomeSection(current: readonly HomeSection[], key: HomeSection, on: boolean): HomeSection[] {
  return HOME_SECTIONS.filter((k) => (k === key ? on : current.includes(k)));
}
