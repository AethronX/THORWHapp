/**
 * The subscription state and the one function that turns it into a tier (D-181, docs/THARWATI_SUBSCRIPTION_ARCHITECTURE.md §2).
 *
 * Access is decided by dates, never by the state's name: a cancelled or in-grace subscription keeps access until
 * the period the user already paid for ends. Nothing here buys anything; it only reads what a provider (or the
 * local trial) recorded. The master switch in `entitlements.ts` is still off, so users are unaffected.
 */
import { type Tier } from './entitlements';

export type EntitlementState = 'FREE' | 'TRIAL' | 'PREMIUM_MONTHLY' | 'PREMIUM_ANNUAL' | 'CANCELLED' | 'BILLING_GRACE_PERIOD' | 'EXPIRED';
export type EntitlementSource = 'none' | 'trial' | 'store';

export type Entitlement = {
  state: EntitlementState;
  /** The tier the provider says the purchase belongs to. */
  tier: Tier;
  /** Epoch ms. The trial gives access until this moment. */
  trialEndsAt?: number;
  /** Epoch ms. A paid, cancelled or in-grace subscription gives access until this moment. */
  paidThrough?: number;
  source: EntitlementSource;
  /** Epoch ms of the last time the provider confirmed this. */
  checkedAt: number;
};

export const NO_ENTITLEMENT: Entitlement = { state: 'FREE', tier: 'free', source: 'none', checkedAt: 0 };

/** The tier that applies at `now`. Expired or unknown means Free behaviour; stored data is never touched. */
export function entitlementTier(e: Entitlement | null | undefined, now: number): Tier {
  if (!e) return 'free';
  switch (e.state) {
    case 'TRIAL':
      return e.trialEndsAt !== undefined && now < e.trialEndsAt ? paid(e.tier) : 'free';
    case 'PREMIUM_MONTHLY':
    case 'PREMIUM_ANNUAL':
    case 'CANCELLED':
    case 'BILLING_GRACE_PERIOD':
      return e.paidThrough !== undefined && now < e.paidThrough ? paid(e.tier) : 'free';
    default:
      return 'free';
  }
}

/** A purchase never maps to `free`; a malformed record falls back to Plus (the only paid tier with content). */
const paid = (t: Tier): Tier => (t === 'free' ? 'plus' : t);

/** True when the screens may show «trial ends in N days» style text. */
export const isTrialActive = (e: Entitlement | null | undefined, now: number) => !!e && e.state === 'TRIAL' && entitlementTier(e, now) !== 'free';

/** Whole days left on the trial, rounded up; 0 when not in a trial. */
export function trialDaysLeft(e: Entitlement | null | undefined, now: number): number {
  if (!e || !isTrialActive(e, now) || e.trialEndsAt === undefined) return 0;
  return Math.ceil((e.trialEndsAt - now) / 86_400_000);
}

/** What a Premium-only feature does for someone on Free. Never «hidden»: existing data stays visible. */
export type LimitedMode = 'read-only' | 'manage-existing';

/**
 * Every Premium-only capability must say how it behaves without Premium. A test fails if a key is missing here
 * (entitlementState.test.ts), so a feature cannot ship that hides what the user already has.
 */
export const LIMITED_MODE: Readonly<Record<string, LimitedMode>> = {
  moneyLeaks: 'read-only', // the total stays; extra itemised lines are a Premium view
  holdings: 'manage-existing', // existing holdings stay editable; adding beyond the free limit needs Premium
  accounts: 'manage-existing',
  fixedPayments: 'manage-existing',
};
