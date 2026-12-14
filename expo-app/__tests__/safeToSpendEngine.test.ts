/** @jest-environment node */
import { currencyFromCode } from '../src/core/currency';
import { daysToNextPayday, daysUntilPayday } from '../src/domain/analytics';
import { safeToSpendEngine } from '../src/domain/safeToSpendEngine';
import { AppController } from '../src/state/appController';
import { safeToSpend, todayAllowance } from '../src/state/selectors';
import { SqlJsDriver } from './helpers/sqlJsDriver';

/** D-240 — the safe-to-spend engine (docs/FINANCIAL_DEFINITIONS.md §4–5). All amounts in baisa. */
const base = { availableMinor: 600_000, spentMinor: 0, plannedSavingMinor: 0, reservedMinor: 0, daysLeft: 10, liquidMinor: null as number | null };

describe('engine: the lower of the budget ceiling and the cash ceiling', () => {
  test('no cash/bank account: the budget ceiling stands alone', () => {
    const r = safeToSpendEngine(base);
    expect(r).toMatchObject({ perDayMinor: 60_000, budgetPerDayMinor: 60_000, cashPerDayMinor: null, binding: 'budget', liquidAfterReservedMinor: null });
  });

  test('little cash in hand caps a generous budget', () => {
    const r = safeToSpendEngine({ ...base, liquidMinor: 100_000 });
    expect(r).toMatchObject({ budgetPerDayMinor: 60_000, cashPerDayMinor: 10_000, perDayMinor: 10_000, binding: 'cash' });
  });

  test('a tight budget caps plenty of cash', () => {
    const r = safeToSpendEngine({ ...base, spentMinor: 500_000, liquidMinor: 900_000 });
    expect(r).toMatchObject({ budgetPerDayMinor: 10_000, cashPerDayMinor: 90_000, perDayMinor: 10_000, binding: 'budget' });
  });

  test('equal ceilings report equal', () => {
    expect(safeToSpendEngine({ ...base, liquidMinor: 600_000 }).binding).toBe('equal');
  });

  test('reserved obligations come off both ceilings', () => {
    const r = safeToSpendEngine({ ...base, reservedMinor: 100_000, liquidMinor: 600_000 });
    expect(r.budgetPerDayMinor).toBe(50_000);
    expect(r.cashPerDayMinor).toBe(50_000);
    expect(r.liquidAfterReservedMinor).toBe(500_000);
  });

  test('planned saving reduces the budget ceiling only (savings are not in the liquid balance)', () => {
    const r = safeToSpendEngine({ ...base, plannedSavingMinor: 200_000, liquidMinor: 600_000 });
    expect(r.budgetPerDayMinor).toBe(40_000);
    expect(r.cashPerDayMinor).toBe(60_000);
    expect(r.perDayMinor).toBe(40_000);
  });

  test('zero balance → 0; overdrawn → 0, never negative', () => {
    expect(safeToSpendEngine({ ...base, liquidMinor: 0 }).perDayMinor).toBe(0);
    const r = safeToSpendEngine({ ...base, liquidMinor: -50_000 });
    expect(r).toMatchObject({ perDayMinor: 0, cashPerDayMinor: 0, liquidAfterReservedMinor: -50_000 });
  });

  test('obligations larger than cash → 0, and the shortfall is visible', () => {
    const r = safeToSpendEngine({ ...base, reservedMinor: 300_000, liquidMinor: 100_000 });
    expect(r.perDayMinor).toBe(0);
    expect(r.liquidAfterReservedMinor).toBe(-200_000);
  });

  test('nothing available in the budget → 0 even with cash in hand', () => {
    expect(safeToSpendEngine({ ...base, availableMinor: 0, liquidMinor: 900_000 }).perDayMinor).toBe(0);
  });

  test('rounds DOWN to a whole baisa, never up', () => {
    expect(safeToSpendEngine({ ...base, availableMinor: 10_000, daysLeft: 3 }).perDayMinor).toBe(3_333);
    expect(safeToSpendEngine({ ...base, liquidMinor: 10_000, availableMinor: 99_999_999, daysLeft: 3 }).perDayMinor).toBe(3_333);
  });

  test('days left is clamped to at least 1 (payday today, a zero or negative count)', () => {
    expect(safeToSpendEngine({ ...base, daysLeft: 0 }).perDayMinor).toBe(600_000);
    expect(safeToSpendEngine({ ...base, daysLeft: -4 }).perDayMinor).toBe(600_000);
  });

  test('today\'s own spending does not shrink today\'s limit, on either ceiling', () => {
    // 600 available, 50 spent today, 550 in cash after it: the day started with 600 / 600 over 10 days.
    const r = safeToSpendEngine({ ...base, spentMinor: 50_000, liquidMinor: 550_000, spentTodayMinor: 50_000 });
    expect(r.budgetPerDayMinor).toBe(60_000);
    expect(r.cashPerDayMinor).toBe(60_000);
  });

  test('integers in, integers out (no float drift over many small figures)', () => {
    const r = safeToSpendEngine({ ...base, availableMinor: 1_000_003, daysLeft: 7, liquidMinor: 999_999 });
    expect(Number.isInteger(r.perDayMinor)).toBe(true);
    expect(r.perDayMinor).toBe(Math.floor(999_999 / 7));
  });
});

