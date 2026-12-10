import { addMonths, dayKey } from '../src/core/dates';
import { clampCycleStart, cycleDaysLeft, cycleEndDay, cycleLength, cycleOf, cycleStartDay, paceDay } from '../src/core/cycle';

const d = (year: number, month: number, day: number) => ({ year, month, day });
const k = dayKey;

test('start day 1 is exactly the calendar month', () => {
  expect(cycleOf(d(2026, 12, 31), 1)).toEqual({ year: 2026, month: 12 });
  expect(k(cycleStartDay({ year: 2026, month: 12 }, 1))).toBe('2026-12-01');
  expect(k(cycleEndDay({ year: 2026, month: 12 }, 1))).toBe('2026-12-31');
  expect(k(cycleEndDay({ year: 2028, month: 2 }, 1))).toBe('2028-02-29');
  expect(paceDay(d(2026, 12, 9), 1)).toEqual(d(2026, 12, 9));
  expect(cycleDaysLeft(d(2026, 12, 9), 1)).toBe(23);
});

test('payday on the 25th: December is 25 Dec → 24 Jan, named by its start month', () => {
  const dec = { year: 2026, month: 12 };
  expect(cycleOf(d(2026, 12, 24), 25)).toEqual({ year: 2026, month: 11 }); // still November's cycle
  expect(cycleOf(d(2026, 12, 25), 25)).toEqual(dec);
  expect(cycleOf(d(2027, 1, 24), 25)).toEqual(dec);
  expect(cycleOf(d(2027, 1, 25), 25)).toEqual({ year: 2027, month: 1 });
  expect(k(cycleStartDay(dec, 25))).toBe('2026-12-25');
  expect(k(cycleEndDay(dec, 25))).toBe('2027-01-24');
});

test('cycles tile the calendar: every day is in exactly one, the next starts the day after the end', () => {
  for (const s of [1, 2, 15, 25, 28]) {
    let m = { year: 2027, month: 11 };
    for (let i = 0; i < 16; i++) {
      const end = cycleEndDay(m, s);
      const nextStart = cycleStartDay(addMonths(m, 1), s);
      expect(k(nextStart) > k(end)).toBe(true);
      // consecutive: next start is end + 1 day
      const e = new Date(end.year, end.month - 1, end.day + 1);
      expect(k({ year: e.getFullYear(), month: e.getMonth() + 1, day: e.getDate() })).toBe(k(nextStart));
      expect(cycleOf(end, s)).toEqual(m);
      expect(cycleOf(cycleStartDay(m, s), s)).toEqual(m);
      m = addMonths(m, 1);
    }
  }
});

test('cycle length and days left, across a leap February and a year end', () => {
  expect(cycleLength({ year: 2026, month: 12 }, 25)).toBe(31); // 25 Dec → 24 Jan
  expect(cycleLength({ year: 2027, month: 2 }, 25)).toBe(28); // 25 Feb → 24 Mar (2027 is not a leap year)
  expect(cycleLength({ year: 2028, month: 2 }, 25)).toBe(29); // 25 Feb → 24 Mar 2028: the leap day 29 Feb is inside
  expect(cycleDaysLeft(d(2026, 12, 25), 25)).toBe(31); // the first day: the whole cycle is left
  expect(cycleDaysLeft(d(2027, 1, 24), 25)).toBe(1); // the last day
  expect(cycleDaysLeft(d(2026, 12, 31), 25)).toBe(25);
});

test('the start day is kept inside 1..28', () => {
  expect(clampCycleStart(0)).toBe(1);
  expect(clampCycleStart(31)).toBe(28);
  expect(clampCycleStart(NaN)).toBe(1);
  expect(clampCycleStart(25.4)).toBe(25);
});
