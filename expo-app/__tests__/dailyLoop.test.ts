import { dayInsight, nextStep, STEPS, weekStamps } from '../src/domain/dailyLoop';
import { dayKey, type Day } from '../src/core/dates';
import type { Expense } from '../src/domain/models';

const today: Day = { year: 2026, month: 12, day: 11 };
const ex = (day: number, amountMinor: number, month = 12): Expense => ({ id: day, amountMinor, categoryId: 1, date: { year: 2026, month, day }, note: '' });

describe('daily loop (D-192)', () => {
  test('seven stamps, oldest first, filled by records and by «nothing spent» days', () => {
    const st = weekStamps([ex(11, 1000), ex(9, 500)], [dayKey({ year: 2026, month: 12, day: 10 })], today);
    expect(st).toHaveLength(7);
    expect(st[6]).toMatchObject({ isToday: true, counted: true });
    expect(st[5].counted).toBe(true); // rest day
    expect(st[4].counted).toBe(true); // expense on the 9th
    expect(st[0].counted).toBe(false);
  });
  test('the next step on the ladder', () => {
    expect(nextStep(0)).toEqual({ target: 3, left: 3 });
    expect(nextStep(3)).toEqual({ target: 7, left: 4 });
    expect(nextStep(STEPS[STEPS.length - 1])).toBeNull();
  });
  test('the insight is only ever a true statement about the person’s own records', () => {
    // Not counted yet → nothing to say.
    expect(dayInsight([ex(10, 1000)], [], today)).toBeNull();
    // Spent less than the average of the six days before (6 × 2.000 → avg 2.000; today 0.500).
    const hist = [5, 6, 7, 8, 9, 10].map((d) => ex(d, 2000)).concat(ex(11, 500));
    expect(dayInsight(hist, [], today)).toEqual({ kind: 'underAverage', savedMinor: 1500 });
    // Spent more than usual → no «you saved» claim; falls back to how many days counted.
    const more = [5, 6, 7, 8, 9, 10].map((d) => ex(d, 100)).concat(ex(11, 9000));
    expect(dayInsight(more, [], today)).toEqual({ kind: 'daysOfWeek', n: 7 });
    // A rest day beats a positive average.
    expect(dayInsight(hist.slice(0, 6), [dayKey(today)], today)).toEqual({ kind: 'underAverage', savedMinor: 2000 });
    // Too little history → say nothing rather than invent.
    expect(dayInsight([ex(11, 500)], [], today)).toBeNull();
  });
});
