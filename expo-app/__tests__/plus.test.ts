/** @jest-environment node */
import { currencyFromCode } from '../src/core/currency';
import { FREE_LIMITS, hasPlus, PlusConfig, PlusRequiredError } from '../src/domain/plus';
import { AppController } from '../src/state/appController';
import { type Billing, noBilling } from '../src/state/billing';
import { SqlJsDriver } from './helpers/sqlJsDriver';

const OMR = currencyFromCode('OMR');
const now = new Date(2026, 9, 9, 10);
afterEach(() => {
  PlusConfig.enabled = false;
});

test('while Plus is switched off (the default), everything is unlocked', () => {
  expect(PlusConfig.enabled).toBe(false);
  expect(hasPlus(false)).toBe(true);
  expect(hasPlus(false, { enabled: true })).toBe(false);
  expect(hasPlus(true, { enabled: true })).toBe(true);
});

async function started(billing: Billing = noBilling) {
  const app = new AppController(new SqlJsDriver(), () => now, billing);
  await app.init();
  await app.completeOnboarding({ currency: OMR });
  return app;
}

test('the free ledger limit is enforced by the controller, not only by the button', async () => {
  PlusConfig.enabled = true;
  const app = await started();
  for (let i = 0; i < FREE_LIMITS.holdings; i++) await app.addHolding({ name: `h${i}`, kind: 'fund', currency: 'OMR' });
  await expect(app.addHolding({ name: 'one more', kind: 'fund', currency: 'OMR' })).rejects.toBeInstanceOf(PlusRequiredError);
  expect(app.getState().holdings).toHaveLength(FREE_LIMITS.holdings);
  app.dispose();
});

test('with Plus switched off the same user is not limited', async () => {
  const app = await started();
  await app.addHolding({ name: 'a', kind: 'fund', currency: 'OMR' });
  await app.addHolding({ name: 'b', kind: 'gold', currency: 'OMR' });
  expect(app.getState().holdings).toHaveLength(2);
  app.dispose();
});

test('no store adapter: nothing can be bought or restored, nothing changes', async () => {
  PlusConfig.enabled = true;
  const app = await started();
  expect(app.billing.available).toBe(false);
  expect(await app.buyPlus('tharwati_plus_annual')).toBe(false);
  expect(await app.restorePlus()).toBe(false);
  expect(app.getState().plus).toBe(false);
  app.dispose();
});

test('a store that confirms a purchase unlocks Plus; a restore does too', async () => {
  PlusConfig.enabled = true;
  const bought: string[] = [];
  const store: Billing = { available: true, prices: async () => ({ tharwati_plus_annual: '9.900 ر.ع.' }), purchase: async (id) => (bought.push(id), true), restore: async () => true };
  const app = await started(store);
  expect(await app.buyPlus('tharwati_plus_annual')).toBe(true);
  expect(bought).toEqual(['tharwati_plus_annual']);
  expect(app.getState().plus).toBe(true);
  await app.addHolding({ name: 'a', kind: 'fund', currency: 'OMR' });
  await app.addHolding({ name: 'b', kind: 'fund', currency: 'OMR' });
  expect(app.getState().holdings).toHaveLength(2);
  app.dispose();

  const fresh = await started(store);
  expect(fresh.getState().plus).toBe(false);
  expect(await fresh.restorePlus()).toBe(true);
  expect(fresh.getState().plus).toBe(true);
  fresh.dispose();
});
