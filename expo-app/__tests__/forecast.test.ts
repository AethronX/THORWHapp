/** @jest-environment node */
import { currencyFromCode } from '../src/core/currency';
import { budgetOutlook, goalEta } from '../src/domain/forecast';
import { AppController } from '../src/state/appController';
import { askAnswer } from '../src/state/assistant';
import { feedCandidates, personalFeed } from '../src/state/feed';
import { budgetOutlooks, goalEtaOf, upcoming } from '../src/state/selectors';
import { categoryLabel } from '../src/ui/format';
import { STRINGS } from '../src/ui/i18n';
import { SqlJsDriver } from './helpers/sqlJsDriver';

// Synthetic data only.
const oct20 = { year: 2026, month: 10, day: 20 };

describe('budget run-out', () => {
  test('34.500 of 50.000 by the 20th: 1.725 a day crosses the limit on the 29th', () => {
    expect(budgetOutlook({ spentMinor: 34500, limitMinor: 50000, today: oct20 })).toEqual({ status: 'willExceed', day: 29, projectedMinor: 53475 });
  });
  test('a slower pace stays within the limit', () => {
    expect(budgetOutlook({ spentMinor: 20000, limitMinor: 50000, today: oct20 })).toEqual({ status: 'within', projectedMinor: 31000 });
  });
  test('at or over the limit', () => {
    expect(budgetOutlook({ spentMinor: 50000, limitMinor: 50000, today: oct20 })).toEqual({ status: 'reached', overMinor: 0 });
    expect(budgetOutlook({ spentMinor: 61000, limitMinor: 50000, today: { ...oct20, day: 2 } })).toEqual({ status: 'reached', overMinor: 11000 });
  });
  test('refuses to guess in the first days of the month', () => {
    expect(budgetOutlook({ spentMinor: 30000, limitMinor: 50000, today: { ...oct20, day: 4 } })).toEqual({ status: 'needsData' });
    expect(budgetOutlook({ spentMinor: 0, limitMinor: 50000, today: { ...oct20, day: 10 } })).toEqual({ status: 'within', projectedMinor: 0 });
  });
  test('a crossing is never today or in the past, and never after the month', () => {
    // 49.990 by the 30th of a 31-day month: just under the limit, crossing on the 31st.
    expect(budgetOutlook({ spentMinor: 49990, limitMinor: 50000, today: { ...oct20, day: 30 } })).toEqual({ status: 'willExceed', day: 31, projectedMinor: 51656 });
  });
});

describe('goal arrival at the actual pace', () => {
  const base = { targetMinor: 1_200_000, savedMinor: 300_000, recent90Minor: 300_000, ageDays: 120, today: oct20 };
  test('100.000 a month for the 900.000 left: 9 months → July 2027', () => {
    expect(goalEta({ ...base, targetDate: { year: 2027, month: 12, day: 1 } })).toEqual({ status: 'eta', month: { year: 2027, month: 7 }, months: 9, paceMonthlyMinor: 100_000, onTime: true });
  });
  test('after the date when the pace is too slow', () => {
    expect(goalEta({ ...base, targetDate: { year: 2027, month: 3, day: 1 } })).toMatchObject({ status: 'eta', onTime: false });
  });
  test('a young goal reads its pace from its own age', () => {
    // 45 days: 150.000 over 1.5 months = 100.000 a month.
    expect(goalEta({ ...base, ageDays: 45, recent90Minor: 150_000, targetDate: { year: 2028, month: 1, day: 1 } })).toMatchObject({ paceMonthlyMinor: 100_000 });
  });
  test('no pace, no date', () => {
    expect(goalEta({ ...base, ageDays: 20, targetDate: { year: 2028, month: 1, day: 1 } })).toEqual({ status: 'needsData' });
    expect(goalEta({ ...base, recent90Minor: 0, targetDate: { year: 2028, month: 1, day: 1 } })).toEqual({ status: 'noPace' });
  });
});

// -----------------------------------------------------------------------------
// From a real controller over an in-memory database
// -----------------------------------------------------------------------------

