/** @jest-environment node */
/**
 * "Available today" must not count money already owed (FINANCIAL_INTEGRITY F-20):
 * an instalment due before payday and not yet paid is reserved, once, and only
 * until a payment for that month is recorded.
 */
import { currencyFromCode } from '../src/core/currency';
import { DEFAULT_PROFILE } from '../src/domain/profile';
import { AppController } from '../src/state/appController';
import { dueBeforePayday, safeToSpend } from '../src/state/selectors';
import { SqlJsDriver } from './helpers/sqlJsDriver';

const OMR = currencyFromCode('OMR');
// 3 December 2026; salary arrives on the 14th → 11 days left including today.
const now = () => new Date(2026, 11, 3, 12);
let app: AppController;

beforeEach(async () => {
  app = new AppController(new SqlJsDriver(), now);
  await app.init();
  await app.completeOnboarding({ currency: OMR, monthlyIncomeMinor: 1_200_000, incomeLabel: 'راتب', profile: { ...DEFAULT_PROFILE, payday: 14 } });
  const food = app.getState().categories.find((c) => c.key === 'food')!.id;
  await app.addExpense({ amountMinor: 300_000, categoryId: food, date: { year: 2026, month: 12, day: 2 }, note: '' });
});
afterEach(() => app.dispose());

test('without obligations: (income − spent − savings plan) ÷ days to payday', () => {
  const s = safeToSpend(app.getState())!;
  expect(s.daysLeft).toBe(11);
  expect(s.reservedMinor).toBe(0);
  expect(s.perDayMinor).toBe(Math.floor((1_200_000 - 300_000 - s.plannedSavingMinor) / 11));
});

test('an unpaid instalment due before payday is reserved; one due after payday is not', async () => {
  await app.addDebt({ name: 'قسط السيارة', remainingMinor: 5_000_000, annualRatePercent: 0, monthlyPaymentMinor: 145_000, dueDay: 7 });
  await app.addDebt({ name: 'بطاقة', remainingMinor: 400_000, annualRatePercent: 0, monthlyPaymentMinor: 50_000, dueDay: 20 });
  const s = safeToSpend(app.getState())!;
  expect(s.reserved.map((r) => r.name)).toEqual(['قسط السيارة']);
  expect(s.reservedMinor).toBe(145_000);
  expect(s.perDayMinor).toBe(Math.floor((1_200_000 - 300_000 - s.plannedSavingMinor - 145_000) / 11));
});

test('once this month’s payment is recorded (and counted as an expense), it is not reserved again', async () => {
  await app.addDebt({ name: 'قسط السيارة', remainingMinor: 5_000_000, annualRatePercent: 0, monthlyPaymentMinor: 145_000, dueDay: 7 });
  const debtId = app.getState().debts[0].id;
  await app.addDebtPayment({ debtId, amountMinor: 145_000, alsoExpense: true, note: '' });
  const st = app.getState();
  expect(dueBeforePayday(st, 11)).toEqual([]);
  const s = safeToSpend(st)!;
  // Counted once: in "spent", not also in "reserved".
  expect(s.spentMinor).toBe(445_000);
  expect(s.reservedMinor).toBe(0);
});

test('the reserve never exceeds what is still owed', async () => {
  await app.addDebt({ name: 'آخر قسط', remainingMinor: 20_000, annualRatePercent: 0, monthlyPaymentMinor: 145_000, dueDay: 10 });
  expect(safeToSpend(app.getState())!.reservedMinor).toBe(20_000);
});
