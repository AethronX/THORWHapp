/**
 * One place that says what Free, Plus and Pro each get (D-179).
 *
 * Rules (docs/MONETIZATION.md): essential money management is free forever — recording, budgets, goals,
 * «available today» and its explanation, backup/export, lock. Paid tiers only gate things that EXIST today,
 * by a limit or a feature, never by hiding data the user already has. Nothing is claimed that is not built:
 * Pro has no feature of its own yet, so it is the same as Plus until one ships (see PRO_FEATURES).
 *
 * The client cannot be the final authority on a purchase (a rooted phone can edit local state); real
 * enforcement needs the store receipt checked on a server. This module is the single switchboard the screens
 * and the controller both read, so moving the check to a server later changes one function (`tierOf`).
 */
export type Tier = 'free' | 'plus' | 'pro';
export const TIERS: readonly Tier[] = ['free', 'plus', 'pro'];
const RANK: Record<Tier, number> = { free: 0, plus: 1, pro: 2 };

/** Master switch: while off (the default), every limit is lifted and no paid UI appears. */
export const Entitlements = { enabled: false };

/** Numeric limits per tier. Infinity = no limit. Raising a free limit later never takes anything away. */
export const LIMITS = {
  /** Lines of «money leaks» itemised (the total is always shown). */
  moneyLeaks: { free: 1, plus: Infinity, pro: Infinity },
  /** Investments ledger holdings. */
  holdings: { free: 1, plus: Infinity, pro: Infinity },
  /** Accounts and wallets. Three covers cash + bank + savings, which is most people. */
  accounts: { free: 3, plus: 12, pro: 12 },
  /** Fixed monthly payments the app records by itself. */
  fixedPayments: { free: 8, plus: 30, pro: 30 },
} as const;
export type LimitKey = keyof typeof LIMITS;

/** Features that need a tier. Empty on purpose for Pro: nothing is promised that is not built. */
export const FEATURES = {
  // none yet: every shipped capability is either free or limited through LIMITS
} as const satisfies Record<string, Tier>;
export const PRO_FEATURES: readonly string[] = [];

/** The tier a user is on. Today: Plus if the store confirmed it, else Free. Pro arrives with a server check. */
export const tierOf = (plusEntitled: boolean): Tier => (plusEntitled ? 'plus' : 'free');

export const atLeast = (tier: Tier, min: Tier) => RANK[tier] >= RANK[min];

/** The limit that applies. With the master switch off nobody is limited. */
export function limitFor(key: LimitKey, plusEntitled: boolean, config: { enabled: boolean } = Entitlements): number {
  return config.enabled ? LIMITS[key][tierOf(plusEntitled)] : Infinity;
}

/** True when `count` items already fill the limit, so one more needs a higher tier. */
export const limitReached = (key: LimitKey, count: number, plusEntitled: boolean, config?: { enabled: boolean }) => count >= limitFor(key, plusEntitled, config);

export class TierRequiredError extends Error {
  constructor(readonly limit: LimitKey) {
    super(`A higher tier is required: ${limit}`);
    this.name = 'TierRequiredError';
  }
}
