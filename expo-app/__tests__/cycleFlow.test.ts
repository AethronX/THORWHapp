/** @jest-environment node */
import { currencyFromCode } from '../src/core/currency';
import { AppController } from '../src/state/appController';
import { monthEndForecast, expenseTotal, incomeTotal, safeToSpend } from '../src/state/selectors';
import { SqlJsDriver } from './helpers/sqlJsDriver';

let now: Date;
let app: AppController;
const s = () => app.getState();
const day = (year: number, month: number, d: number) => ({ year, month, day: d });
const spend = (date: ReturnType<typeof day>, amountMinor: number) => app.addExpense({ amountMinor, categoryId: s().categories.find((c) => c.key === 'food')!.id, date, note: '' });

beforeEach(async () => {
  now = new Date(2026, 11, 28, 9); // 28 Dec 2026
  app = new AppController(new SqlJsDriver(), () => now);
  await app.init();
  await app.completeOnboarding({ currency: currencyFromCode('OMR') });
});
afterEach(() => app.dispose());

test('starting the month on the 25th groups spending by pay cycle (D-176)', async () => {
  await spend(day(2026, 12, 20), 5000); // before the cycle: belongs to the Nov cycle
  await spend(day(2026, 12, 26), 3000); // Dec cycle
  await spend(day(2027, 1, 3), 2000); // still the Dec cycle (a future date is only here as data)
  await app.setCycleStart(25);
  expect(s().cycleStart).toBe(25);
  expect(s().month).toEqual({ year: 2026, month: 12 });
  expect(s().expenses.map((e) => e.amountMinor).sort()).toEqual([2000, 3000]);
  expect(expenseTotal(s())).toBe(5000);
  await app.setMonth({ year: 2026, month: 11 });
  expect(expenseTotal(s())).toBe(5000);
});

test('the cycle rolls over on the start day, not on the 1st', async () => {
  await app.setCycleStart(25);
  now = new Date(2027, 0, 5, 9);
  await app.onResumed();
  expect(s().month).toEqual({ year: 2026, month: 12 }); // 5 Jan is still the December cycle
  now = new Date(2027, 0, 25, 9);
  await app.onResumed();
  expect(s().month).toEqual({ year: 2027, month: 1 });
});

test('daily allowance counts the days left in the cycle', async () => {
  await app.setCycleStart(25);
  await app.addIncome(300000, 'salary');
  now = new Date(2027, 0, 20, 9); // 20 Jan: cycle ends 24 Jan → 5 days left including today
  await app.onResumed();
  await app.setMonth({ year: 2026, month: 12 });
  expect(safeToSpend(s())?.daysLeft).toBe(5);
});

test('month-end forecast uses the cycle length', async () => {
  await app.setCycleStart(25);
  now = new Date(2026, 11, 29, 9); // day 5 of a 31-day cycle (25 Dec → 24 Jan)
  await app.onResumed();
  await spend(day(2026, 12, 26), 5000);
  const f = monthEndForecast(s());
  expect(f).not.toBeNull();
  expect(f as number).toBeGreaterThan(5000);
});

test('start day 1 keeps the calendar month exactly', async () => {
  await spend(day(2026, 12, 1), 1000);
  await spend(day(2026, 12, 31), 2000);
  await spend(day(2026, 11, 30), 4000);
  expect(s().cycleStart).toBe(1);
  expect(expenseTotal(s())).toBe(3000);
  expect(incomeTotal(s())).toBeGreaterThanOrEqual(0);
});

test('the setting survives a restart and is clamped', async () => {
  await app.setCycleStart(99);
  expect(s().cycleStart).toBe(28);
  await app.setCycleStart(26);
  const tables = await app.exportTables();
  expect(JSON.stringify(tables)).toContain('cycle_start');
});

test('auto-salary lands on payday inside the cycle (payday 1st with a 25th cycle = next month)', async () => {
  await app.setCycleStart(25);
  await app.setSalaryPlan({ amountMinor: 500000, day: 1, label: 'salary' });
  expect(incomeTotal(s())).toBe(0); // 28 Dec: the 1st of January has not come yet
  now = new Date(2027, 0, 1, 9);
  await app.onResumed();
  await app.applyAutoSalary();
  await app.setMonth({ year: 2026, month: 12 });
  expect(incomeTotal(s())).toBe(500000); // recorded once, in the December cycle
  await app.applyAutoSalary();
  expect(incomeTotal(s())).toBe(500000);
});

test('auto-salary on the 27th with a 25th cycle is paid inside the same cycle', async () => {
  await app.setCycleStart(25);
  now = new Date(2026, 11, 26, 9);
  await app.setSalaryPlan({ amountMinor: 400000, day: 27, label: 'salary' });
  expect(incomeTotal(s())).toBe(0);
  now = new Date(2026, 11, 27, 9);
  await app.applyAutoSalary();
  expect(incomeTotal(s())).toBe(400000);
});
