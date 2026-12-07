/**
 * Regional wording (D-080). The Arabic UI speaks one neutral Gulf voice for
 * Oman, Saudi Arabia, the UAE, Kuwait, Bahrain and Qatar (docs/VOICE_GUIDE.md).
 *
 * This is the hook for later, small per-country touches. It is empty on
 * purpose and has two rules:
 *  - An override only changes wording, never the meaning, an amount or a
 *    legal/security text, and never turns the voice into one local dialect.
 *  - It is applied only when the user chose it in settings. The app never
 *    infers a country from how someone writes, and never switches by itself.
 */
import type { Locale } from '../state/appController';
import { STRINGS, type Strings } from './i18n';

export type RegionalOverrides = Readonly<Record<string, Partial<Strings>>>;

/** Country code (ISO 3166-1 alpha-2) → Arabic wording overrides. Empty today. */
export const REGIONAL_AR: RegionalOverrides = {};

/**
 * Strings for `locale`. `chosenRegion` must come from an explicit user
 * setting; pass null when the user has not chosen one (the default).
 */
export function stringsFor(locale: Locale, chosenRegion: string | null = null, overrides: RegionalOverrides = REGIONAL_AR): Strings {
  const base = STRINGS[locale];
  if (locale !== 'ar' || !chosenRegion) return base;
  const o = overrides[chosenRegion];
  return o ? { ...base, ...o } : base;
}
