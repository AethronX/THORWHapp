/** @jest-environment node */
/**
 * D-082: money left at the end of a month rolls into the next one, so a new
 * month without a salary yet does not start from zero.
 */
import { currencyFromCode } from '../src/core/currency';
import { carriedIn } from '../src/domain/analytics';
import { AppController } from '../src/state/appController';
import { availableTotal, monthRemaining, safeToSpend } from '../src/state/selectors';
import { SqlJsDriver } from './helpers/sqlJsDriver';

const OMR = currencyFromCode('OMR');
const m = (month: number, incomeMinor: number, expensesMinor: number) => ({ month: { year: 2026, month }, incomeMinor, expensesMinor });

describe('carriedIn (domain)', () => {
  test('nothing before → nothing carried', () => expect(carriedIn([])).toBe(0));
  test('a month left over rolls in', () => expect(carriedIn([m(10, 1_000_000, 700_000)])).toBe(300_000));
  test('leftovers add up across months', () => expect(carriedIn([m(9, 1_000_000, 900_000), m(10, 1_000_000, 800_000)])).toBe(300_000));
  test('an overspent month carries nothing, and does not eat the next salary', () => {
    expect(carriedIn([m(10, 500_000, 800_000)])).toBe(0);
    expect(carriedIn([m(9, 1_000_000, 600_000), m(10, 0, 500_000)])).toBe(0);
    expect(carriedIn([m(9, 500_000, 800_000), m(10, 1_000_000, 900_000)])).toBe(100_000);
  });
});

describe('a new month in the app', () => {
  let now = new Date(2026, 10, 20, 12); // 20 November 2026
  let app: AppController;
  beforeEach(async () => {
    now = new Date(2026, 10, 20, 12);
    app = new AppController(new SqlJsDriver(), () => now);
    await app.init();
    await app.completeOnboarding({ currency: OMR, monthlyIncomeMinor: 1_000_000, incomeLabel: 'راتب', profile: null });
    const food = app.getState().categories.find((c) => c.key === 'food')!.id;
    await app.addExpense({ amountMinor: 600_000, categoryId: food, date: { year: 2026, month: 11, day: 10 }, note: '' });
  });
  afterEach(() => app.dispose());

  test('the leftover follows into December and the day figure is not zero', async () => {
    now = new Date(2026, 11, 3, 12); // 3 December, no salary recorded yet
    await app.onResumed();
    const st = app.getState();
    expect(st.month).toEqual({ year: 2026, month: 12 });
    expect(st.incomes).toHaveLength(0);
    expect(st.carryOverMinor).toBe(400_000);
    expect(availableTotal(st)).toBe(400_000);
    const safe = safeToSpend(st)!;
    expect(safe).not.toBeNull();
    expect(safe.carriedMinor).toBe(400_000);
    expect(safe.perDayMinor).toBe(Math.floor(400_000 / 29));
  });

  test('the December salary adds to the leftover; December spending draws on both', async () => {
    now = new Date(2026, 11, 3, 12);
    await app.onResumed();
    await app.addIncome(1_000_000, 'راتب');
    const food = app.getState().categories.find((c) => c.key === 'food')!.id;
    await app.addExpense({ amountMinor: 100_000, categoryId: food, date: { year: 2026, month: 12, day: 2 }, note: '' });
    const st = app.getState();
    expect(availableTotal(st)).toBe(1_400_000);
    expect(monthRemaining(st)).toBe(1_300_000);
  });

  test('the current month is never counted in its own carry', () => {
    expect(app.getState().carryOverMinor).toBe(0);
  });
});
