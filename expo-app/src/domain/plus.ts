import { Entitlements, LIMITS } from './entitlements';

/**
 * Tharwati+ — the paid tier (docs/MONETIZATION.md).
 *
 * Principles, enforced here and in the paywall copy:
 * - Free stays genuinely useful forever: recording, budgets, goals, "available
 *   today" and its explanation, export/backup, lock and privacy are never paid.
 * - Plus only contains features that exist today. No "coming soon" promises.
 * - No ads, no tracking, no fake discounts or countdowns; cancel from the store.
 *
 * `PlusConfig.enabled` is the master switch. While it is false (the default,
 * until the owner approves billing and store products), every feature is
 * unlocked and no Plus UI is shown — users see no change at all.
 */
export const PlusConfig = Entitlements;

/** Proposed store product IDs (created in App Store Connect / Play Console by the owner). */
export const PLUS_PRODUCTS = [
  { id: 'tharwati_plus_annual', period: 'year' },
  { id: 'tharwati_plus_monthly', period: 'month' },
] as const;
export type PlusProductId = (typeof PLUS_PRODUCTS)[number]['id'];

/** What the free tier keeps when Plus is switched on (the table lives in entitlements.ts, D-179). */
export const FREE_LIMITS = { moneyLeaks: LIMITS.moneyLeaks.free, holdings: LIMITS.holdings.free } as const;

/** True when the user may use Plus features (always, while Plus is switched off). */
export function hasPlus(entitled: boolean, config: { enabled: boolean } = PlusConfig): boolean {
  return !config.enabled || entitled;
}

export class PlusRequiredError extends Error {
  constructor(readonly feature: 'holdings') {
    super(`Tharwati+ required: ${feature}`);
    this.name = 'PlusRequiredError';
  }
}
