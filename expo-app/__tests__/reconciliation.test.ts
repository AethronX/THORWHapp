/** @jest-environment node */
/**
 * D-225 financial reconciliation: every figure on screen is re-derived here from the raw records,
 * independently of the code that shows it, and must agree to the last minor unit.
 *   Net worth = assets − liabilities (accounts on both sides);
 *   account balance = opening + income − spending + refunds + transfers in − transfers out;
 *   month remaining = income + carried over − (spending − refunds);
 *   budget remaining = Σ limits − spending (net of refunds) in limited categories.
 */
import { currencyFromCode } from '../src/core/currency';
import { budgetPace } from '../src/domain/analytics';
import { AppController } from '../src/state/appController';
import { availableTotal, expenseTotal, incomeTotal, monthRemaining, netCashFlow, safeToSpend, spends, totalBudget, transactions, wealth } from '../src/state/selectors';
import { flowOf } from '../src/domain/transactions';
import { formatMoney } from '../src/ui/format';
import { SqlJsDriver } from './helpers/sqlJsDriver';

let t = new Date(2026, 11, 13, 12).getTime();
const now = () => new Date(t);
const tick = () => (t += 1000);
const day = (d: number) => ({ year: 2026, month: 12, day: d });
let app: AppController;
const s = () => app.getState();
const cat = (key: string) => s().categories.find((c) => c.key === key)!.id;
const acc = (name: string) => s().accounts.find((a) => a.name === name)!;

beforeEach(async () => {
  t = new Date(2026, 11, 13, 12).getTime();
  app = new AppController(new SqlJsDriver(), now);
  await app.init();
  await app.completeOnboarding({ currency: currencyFromCode('OMR'), monthlyIncomeMinor: 800000, incomeLabel: 'salary' });
});
afterEach(() => app.dispose());

async function world() {
  await app.addAccount({ name: 'Bank', kind: 'bank', openingMinor: 500000 });
  await app.addAccount({ name: 'Savings', kind: 'savings', openingMinor: 1000000 });
  await app.addAccount({ name: 'Card', kind: 'card', openingMinor: 0 });
  await app.addAccount({ name: 'Cash', kind: 'cash', openingMinor: 0 });
  tick();
  await app.addIncome(100001, 'freelance'); // odd minor unit: precision is kept to 0.001
  await app.addExpense({ amountMinor: 45000, categoryId: cat('transport'), date: day(13), note: '', accountId: acc('Bank').id });
  const shoes = await app.addExpense({ amountMinor: 86300, categoryId: cat('shopping'), date: day(13), note: '', accountId: acc('Card').id });
  await app.addExpense({ amountMinor: 1, categoryId: cat('food'), date: day(13), note: 'one baisa', accountId: acc('Cash').id });
  await app.addRefund({ amountMinor: 6300, note: '', refundOf: shoes, date: day(13) });
  await app.addTransfer({ fromId: acc('Bank').id, toId: acc('Savings').id, amountMinor: 100000 });
  await app.addAsset({ name: 'Gold', kind: 'gold', valueMinor: 2400000, isEstimate: true });
  await app.addDebt({ name: 'Car loan', remainingMinor: 4200000, annualRatePercent: 5, monthlyPaymentMinor: 150000, dueDay: 15 });
  await app.setBudget(cat('shopping'), 100000);
  await app.setBudget(cat('transport'), 50000);
}

test('every account balance equals opening + income − spending + refunds ± transfers, from the records', async () => {
  await world();
  // Bank is the default: the freelance income lands there.
  expect(acc('Bank').balanceMinor).toBe(500000 + 100001 - 45000 - 100000);
  expect(acc('Savings').balanceMinor).toBe(1000000 + 100000);
  expect(acc('Card').balanceMinor).toBe(-86300 + 6300); // negative: owed
  expect(acc('Cash').balanceMinor).toBe(-1); // a one-baisa overspend is kept, not rounded away
});

test('Net worth = assets − liabilities, accounts on both sides, nothing counted twice', async () => {
  await world();
  const w = wealth(s());
  const positive = s().accounts.filter((a) => a.balanceMinor > 0).reduce((x, a) => x + a.balanceMinor, 0);
  const owed = s().accounts.filter((a) => a.balanceMinor < 0).reduce((x, a) => x - a.balanceMinor, 0);
  expect(w.assetsMinor).toBe(2400000 + positive);
  expect(w.debtsMinor).toBe(4200000 + owed);
  expect(w.netMinor).toBe(w.assetsMinor - w.debtsMinor);
  expect(w.accountsInMinor).toBe(positive);
  expect(w.accountsOwedMinor).toBe(owed);
});

