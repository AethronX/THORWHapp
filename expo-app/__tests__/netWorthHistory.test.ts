/** @jest-environment node */
import { currencyFromCode } from '../src/core/currency';
import { netWorthChange, parseNetWorthHistory, recordNetWorth } from '../src/domain/netWorthHistory';
import { AppController } from '../src/state/appController';
import { SqlJsDriver } from './helpers/sqlJsDriver';

test('one figure per month, latest wins; unchanged returns the same array', () => {
  const a = recordNetWorth([], '2026-11', 100);
  expect(recordNetWorth(a, '2026-11', 100)).toBe(a);
  expect(recordNetWorth(a, '2026-11', 150)).toEqual([{ m: '2026-11', minor: 150 }]);
  expect(recordNetWorth(a, '2026-12', 90)).toHaveLength(2);
});

test('change is against the latest earlier month, and null while there is none', () => {
  expect(netWorthChange([{ m: '2026-12', minor: 500 }], '2026-12', 500)).toBeNull();
  const h = [{ m: '2026-10', minor: 100 }, { m: '2026-11', minor: 300 }, { m: '2026-12', minor: 350 }];
  expect(netWorthChange(h, '2026-12', 350)).toEqual({ fromMonth: '2026-11', deltaMinor: 50 });
});

test('garbage in storage is ignored, the list is capped', () => {
  expect(parseNetWorthHistory('nope')).toEqual([]);
  expect(parseNetWorthHistory(JSON.stringify([{ m: 'x', minor: 1 }, { m: '2026-01', minor: 1.5 }, { m: '2026-02', minor: 2 }]))).toEqual([{ m: '2026-02', minor: 2 }]);
  let h: ReturnType<typeof recordNetWorth> = [];
  for (let i = 0; i < 50; i++) h = recordNetWorth(h, `${2020 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`, i);
  expect(h).toHaveLength(36);
});

test('the controller records the month, then a new month shows the change', async () => {
  let now = new Date(2026, 10, 15, 10);
  const app = new AppController(new SqlJsDriver(), () => now);
  await app.init();
  await app.completeOnboarding({ currency: currencyFromCode('OMR') });
  await app.addAsset({ name: 'bank', kind: 'bank', valueMinor: 100000, isEstimate: false });
  expect(app.getState().netWorthHistory).toEqual([{ m: '2026-11', minor: 100000 }]);
  now = new Date(2026, 11, 3, 10);
  await app.addAsset({ name: 'gold', kind: 'gold', valueMinor: 25000, isEstimate: true });
  expect(app.getState().netWorthHistory).toEqual([{ m: '2026-11', minor: 100000 }, { m: '2026-12', minor: 125000 }]);
  await app.dispose();
});
