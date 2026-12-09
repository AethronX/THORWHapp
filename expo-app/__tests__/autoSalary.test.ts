/** @jest-environment node */
import { currencyFromCode } from '../src/core/currency';
import { AppController } from '../src/state/appController';
import { incomeTotal } from '../src/state/selectors';
import { SqlJsDriver } from './helpers/sqlJsDriver';

const OMR = currencyFromCode('OMR');
let now: Date;
let driver: SqlJsDriver;
let app: AppController;
const s = () => app.getState();

beforeEach(async () => {
  now = new Date(2026, 9, 10, 9); // 10 October
  driver = new SqlJsDriver();
  app = new AppController(driver, () => now);
  await app.init();
});
afterEach(() => app.dispose());

describe('automatic salary (D-156)', () => {
  test('is recorded on payday, once, and not before', async () => {
    await app.setSalaryPlan({ amountMinor: 800000, day: 25, label: 'راتب' });
    expect(incomeTotal(s())).toBe(0); // 10 Oct: payday (25th) has not come
    now = new Date(2026, 9, 25, 8);
    await app.applyAutoSalary();
    expect(incomeTotal(s())).toBe(800000);
    await app.applyAutoSalary(); // opening the app again the same day never doubles it
    expect(incomeTotal(s())).toBe(800000);
    expect(s().incomes).toHaveLength(1);
  });

  test('the next month gets its own salary; a short month uses its last day', async () => {
    await app.setSalaryPlan({ amountMinor: 800000, day: 31, label: 'راتب' });
    now = new Date(2026, 9, 31, 8);
    await app.applyAutoSalary();
    now = new Date(2026, 10, 29, 8); // 29 Nov: before the 30th
    await app.applyAutoSalary();
    await app.setMonth({ year: 2026, month: 11 });
    expect(incomeTotal(s())).toBe(0);
    now = new Date(2026, 10, 30, 8); // 30 Nov is November's last day
    await app.applyAutoSalary();
    expect(incomeTotal(s())).toBe(800000);
  });

  test('never duplicates a salary the user already typed for the month', async () => {
    await app.addIncome(800000, 'راتب');
    await app.setSalaryPlan({ amountMinor: 800000, day: 5, label: 'راتب' }); // day 5 has passed
    expect(s().incomes).toHaveLength(1);
  });

  test('onboarding with the plan on: this month is recorded once, the plan survives a restart, turning it off stops it', async () => {
    await app.completeOnboarding({ currency: OMR, monthlyIncomeMinor: 800000, incomeLabel: 'راتب', salaryPlan: { amountMinor: 800000, day: 25, label: 'راتب' } });
    expect(s().incomes).toHaveLength(1);
    now = new Date(2026, 9, 25, 8);
    await app.applyAutoSalary();
    expect(s().incomes).toHaveLength(1); // not doubled
    app.dispose();
    now = new Date(2026, 10, 25, 8);
    app = new AppController(driver, () => now);
    await app.init();
    expect(s().salaryPlan?.day).toBe(25);
    expect(incomeTotal(s())).toBe(800000); // November's came by itself on the 25th
    await app.setSalaryPlan(null);
    expect(s().salaryPlan).toBeNull();
  });
});
