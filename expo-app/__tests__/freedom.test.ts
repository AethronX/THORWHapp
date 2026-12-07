/**
 * «أيام حريتك» (D-074). Synthetic numbers only: no real account or person.
 */
import { DAYS_PER_MONTH, daysFor, FREEDOM_LEVELS, freedom } from '../src/domain/freedom';
import type { MonthTotals } from '../src/domain/analytics';
import type { Asset, Category, CategoryKey, Debt, Expense, SavingsGoal } from '../src/domain/models';
import { STRINGS } from '../src/ui/i18n';

const KEYS: [CategoryKey, boolean][] = [
  ['housing', true],
  ['food', true],
  ['shopping', false],
];
const cats: Category[] = KEYS.map(([key, ess], i) => ({ id: i + 1, key, name: '', iconCode: i, isEssential: ess, archived: false }));
const id = (k: CategoryKey) => KEYS.findIndex(([x]) => x === k) + 1;
let n = 1;
const ex = (k: CategoryKey, omr: number, m: number): Expense => ({ id: n++, amountMinor: omr * 1000, categoryId: id(k), date: { year: 2026, month: m, day: 5 }, note: '' });
const asset = (aid: number, kind: Asset['kind'], omr: number): Asset => ({ id: aid, name: 'x', kind, valueMinor: omr * 1000, isEstimate: false, updatedDay: { year: 2026, month: 10, day: 1 } });
const goal = (saved: number): SavingsGoal => ({ id: 1, name: 'g', targetMinor: 1, savedMinor: saved * 1000, targetDate: { year: 2027, month: 1, day: 1 }, paused: false });
const debt = (remaining: number): Debt => ({ id: 1, name: 'd', originalMinor: remaining * 1000, paidMinor: 0, remainingMinor: remaining * 1000, annualRatePercent: 0, monthlyPaymentMinor: 0, dueDay: null });
const month = (m: number, income: number, spent: number): MonthTotals => ({ month: { year: 2026, month: m }, incomeMinor: income * 1000, expensesMinor: spent * 1000 });

// Essentials 400 a month in August and September (shopping is not essential and does not count).
const history = [ex('housing', 300, 8), ex('food', 100, 8), ex('housing', 300, 9), ex('food', 100, 9), ex('shopping', 500, 9)];
const base = { today: { year: 2026, month: 10, day: 12 }, history, categories: cats, trend: [] as MonthTotals[], goals: [] as SavingsGoal[], assets: [] as Asset[], debts: [] as Debt[], plannedSavingMinor: 0 };

test('no verdict without two months of essential spending', () => {
  const f = freedom({ ...base, history: [ex('housing', 300, 9)], assets: [asset(1, 'bank', 900)] });
  expect(f.runway).toEqual({ status: 'needsData', liquidMinor: 900000 });
  expect(f.summit).toEqual({ status: 'needsData' });
  expect(f.monthsToNext).toBeNull();
});

test('the runway is the emergency-fund measure in days: liquid savings ÷ essential spending', () => {
  // 1200 liquid ÷ 400 a month = exactly 3 months: the emergency shield, the same 3 months as the home tile.
  const f = freedom({ ...base, assets: [asset(1, 'bank', 1200), asset(2, 'property', 90000)] });
  expect(f.runway).toMatchObject({ status: 'ok', months: 3, days: Math.floor(3 * DAYS_PER_MONTH), monthlyEssentialMinor: 400000, reached: 'shield' });
  if (f.runway.status !== 'ok') throw new Error();
  expect(f.runway.days).toBe(91);
  // Next: 6 months = 2400, so 1200 to go.
  expect(f.runway.next).toEqual({ key: 'calm', months: 6, gapMinor: 1200000 });
  // One day of essentials: 400 × 12 / 365.
  expect(f.runway.dailyEssentialMinor).toBe(Math.round(400000 / DAYS_PER_MONTH));
});

test('goal money and the bank account are counted once, like everywhere else', () => {
  const f = freedom({ ...base, goals: [goal(400)], assets: [asset(1, 'bank', 400)] });
  expect(f.runway).toMatchObject({ status: 'ok', months: 1, reached: 'month' });
});

