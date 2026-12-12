/** D-214: the trend pages' data and curve geometry. */
import { activeMonths, dailySeries, daysSoFar, monthSeries } from '../src/domain/series';
import { areaPath, nearestIndex, placePoints, smoothPath, zeroLine } from '../src/ui/chartPath';

const m = (month: number, incomeMinor: number, expensesMinor: number) => ({ month: { year: 2026, month }, incomeMinor, expensesMinor });
const day = (d: number) => ({ year: 2026, month: 12, day: d });

describe('month series', () => {
  const trend = [m(7, 0, 0), m(8, 0, 0), m(9, 500, 300), m(10, 500, 450), m(11, 0, 200), m(12, 800, 100)];
  test('starts at the first month with any record (no fake zeros before)', () => {
    expect(activeMonths(trend).map((x) => x.month.month)).toEqual([9, 10, 11, 12]);
    expect(monthSeries(trend, 'spent').map((x) => x.value)).toEqual([300, 450, 200, 100]);
    expect(monthSeries(trend, 'income').map((x) => x.value)).toEqual([500, 500, 0, 800]);
    expect(monthSeries(trend, 'saved').map((x) => x.value)).toEqual([200, 50, -200, 700]);
  });
  test('nothing recorded → nothing drawn', () => expect(monthSeries([m(11, 0, 0), m(12, 0, 0)], 'spent')).toEqual([]));
});

describe('daily series', () => {
  const ex = [
    { id: 1, amountMinor: 100, categoryId: 1, date: day(1), note: '' },
    { id: 2, amountMinor: 50, categoryId: 1, date: day(3), note: '' },
    { id: 3, amountMinor: 25, categoryId: 1, date: day(3), note: '' },
  ];
  test('running totals, one per day, quiet days carry the total', () => {
    expect(dailySeries(ex, day(1), 4, 'spent', 0).map((x) => x.value)).toEqual([100, 100, 175, 175]);
    expect(dailySeries(ex, day(1), 4, 'spent', 0).map((x) => x.spentMinor)).toEqual([100, 0, 75, 0]);
  });
  test('saved = income less what has gone out so far', () => expect(dailySeries(ex, day(1), 3, 'saved', 1000).map((x) => x.value)).toEqual([900, 900, 825]));
  test('days so far counts today and stops at the cycle length', () => {
    expect(daysSoFar(day(1), day(12), 31)).toBe(12);
    expect(daysSoFar({ year: 2026, month: 11, day: 26 }, day(12), 30)).toBe(17);
    expect(daysSoFar(day(1), { year: 2027, month: 2, day: 1 }, 31)).toBe(31);
    expect(daysSoFar(day(5), day(1), 31)).toBe(0);
  });
});

describe('curve geometry', () => {
  test('points spread across the width; larger values sit higher', () => {
    const pts = placePoints([0, 50, 100], 200, 100);
    expect(pts.map((p) => p[0])).toEqual([0, 100, 200]);
    expect(pts[0][1]).toBe(100);
    expect(pts[2][1]).toBe(0);
  });
  test('a flat series sits on the middle line; zero-based keeps 0 in range', () => {
    expect(placePoints([5, 5], 10, 40).map((p) => p[1])).toEqual([20, 20]);
    const z = placePoints([50, 100], 10, 100, { zero: true });
    expect(z[0][1]).toBe(50);
    expect(zeroLine([50, 100], 100)).toBe(100);
    expect(zeroLine([-100, 100], 100)).toBe(50);
  });
  test('the smooth curve never overshoots the data (monotone)', () => {
    const pts = placePoints([0, 100, 100, 0, 30], 400, 100);
    const d = smoothPath(pts);
    const ys = [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map((x) => Number(x[0])).filter((_, i) => i % 2 === 1);
    for (const y of ys) {
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(100);
    }
    expect(d.startsWith('M0 100')).toBe(true);
    expect((d.match(/C/g) ?? []).length).toBe(4);
  });
  test('the area closes down to its floor; one point has no area', () => {
    expect(areaPath(placePoints([1, 2], 10, 10), 10).endsWith('L10 10 L0 10 Z')).toBe(true);
    expect(areaPath(placePoints([1], 10, 10), 10)).toBe('');
    expect(smoothPath([])).toBe('');
  });
  test('a touch picks the nearest point', () => {
    expect(nearestIndex(0, 300, 7)).toBe(0);
    expect(nearestIndex(300, 300, 7)).toBe(6);
    expect(nearestIndex(140, 300, 7)).toBe(3);
    expect(nearestIndex(999, 300, 7)).toBe(6);
    expect(nearestIndex(10, 300, 1)).toBe(0);
  });
});

describe('trading view helpers (D-215)', () => {
  test('weekly totals end on the given day, oldest first, from the first record', () => {
    const { weeklySeries } = require('../src/domain/series');
    const ex = [
      { id: 1, amountMinor: 10, categoryId: 1, date: day(1), note: '' },
      { id: 2, amountMinor: 20, categoryId: 1, date: day(8), note: '' },
      { id: 3, amountMinor: 5, categoryId: 1, date: day(14), note: '' },
    ];
    const w = weeklySeries(ex, day(14), 13);
    expect(w.map((x: { value: number }) => x.value)).toEqual([10, 25]);
    expect(w[1].start).toEqual(day(8));
    expect(w[1].end).toEqual(day(14));
    expect(weeklySeries([], day(14), 13)).toEqual([]);
  });
  test('the padded range holds the data and any reference line, with air around', () => {
    const { paddedDomain } = require('../src/ui/chartPath');
    const [lo, hi] = paddedDomain([100, 200], [50]);
    expect(lo).toBeLessThan(50);
    expect(hi).toBeGreaterThan(200);
    const [a, b] = paddedDomain([7, 7]);
    expect(a).toBeLessThan(7);
    expect(b).toBeGreaterThan(7);
  });
});