async function started() {
  let now = new Date(2026, 6, 1, 10); // 1 Jul 2026: the goal is created
  const app = new AppController(new SqlJsDriver(), () => now);
  await app.init();
  await app.completeOnboarding({ currency: currencyFromCode('OMR'), monthlyIncomeMinor: 1_000_000 });
  await app.addGoal({ name: 'سيارة', targetMinor: 1_200_000, targetDate: { year: 2027, month: 12, day: 1 } });
  const goalId = app.getState().goals[0].id;
  for (const m of [7, 8, 9]) {
    now = new Date(2026, m, 1, 10); // 1 Aug, 1 Sep, 1 Oct
    await app.addContribution(goalId, 100_000);
  }
  now = new Date(2026, 9, 20, 10); // today: 20 Oct 2026
  await app.setMonth({ year: 2026, month: 10 });
  await app.addIncome(1_000_000, 'راتب');
  const cat = new Map(app.getState().categories.map((c) => [c.key, c.id]));
  const add = (key: string, amountMinor: number, month: number, day: number, note: string) => app.addExpense({ amountMinor, categoryId: cat.get(key)!, date: { year: 2026, month, day }, note });
  // A club fee paid around the 24th in Aug and Sep: expected again on 24 Oct.
  await add('entertainment', 15000, 8, 24, 'النادي');
  await add('entertainment', 15000, 9, 24, 'النادي');
  // Everyday food: 34.500 so far this month against a 50.000 limit.
  await add('food', 25000, 10, 6, 'لولو');
  await add('food', 9500, 10, 15, 'مطعم');
  await app.setBudget(cat.get('food')!, 50000);
  // A car loan due tomorrow.
  await app.addDebt({ name: 'قرض السيارة', remainingMinor: 3_000_000, annualRatePercent: 0, monthlyPaymentMinor: 150_000, dueDay: 21 });
  return { app, cat, goalId };
}

const label = (c: Parameters<typeof categoryLabel>[0]) => categoryLabel(c, STRINGS.ar);

test('upcoming: the recorded instalment and the repeat predicted from the user’s own months', async () => {
  const { app, cat } = await started();
  const st = app.getState();
  expect(upcoming(st).map((x) => [x.kind, x.name, x.amountMinor, x.inDays])).toEqual([
    ['debt', 'قرض السيارة', 150_000, 1],
    ['expected', 'النادي', 15000, 4],
  ]);
  expect(budgetOutlooks(st).get(cat.get('food')!)).toEqual({ status: 'willExceed', day: 29, projectedMinor: 53475 });
  expect(goalEtaOf(st, st.goals[0])).toEqual({ status: 'eta', month: { year: 2027, month: 7 }, months: 9, paceMonthlyMinor: 100_000, onTime: true });

  // The same figures answer in Ask.
  expect(askAnswer(st, 'وش المدفوعات القادمة؟', label)).toMatchObject({ kind: 'upcoming', totalMinor: 165_000, withinDays: 10 });
  expect(askAnswer(st, 'شو علي أدفع هالأسبوع', label)).toMatchObject({ kind: 'upcoming' });
  expect(askAnswer(st, 'كم صرفت على الفواتير', label)).toMatchObject({ kind: 'spent' });
  expect(askAnswer(st, 'كم باقي في ميزانية الأكل', label)).toMatchObject({ kind: 'budget', outlook: { status: 'willExceed', day: 29 } });
  expect(askAnswer(st, 'متى أوصل لهدف السيارة؟', label)).toMatchObject({ kind: 'goal', eta: { status: 'eta', month: { year: 2027, month: 7 }, onTime: true } });

  // Paying the instalment takes it off the list.
  await app.addDebtPayment({ debtId: app.getState().debts[0].id, amountMinor: 150_000, alsoExpense: false, note: '' });
  expect(upcoming(app.getState()).map((x) => x.name)).toEqual(['النادي']);
  app.dispose();
});

test('«For you» ranks by urgency and money, then learns what this person opens', async () => {
  const { app } = await started();
  const kinds = () => personalFeed(app.getState()).map((r) => `${r.item.kind}:${r.reason}`);
  expect(feedCandidates(app.getState()).map((x) => x.kind).sort()).toEqual(['due', 'due', 'eta', 'forecast', 'leak', 'runout']);
  // Due tomorrow is urgent and leads; then the club fee (expected, 4 days), then the food budget (9 days left).
  expect(kinds()).toEqual(['due:soon', 'due:ahead', 'runout:ahead']);

  // The user keeps opening goal cards and asking about goals…
  await app.feedLearn('goals', 'open');
  await app.feedLearn('goals', 'open');
  await app.feedLearn('goals', 'ask');
  expect(kinds()).toEqual(['due:soon', 'eta:interest', 'due:ahead']);

  // "Less like this" on the urgent instalment: it stays — learning never hides what is due tomorrow.
  const urgent = personalFeed(app.getState())[0].item;
  await app.feedLearn(urgent.topic, 'less', urgent.id);
  expect(personalFeed(app.getState())[0].item.id).toBe(urgent.id);

  // "Less like this" on the club fee: hidden for the rest of the month, even if the user later opens payments a lot.
  const club = feedCandidates(app.getState()).find((x) => x.kind === 'due' && x.pay.kind === 'expected')!;
  await app.feedLearn(club.topic, 'less', club.id);
  for (let i = 0; i < 5; i++) await app.feedLearn('bills', 'open');
  expect(app.getState().feedPrefs.hidden[club.id]).toBe('2026-10');
  expect(personalFeed(app.getState()).map((r) => r.item.id)).not.toContain(club.id);

  // Start over: back to the neutral order.
  await app.feedReset();
  expect(kinds()).toEqual(['due:soon', 'due:ahead', 'runout:ahead']);
  app.dispose();
});
