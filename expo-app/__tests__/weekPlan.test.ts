import { weekEndDay, weekPlan, weekStartOf } from '../src/domain/weekPlan';
import { budgetSanity, spendStats } from '../src/domain/monthReport';
import type { Expense } from '../src/domain/models';

const d = (year: number, month: number, day: number) => ({ year, month, day });
const FRI_SAT = [5, 6];
const SAT_SUN = [6, 0];

describe('D-226 week plan', () => {
  it('ends the week on the last weekend day', () => {
    expect(weekEndDay(FRI_SAT)).toBe(6); // Saturday
    expect(weekEndDay(SAT_SUN)).toBe(0); // Sunday
    expect(weekEndDay([5])).toBe(5);
    expect(weekEndDay([])).toBe(6);
  });

  it('starts the Gulf week on Sunday', () => {
    // 2026-12-16 is a Wednesday → week began Sunday 13th.
    expect(weekStartOf(d(2026, 12, 16), FRI_SAT)).toEqual(d(2026, 12, 13));
    // A Saturday is the last day of its own week.
    expect(weekStartOf(d(2026, 12, 19), FRI_SAT)).toEqual(d(2026, 12, 13));
    // Sat–Sun weekend: the week runs Monday → Sunday.
    expect(weekStartOf(d(2026, 12, 16), SAT_SUN)).toEqual(d(2026, 12, 14));
  });

  it('limit = day limit × days to the week end + spent before today; left = limit − spent', () => {
    const expenses = [
      { date: d(2026, 12, 12), amountMinor: 9000 }, // Saturday, last week
      { date: d(2026, 12, 13), amountMinor: 2000 },
      { date: d(2026, 12, 16), amountMinor: 1500 },
      { date: d(2026, 12, 16), amountMinor: -500 }, // refund
      { date: d(2026, 12, 17), amountMinor: 7000 }, // future-dated, not counted
    ];
    const w = weekPlan({ today: d(2026, 12, 16), perDayMinor: 3000, cycleDaysLeft: 16, weekend: FRI_SAT, expenses });
    expect(w.days).toBe(4); // Wed, Thu, Fri, Sat
    // Limit: 3.000 × 4 days + 2.000 spent on Sunday = 14.000; spent 2.000 + (1.500 − 0.500) today = 3.000.
    expect(w.limitMinor).toBe(14000);
    expect(w.spentMinor).toBe(3000);
    expect(w.leftMinor).toBe(11000);
    expect(w.ends).toEqual(d(2026, 12, 19));
    expect(w.endsWeekday).toBe(6);
  });

  it('never runs past the cycle end, and never goes negative', () => {
    const w = weekPlan({ today: d(2026, 12, 30), perDayMinor: -200, cycleDaysLeft: 2, weekend: FRI_SAT, expenses: [] });
    expect(w.days).toBe(2);
    expect(w.ends).toEqual(d(2026, 12, 31));
    expect(w.leftMinor).toBe(0);
    expect(w.spentMinor).toBe(0);
  });
});

describe('D-226 quick stats', () => {
  const e = (id: number, amountMinor: number, categoryId = 1): Expense => ({ id, amountMinor, categoryId, date: d(2026, 12, 1), note: '' }) as Expense;
  it('counts purchases, not refunds; average is net ÷ days; biggest is the largest purchase', () => {
    const st = spendStats([e(1, 1000), e(2, 4000, 2), e(3, -1000)], 4);
    expect(st?.count).toBe(2);
    expect(st?.perDayMinor).toBe(1000);
    expect(st?.biggest?.id).toBe(2);
  });
  it('is null with nothing bought', () => {
    expect(spendStats([], 5)).toBeNull();
  });
});

describe('D-226 budget sanity', () => {
  it('asks when a limit exceeds the whole income', () => {
    expect(budgetSanity(600_000, 500_000, 3)).toBe('overIncome');
    expect(budgetSanity(100_000, 500_000, 3)).toBe('ok');
  });
  it('asks about extra zeros only without an income to compare', () => {
    expect(budgetSanity(909_090_000, 0, 3)).toBe('huge'); // 909,090.000 OMR
    expect(budgetSanity(50_000, 0, 3)).toBe('ok');
    expect(budgetSanity(0, 0, 3)).toBe('ok');
  });
});