test('the ladder: nothing reached before a week; each level reached exactly at its threshold', () => {
  const at = (omr: number) => freedom({ ...base, assets: [asset(1, 'cash', omr)] }).runway;
  expect(at(0)).toMatchObject({ status: 'ok', days: 0, reached: null, next: { key: 'week' } });
  // A week is 7 days of 400 a month: 400 × 7 / (365 / 12) ≈ 92.055, so 92 is just short and 93 is enough.
  expect(at(92)).toMatchObject({ reached: null });
  expect(at(93)).toMatchObject({ reached: 'week', days: 7 });
  expect(at(400)).toMatchObject({ reached: 'month', next: { key: 'shield', gapMinor: 800000 } });
  expect(at(2400)).toMatchObject({ reached: 'calm', next: { key: 'year' } });
  expect(at(4800)).toMatchObject({ reached: 'year', next: null, days: 365 });
  expect(FREEDOM_LEVELS.map((l) => l.key)).toEqual(['week', 'month', 'shield', 'calm', 'year']);
});

test('the pace: what complete months really left over; else the plan; the open month never counts', () => {
  const trend = [month(8, 1000, 700), month(9, 1000, 900), month(10, 1000, 50)];
  const f = freedom({ ...base, trend, assets: [asset(1, 'bank', 1200)] });
  // (300 + 100) / 2 = 200 a month; 1200 to go → 6 months.
  expect(f.pace).toEqual({ source: 'actual', monthlyMinor: 200000 });
  expect(f.monthsToNext).toBe(6);
  // Spending more than earning: no actual pace, so the plan's amount is used.
  const plan = freedom({ ...base, trend: [month(8, 500, 700), month(9, 500, 700)], assets: [asset(1, 'bank', 1200)], plannedSavingMinor: 100000 });
  expect(plan.pace).toEqual({ source: 'plan', monthlyMinor: 100000 });
  expect(plan.monthsToNext).toBe(12);
  expect(freedom({ ...base, assets: [asset(1, 'bank', 1200)] }).pace).toBeNull();
});

test('the summit: 25 × a year of spending; savings, investments and gold minus debts work for you; home and car do not', () => {
  const trend = [month(8, 1000, 800), month(9, 1000, 1200), month(10, 0, 99999)];
  const f = freedom({ ...base, trend, assets: [asset(1, 'bank', 6000), asset(2, 'investment', 20000), asset(3, 'gold', 4000), asset(4, 'property', 90000), asset(5, 'vehicle', 8000)], debts: [debt(5000)] });
  // Average complete month 1000 → 12000 a year → target 300000.
  expect(f.summit).toEqual({ status: 'ok', annualSpendingMinor: 12000000, targetMinor: 300000000, workingMinor: 25000000, share: 25000 / 300000 });
  // Debts larger than what works for you: zero, never negative.
  const owed = freedom({ ...base, trend, assets: [asset(1, 'bank', 100)], debts: [debt(5000)] });
  expect(owed.summit).toMatchObject({ workingMinor: 0, share: 0 });
});

test('a sum in days of freedom (e.g. a year of money leaks)', () => {
  const r = freedom({ ...base, assets: [asset(1, 'bank', 400)] }).runway;
  expect(daysFor(4800000, r)).toBe(365);
  expect(daysFor(4800000, { status: 'needsData', liquidMinor: 0 })).toBeNull();
});

test('sharing tells the stage and the days, never an amount', () => {
  for (const s of [STRINGS.ar, STRINGS.en]) {
    const text = s.freedomShareText(s.freedomLevel.shield, s.freedomDays(91));
    expect(text).toContain(s.freedomLevel.shield);
    expect(text).not.toMatch(/ر\.ع|OMR|SAR|\$|\d{3,}/);
  }
  expect(STRINGS.ar.freedomDays(11)).toBe('11 يومًا');
  expect(STRINGS.ar.freedomDays(2)).toBe('يومين');
});