test('a transfer changes no total: income, spending, net worth and the month stay exactly the same', async () => {
  await world();
  const before = { inc: incomeTotal(s()), exp: expenseTotal(s()), net: wealth(s()).netMinor, left: monthRemaining(s()) };
  await app.addTransfer({ fromId: acc('Savings').id, toId: acc('Card').id, amountMinor: 80000 });
  expect({ inc: incomeTotal(s()), exp: expenseTotal(s()), net: wealth(s()).netMinor, left: monthRemaining(s()) }).toEqual(before);
});

test('monthly totals: spending is net of refunds and agrees with the unified history and the categories', async () => {
  await world();
  const gross = 45000 + 86300 + 1;
  expect(expenseTotal(s())).toBe(gross - 6300);
  expect(incomeTotal(s())).toBe(800000 + 100001);
  expect(flowOf(transactions(s()))).toEqual({ incomeMinor: incomeTotal(s()), spentMinor: expenseTotal(s()), refundedMinor: 6300, netMinor: netCashFlow(s()) });
  expect(spends(s()).reduce((x, c) => x + c.spentMinor, 0)).toBe(expenseTotal(s()));
});

test('Home «left this month» and Budgets «left in your budget» are two figures with two definitions, both from the records', async () => {
  await world();
  // Home: everything that came in this month (plus what earlier months left) minus all spending.
  expect(monthRemaining(s())).toBe(availableTotal(s()) - expenseTotal(s()));
  expect(monthRemaining(s())).toBe(800000 + 100001 + s().carryOverMinor - (45000 + 86300 + 1 - 6300));
  // Budgets: only the categories with a limit, against those limits.
  const limited = spends(s()).filter((x) => s().budgets.has(x.category.id));
  const spentLimited = limited.reduce((x, c) => x + c.spentMinor, 0);
  expect(totalBudget(s())).toBe(150000);
  expect(spentLimited).toBe(45000 + 86300 - 6300); // the 0.001 food spend has no limit, so it is not in here
  const budgetLeft = totalBudget(s()) - spentLimited;
  expect(budgetLeft).toBe(25000);
  // The budget's daily allowance comes from the budget, never from income.
  expect(budgetPace(totalBudget(s()), spentLimited, s().today).perDayMinor).toBe(Math.floor(25000 / 19));
  // Insights' «you can spend per day» is the income-side figure and never exceeds what is left of the month.
  const safe = safeToSpend(s())!;
  expect(safe.perDayMinor * safe.daysLeft).toBeLessThanOrEqual(monthRemaining(s()));
});

test('zero and negative balances, and a liabilities-only world, still reconcile', async () => {
  await app.addAccount({ name: 'Empty', kind: 'cash', openingMinor: 0 });
  expect(wealth(s())).toMatchObject({ assetsMinor: 0, debtsMinor: 0, netMinor: 0 });
  await app.addDebt({ name: 'Loan', remainingMinor: 1000, annualRatePercent: 0, monthlyPaymentMinor: 0, dueDay: null });
  tick();
  await app.addExpense({ amountMinor: 2500, categoryId: cat('food'), date: day(13), note: '' });
  expect(acc('Empty').balanceMinor).toBe(-2500);
  expect(wealth(s())).toMatchObject({ assetsMinor: 0, debtsMinor: 3500, netMinor: -3500 });
});

test('decimal precision per currency: OMR/KWD 3 places, USD 2, DJF none — integers in, exact text out', () => {
  const f = (minor: number, code: string) => formatMoney(minor, currencyFromCode(code), 'en');
  const body = (x: string) => x.split('\u00A0').pop();
  expect(body(f(1, 'OMR'))).toBe('0.001');
  expect(body(f(21600, 'OMR'))).toBe('21.600');
  expect(body(f(-86300, 'KWD'))).toBe('-86.300');
  expect(f(123456789, 'USD')).toBe('$\u00A01,234,567.89'.replace('$', f(0, 'USD').split('\u00A0')[0]));
  expect(body(f(123456789, 'USD'))).toBe('1,234,567.89');
  expect(body(f(1500, 'DJF'))).toBe('1,500');
  // Arabic keeps the digits left-to-right inside RTL text and the sign after the number.
  expect(formatMoney(-1, currencyFromCode('OMR'), 'ar')).toMatch(/^‎-0\.001‎ /);
});
