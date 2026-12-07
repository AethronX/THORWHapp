/**
 * The weekly review (D-075). Synthetic numbers only.
 */
import { EMPTY_LOG, completeReview, firstWeekendDay, parseReviewLog, reviewDue, reviewOpens, serializeReviewLog, weekSummary } from '../src/domain/weeklyReview';
import type { Expense } from '../src/domain/models';

const FRI_SAT = [5, 6];
const SAT_SUN = [6, 0];
const d = (month: number, day: number) => ({ year: 2026, month, day });
let n = 1;
const ex = (cat: number, omr: number, month: number, day: number): Expense => ({ id: n++, amountMinor: omr * 1000, categoryId: cat, date: d(month, day), note: '' });

test('the review opens on the first day of the weekend, wherever the user lives', () => {
  expect(firstWeekendDay(FRI_SAT)).toBe(5);
  expect(firstWeekendDay(SAT_SUN)).toBe(6);
  expect(firstWeekendDay([0, 6])).toBe(6);
  // 9 October 2026 is a Friday.
  expect(reviewOpens(d(10, 9), FRI_SAT)).toEqual(d(10, 9));
  expect(reviewOpens(d(10, 15), FRI_SAT)).toEqual(d(10, 9));
  expect(reviewOpens(d(10, 16), FRI_SAT)).toEqual(d(10, 16));
  expect(reviewOpens(d(10, 9), SAT_SUN)).toEqual(d(10, 3));
  // Across a month boundary.
  expect(reviewOpens(d(11, 1), FRI_SAT)).toEqual(d(10, 30));
});

test('due until done or put off for the week; back the next weekend', () => {
  expect(reviewDue(d(10, 9), EMPTY_LOG, FRI_SAT)).toBe(true);
  const done = completeReview(EMPTY_LOG, d(10, 9), FRI_SAT, 40);
  expect(reviewDue(d(10, 10), done, FRI_SAT)).toBe(false);
  expect(reviewDue(d(10, 15), done, FRI_SAT)).toBe(false);
  expect(reviewDue(d(10, 16), done, FRI_SAT)).toBe(true);
  const skipped = { ...EMPTY_LOG, skipped: d(10, 10) };
  expect(reviewDue(d(10, 12), skipped, FRI_SAT)).toBe(false);
  expect(reviewDue(d(10, 16), skipped, FRI_SAT)).toBe(true);
});

test('the only streak in the app counts weekly reviews: continued, kept, or started again', () => {
  const w1 = completeReview(EMPTY_LOG, d(10, 9), FRI_SAT, 40);
  expect(w1).toEqual({ last: d(10, 9), streak: 1, days: 40, skipped: null });
  // Next week (done on the Sunday): the streak continues.
  const w2 = completeReview(w1, d(10, 18), FRI_SAT, 43);
  expect(w2).toMatchObject({ streak: 2, days: 43 });
  // Done twice in the same week: still one week.
  expect(completeReview(w2, d(10, 19), FRI_SAT, 44)).toMatchObject({ streak: 2, days: 44 });
  // A week missed: it starts again, no penalty beyond that.
  expect(completeReview(w2, d(10, 30), FRI_SAT, 50)).toMatchObject({ streak: 1 });
});

test('the log survives a round trip and garbage reads as empty', () => {
  const log = { last: d(10, 9), streak: 3, days: 91, skipped: null };
  expect(parseReviewLog(serializeReviewLog(log))).toEqual(log);
  expect(parseReviewLog(null)).toEqual(EMPTY_LOG);
  expect(parseReviewLog('{oops')).toEqual(EMPTY_LOG);
  expect(parseReviewLog(JSON.stringify({ last: 'not a day', streak: -2, days: 'x' }))).toEqual(EMPTY_LOG);
});

