/** @jest-environment node */
import { LIMITS } from '../src/domain/entitlements';
import { entitlementTier, type Entitlement, isTrialActive, LIMITED_MODE, NO_ENTITLEMENT, trialDaysLeft } from '../src/domain/entitlementState';

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 10);
const base = { tier: 'plus', source: 'store', checkedAt: now } as const;

test('no record, FREE and EXPIRED are Free', () => {
  expect(entitlementTier(null, now)).toBe('free');
  expect(entitlementTier(NO_ENTITLEMENT, now)).toBe('free');
  expect(entitlementTier({ ...base, state: 'EXPIRED', paidThrough: now + DAY }, now)).toBe('free');
});

test('a trial gives access only until it ends', () => {
  const t: Entitlement = { ...base, state: 'TRIAL', source: 'trial', trialEndsAt: now + 2 * DAY + 1 };
  expect(entitlementTier(t, now)).toBe('plus');
  expect(isTrialActive(t, now)).toBe(true);
  expect(trialDaysLeft(t, now)).toBe(3);
  expect(entitlementTier(t, now + 3 * DAY)).toBe('free');
  expect(trialDaysLeft(t, now + 3 * DAY)).toBe(0);
  expect(entitlementTier({ ...t, trialEndsAt: undefined }, now)).toBe('free');
});

test('paid, cancelled and grace keep access until paidThrough, then drop to Free', () => {
  for (const state of ['PREMIUM_MONTHLY', 'PREMIUM_ANNUAL', 'CANCELLED', 'BILLING_GRACE_PERIOD'] as const) {
    const e: Entitlement = { ...base, state, paidThrough: now + DAY };
    expect({ state, tier: entitlementTier(e, now) }).toEqual({ state, tier: 'plus' });
    expect({ state, tier: entitlementTier(e, now + DAY) }).toEqual({ state, tier: 'free' });
    expect(entitlementTier({ ...e, paidThrough: undefined }, now)).toBe('free');
  }
});

test('a purchase never maps to Free, and a Pro purchase stays Pro', () => {
  expect(entitlementTier({ ...base, tier: 'free', state: 'PREMIUM_ANNUAL', paidThrough: now + DAY }, now)).toBe('plus');
  expect(entitlementTier({ ...base, tier: 'pro', state: 'PREMIUM_ANNUAL', paidThrough: now + DAY }, now)).toBe('pro');
});

test('every limited capability declares how it behaves on Free', () => {
  for (const key of Object.keys(LIMITS)) expect({ key, mode: LIMITED_MODE[key] }).toEqual({ key, mode: expect.stringMatching(/^(read-only|manage-existing)$/) });
});