describe('day counting: month boundaries, leap year, short months', () => {
  test('payday after the end of a short month clamps to its last day', () => {
    expect(daysUntilPayday({ year: 2027, month: 2, day: 10 }, 31)).toBe(18); // 28 Feb 2027
  });
  test('leap year: 29 Feb 2028 is a real day', () => {
    expect(daysUntilPayday({ year: 2028, month: 2, day: 10 }, 31)).toBe(19);
    expect(daysUntilPayday({ year: 2028, month: 2, day: 28 }, 29)).toBe(1);
  });
  test('year boundary: December to January payday', () => {
    expect(daysToNextPayday({ year: 2026, month: 12, day: 20 }, 5)).toBe(11 + 5);
  });
  test('on payday itself the count to the NEXT payday is used', () => {
    expect(daysUntilPayday({ year: 2026, month: 12, day: 5 }, 5)).toBe(0);
    expect(daysToNextPayday({ year: 2026, month: 12, day: 5 }, 5)).toBe(31);
  });
});

describe('integration: through the controller, accounts and obligations', () => {
  let t = new Date(2026, 11, 10, 12).getTime(); // 10 Dec 2026
  const now = () => new Date(t);
  let app: AppController;
  const s = () => app.getState();
  const food = () => s().categories.find((c) => c.key === 'food')!.id;
  const day = (d: number) => ({ year: 2026, month: 12, day: d });

  beforeEach(async () => {
    t = new Date(2026, 11, 10, 12).getTime();
    app = new AppController(new SqlJsDriver(), now);
    await app.init();
    await app.completeOnboarding({ currency: currencyFromCode('OMR'), monthlyIncomeMinor: 600_000, incomeLabel: 'salary' });
  });
  afterEach(() => app.dispose());

  test('with no accounts the result is exactly the budget ceiling (behaviour unchanged for those users)', () => {
    const r = safeToSpend(s())!;
    expect(r.cashPerDayMinor).toBeNull();
    expect(r.binding).toBe('budget');
    expect(r.perDayMinor).toBe(r.budgetPerDayMinor);
  });

  test('a large SAVINGS account does not raise it; neither does a credit card', async () => {
    await app.addAccount({ name: 'Bank', kind: 'bank', openingMinor: 31_000 });
    const before = safeToSpend(s())!;
    await app.addAccount({ name: 'Savings', kind: 'savings', openingMinor: 5_000_000 });
    await app.addAccount({ name: 'Card', kind: 'card', openingMinor: 0 });
    const after = safeToSpend(s())!;
    expect(after.perDayMinor).toBe(before.perDayMinor);
    expect(after.cashPerDayMinor).toBe(before.cashPerDayMinor);
    // 31 OMR in the bank over 22 days left to the cycle end, below the generous budget ceiling.
    expect(after.binding).toBe('cash');
  });

  test('spending on a card (debt) does not touch the cash ceiling, a bank payment does', async () => {
    await app.addAccount({ name: 'Bank', kind: 'bank', openingMinor: 300_000 });
    await app.addAccount({ name: 'Card', kind: 'card', openingMinor: 0 });
    const [bank, card] = s().accounts;
    const cash0 = safeToSpend(s())!.cashPerDayMinor!;
    t += 1000;
    await app.addExpense({ amountMinor: 50_000, categoryId: food(), date: day(10), note: 'card', accountId: card.id });
    expect(safeToSpend(s())!.cashPerDayMinor).toBe(cash0);
    t += 1000;
    await app.addExpense({ amountMinor: 50_000, categoryId: food(), date: day(10), note: 'bank', accountId: bank.id });
    expect(safeToSpend(s())!.cashPerDayMinor!).toBeLessThan(cash0);
  });

  test('an overdrawn bank gives zero, and today\'s allowance never goes negative', async () => {
    await app.addAccount({ name: 'Bank', kind: 'bank', openingMinor: -20_000 });
    expect(safeToSpend(s())!.perDayMinor).toBe(0);
    expect(todayAllowance(s())!.allowanceMinor).toBe(0);
  });

  test('an instalment due before payday is reserved from both ceilings', async () => {
    await app.setProfile({ goal: 'save', incomeType: 'salary', payday: 25, focusCategory: null, savingHabit: 'sometimes' } as never);
    await app.addAccount({ name: 'Bank', kind: 'bank', openingMinor: 400_000 });
    const free = safeToSpend(s())!;
    await app.addDebt({ name: 'Loan', originalMinor: 1_000_000, remainingMinor: 1_000_000, annualRatePercent: 0, monthlyPaymentMinor: 100_000, dueDay: 15 } as never);
    const reserved = safeToSpend(s())!;
    expect(reserved.reservedMinor).toBe(100_000);
    expect(reserved.cashPerDayMinor!).toBeLessThan(free.cashPerDayMinor!);
    expect(reserved.budgetPerDayMinor).toBeLessThan(free.budgetPerDayMinor);
  });

  test('a salary that has not been recorded yet is never counted', async () => {
    await app.setProfile({ goal: 'save', incomeType: 'salary', payday: 25, focusCategory: null, savingHabit: 'sometimes' } as never);
    await app.addAccount({ name: 'Bank', kind: 'bank', openingMinor: 20_000 });
    const r = safeToSpend(s())!;
    // Only the recorded 600 OMR income and the 20 OMR in hand exist; nothing for 25 Dec is added.
    expect(r.incomeMinor).toBe(600_000);
    expect(r.cashPerDayMinor).toBe(Math.floor(20_000 / r.daysLeft));
  });

  test('without a payday the cycle length is used; the engine still answers', async () => {
    const r = safeToSpend(s())!;
    expect(r.untilPayday).toBe(false);
    expect(r.daysLeft).toBeGreaterThanOrEqual(1);
  });
});
