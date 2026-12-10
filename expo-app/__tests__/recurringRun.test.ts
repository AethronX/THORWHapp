/** @jest-environment node */
import { dayKey } from '../src/core/dates';
import { currencyFromCode } from '../src/core/currency';
import { AppController } from '../src/state/appController';
import { expenseTotal } from '../src/state/selectors';
import { SqlJsDriver } from './helpers/sqlJsDriver';

let now: Date;
let driver: SqlJsDriver;
let app: AppController;
const s = () => app.getState();
const OMR = currencyFromCode('OMR');

beforeEach(async () => {
  now = new Date(2026, 9, 10, 9); // 10 October
  driver = new SqlJsDriver();
  app = new AppController(driver, () => now);
  await app.init();
  await app.completeOnboarding({ currency: OMR });
});
afterEach(() => app.dispose());

const cat = () => s().categories[0].id;

describe('fixed monthly payments (D-173)', () => {
  test('start at the next occurrence: nothing back-dated, nothing doubled', async () => {
    await app.addRecurringPlan({ amountMinor: 150_000, categoryId: cat(), day: 5, note: 'إيجار' }); // 5 Oct has passed
    expect(expenseTotal(s())).toBe(0);
    now = new Date(2026, 10, 5, 8); // 5 Nov
    await app.applyRecurring();
    await app.setMonth({ year: 2026, month: 11 });
    expect(expenseTotal(s())).toBe(150_000);
    expect(s().expenses[0].date).toEqual({ year: 2026, month: 11, day: 5 });
    await app.applyRecurring(); // opening the app again never doubles it
    expect(s().expenses).toHaveLength(1);
  });

  test('a plan whose day is still ahead records this month', async () => {
    await app.addRecurringPlan({ amountMinor: 20_000, categoryId: cat(), day: 20, note: '' });
    expect(s().expenses).toHaveLength(0);
    now = new Date(2026, 9, 21, 8);
    await app.applyRecurring();
    expect(s().expenses).toHaveLength(1);
  });

  test('after a long absence the missed months are recorded on their own dates, once', async () => {
    await app.addRecurringPlan({ amountMinor: 10_000, categoryId: cat(), day: 1, note: '' });
    now = new Date(2027, 0, 15, 8); // Jan 15: Nov 1, Dec 1, Jan 1 are due
    await app.applyRecurring();
    await app.applyRecurring();
    await app.setMonth({ year: 2027, month: 1 }); // history reaches back three months
    expect(s().history.map((e) => dayKey(e.date)).sort()).toEqual(['2026-11-01', '2026-12-01', '2027-01-01']);
  });

  test('stopping keeps what was recorded and records nothing more; plans survive a restart', async () => {
    await app.addRecurringPlan({ amountMinor: 10_000, categoryId: cat(), day: 20, note: '' });
    const id = s().recurringPlans[0].id;
    await app.removeRecurringPlan(id);
    now = new Date(2026, 9, 25, 8);
    await app.applyRecurring();
    expect(s().expenses).toHaveLength(0);
    await app.addRecurringPlan({ amountMinor: 10_000, categoryId: cat(), day: 12, note: '' }); // 12 Oct has passed → starts in November
    expect(s().expenses).toHaveLength(0);
    await app.dispose();
    now = new Date(2026, 10, 13, 8);
    app = new AppController(driver, () => now);
    await app.init();
    expect(s().recurringPlans).toHaveLength(1);
    expect(s().expenses).toHaveLength(1); // 12 Nov arrived while the app was closed: recorded at start-up
  });
});