test('the week against the usual week: a verdict only outside ±10 %, never on too little data', () => {
  const today = d(10, 9);
  // Four earlier weeks of 30 each (blocks end on 2 Oct, 25 Sep, 18 Sep, 11 Sep).
  const past = [ex(1, 30, 9, 27), ex(1, 30, 9, 20), ex(1, 30, 9, 13), ex(1, 30, 9, 6)];
  expect(weekSummary([...past, ex(1, 10, 10, 5), ex(2, 8, 10, 9)], today)).toEqual({
    spentMinor: 18000,
    count: 2,
    usualMinor: 30000,
    verdict: 'under',
    top: { categoryId: 1, amountMinor: 10000 },
  });
  expect(weekSummary([...past, ex(1, 28, 10, 3)], today).verdict).toBe('usual');
  expect(weekSummary([...past, ex(1, 34, 10, 3)], today).verdict).toBe('over');
  // The 7 days end today: 2 October belongs to last week.
  expect(weekSummary([...past, ex(1, 99, 10, 2)], today).spentMinor).toBe(0);
  // One earlier week is not a "usual week".
  expect(weekSummary([ex(1, 30, 9, 27), ex(1, 10, 10, 5)], today)).toMatchObject({ usualMinor: null, verdict: null });
  expect(weekSummary([], today)).toEqual({ spentMinor: 0, count: 0, usualMinor: null, verdict: null, top: null });
});

describe('review v2 extras (D-081)', () => {
  const { weekExtras, weekSummary } = jest.requireActual('../src/domain/weeklyReview') as typeof import('../src/domain/weeklyReview');
  const day = (d: number) => ({ year: 2026, month: 10, day: d });
  const ex = (d: number, amountMinor: number, categoryId = 1) => ({ id: d * 100 + categoryId, amountMinor, categoryId, date: day(d), note: '' });
  const today = day(20);
  const goal = (savedMinor: number, targetMinor: number, last: number | null, paused = false) => ({ id: 1, name: 'g', targetMinor, savedMinor, targetDate: day(28), paused, lastContributionDay: last ? day(last) : null });
  const run = (history: ReturnType<typeof ex>[], budgets = new Map<number, number>(), goals: ReturnType<typeof goal>[] = []) =>
    weekExtras({ history, monthExpenses: history, budgets, goals, today, week: weekSummary(history, today) });

  it('compares with last week only when last week had spending', () => {
    expect(run([ex(18, 5000)]).change).toBeNull();
    const down = run([ex(10, 10000), ex(18, 8800)]);
    expect(down.lastWeekMinor).toBe(10000);
    expect(down.direction).toBe('down');
    expect(down.change).toBeCloseTo(-0.12);
    expect(run([ex(10, 10000), ex(18, 10300)]).direction).toBe('same');
    expect(run([ex(10, 10000), ex(18, 13000)]).direction).toBe('up');
  });

  it('counts budgets within their limit this month', () => {
    const r = run([ex(18, 9000, 1), ex(18, 3000, 2)], new Map([[1, 8000], [2, 5000]]));
    expect(r.budgets).toEqual({ within: 1, total: 2 });
    expect(r.tip).toEqual({ kind: 'overBudget', categoryId: 1 });
  });

  it('suggests watching a budget near its limit, or setting one when there are none', () => {
    expect(run([ex(18, 4200, 2)], new Map([[2, 5000]])).tip).toEqual({ kind: 'nearBudget', categoryId: 2 });
    expect(run([ex(18, 1000, 2)], new Map([[2, 5000]])).tip).toBeNull();
    expect(run([ex(18, 1000, 3)]).tip).toEqual({ kind: 'setLimit', categoryId: 3 });
    expect(run([]).tip).toBeNull();
  });

  it('sums active goals and notices a contribution this week', () => {
    const r = run([], new Map(), [goal(300, 1000, 17), goal(100, 1000, 2), goal(900, 1000, 19, true)]);
    expect(r.savings).toEqual({ savedMinor: 400, targetMinor: 2000, fraction: 0.2, addedThisWeek: true });
    expect(run([], new Map(), [goal(100, 1000, 2)]).savings?.addedThisWeek).toBe(false);
    expect(run([]).savings).toBeNull();
  });
});
