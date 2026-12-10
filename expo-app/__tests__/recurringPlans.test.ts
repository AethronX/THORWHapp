import { appliedAfter, dueOccurrences, firstApplied, parseRecurringPlans, RecurringPlan } from '../src/domain/recurringPlans';

const plan = (over: Partial<RecurringPlan> = {}): RecurringPlan => ({ id: 'a', amountMinor: 150_000, categoryId: 1, day: 5, note: 'rent', appliedThrough: '2026-11', ...over });
const d = (year: number, month: number, day: number) => ({ year, month, day });

test('a plan created before its day starts this month; after its day, next month', () => {
  expect(firstApplied(d(2026, 12, 3), 5)).toBe('2026-11'); // Dec 5 is still ahead → Dec is due
  expect(firstApplied(d(2026, 12, 5), 5)).toBe('2026-12'); // today is the day → not back-dated, starts Jan
  expect(firstApplied(d(2026, 12, 20), 5)).toBe('2026-12');
  expect(firstApplied(d(2027, 1, 2), 31)).toBe('2026-12'); // day 31 clamps to Jan 31, still ahead
});

test('nothing is due before the day; one payment on or after it', () => {
  expect(dueOccurrences(plan(), d(2026, 12, 4))).toEqual([]);
  expect(dueOccurrences(plan(), d(2026, 12, 5))).toEqual([d(2026, 12, 5)]);
  expect(dueOccurrences(plan(), d(2026, 12, 28))).toEqual([d(2026, 12, 5)]);
});

test('running again after it was applied never duplicates', () => {
  const p = plan();
  const applied = appliedAfter(p, d(2026, 12, 10));
  expect(applied).toBe('2026-12');
  expect(dueOccurrences({ ...p, appliedThrough: applied }, d(2026, 12, 30))).toEqual([]);
});

test('a day past the month end lands on the last day (Feb 28, leap-year Feb 29)', () => {
  expect(dueOccurrences(plan({ day: 31, appliedThrough: '2027-01' }), d(2027, 2, 28))).toEqual([d(2027, 2, 28)]);
  expect(dueOccurrences(plan({ day: 30, appliedThrough: '2028-01' }), d(2028, 2, 29))).toEqual([d(2028, 2, 29)]);
});

test('missed months are recorded on their own dates, newest three, across a year end', () => {
  const o = dueOccurrences(plan({ appliedThrough: '2026-09' }), d(2027, 1, 10));
  expect(o).toEqual([d(2026, 11, 5), d(2026, 12, 5), d(2027, 1, 5)]);
  // older ones are settled, not invented later
  expect(appliedAfter(plan({ appliedThrough: '2026-09' }), d(2027, 1, 10))).toBe('2027-01');
});

test('bad stored data is ignored, never thrown', () => {
  expect(parseRecurringPlans('not json')).toEqual([]);
  expect(parseRecurringPlans(JSON.stringify([{ id: 'x', amountMinor: -5, categoryId: 1, day: 5, appliedThrough: '2026-11' }, plan()]))).toHaveLength(1);
  expect(parseRecurringPlans(undefined)).toEqual([]);
});
