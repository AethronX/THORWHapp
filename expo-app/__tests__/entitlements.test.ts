/** @jest-environment node */
import { currencyFromCode } from '../src/core/currency';
import { atLeast, Entitlements, FEATURES, limitFor, limitReached, LIMITS, PRO_FEATURES, tierOf, TierRequiredError } from '../src/domain/entitlements';
import { AppController } from '../src/state/appController';
import { type Billing } from '../src/state/billing';
import { SqlJsDriver } from './helpers/sqlJsDriver';

const now = new Date(2026, 9, 9, 10);
afterEach(() => {
  Entitlements.enabled = false;
});

test('the table is monotonic: a higher tier never gets less (D-179)', () => {
  for (const [key, l] of Object.entries(LIMITS)) {
    expect({ key, ok: l.free <= l.plus && l.plus <= l.pro }).toEqual({ key, ok: true });
  }
  expect(atLeast('pro', 'plus')).toBe(true);
  expect(atLeast('free', 'plus')).toBe(false);
});

test('with the master switch off nobody is limited; on, free is limited and plus is not', () => {
  expect(limitFor('accounts', false)).toBe(Infinity);
  expect(limitReached('accounts', 99, false)).toBe(false);
  Entitlements.enabled = true;
  expect(limitFor('accounts', false)).toBe(LIMITS.accounts.free);
  expect(limitReached('accounts', LIMITS.accounts.free, false)).toBe(true);
  expect(limitReached('accounts', LIMITS.accounts.free, true)).toBe(false);
  expect(tierOf(true)).toBe('plus');
});

test('nothing is promised that is not built: no Pro-only feature exists yet', () => {
  expect(PRO_FEATURES).toEqual([]);
  expect(Object.keys(FEATURES)).toEqual([]);
});

test('the controller enforces the account limit, and a confirmed purchase lifts it', async () => {
  Entitlements.enabled = true;
  const store: Billing = { available: true, prices: async () => ({}), purchase: async () => true, restore: async () => true };
  const app = new AppController(new SqlJsDriver(), () => now, store);
  await app.init();
  await app.completeOnboarding({ currency: currencyFromCode('OMR') });
  for (let i = 0; i < LIMITS.accounts.free; i++) await app.addAccount({ name: `a${i}`, kind: 'cash', openingMinor: 0 });
  await expect(app.addAccount({ name: 'x', kind: 'cash', openingMinor: 0 })).rejects.toBeInstanceOf(TierRequiredError);
  expect(app.getState().accounts).toHaveLength(LIMITS.accounts.free);
  await app.buyPlus('tharwati_plus_annual');
  await app.addAccount({ name: 'x', kind: 'cash', openingMinor: 0 });
  expect(app.getState().accounts).toHaveLength(LIMITS.accounts.free + 1);
  await app.dispose();
});

test('the fixed-payment limit holds for free users', async () => {
  Entitlements.enabled = true;
  const app = new AppController(new SqlJsDriver(), () => now);
  await app.init();
  await app.completeOnboarding({ currency: currencyFromCode('OMR') });
  const cat = app.getState().categories[0].id;
  for (let i = 0; i < LIMITS.fixedPayments.free; i++) await app.addRecurringPlan({ amountMinor: 1000, categoryId: cat, day: 5, note: `p${i}` });
  await expect(app.addRecurringPlan({ amountMinor: 1000, categoryId: cat, day: 5, note: 'more' })).rejects.toBeInstanceOf(TierRequiredError);
  await app.dispose();
});
