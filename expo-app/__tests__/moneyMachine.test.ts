import type { CategoryKey, Expense } from '../src/domain/models';
import { HABIT_MIN_COUNT, moneyMachine } from '../src/domain/moneyMachine';

// Synthetic data only.
const KEYS: CategoryKey[] = ['housing', 'food', 'transport', 'utilities', 'telecom', 'health', 'education', 'family', 'shopping', 'entertainment', 'debt', 'other'];
const id = (k: CategoryKey) => KEYS.indexOf(k) + 1;
const bills = new Set<number>(['housing', 'utilities', 'telecom', 'education', 'debt'].map((k) => id(k as CategoryKey)));
let next = 1;
const ex = (k: CategoryKey, amountMinor: number, m: number, d: number, note = ''): Expense => ({ id: next++, amountMinor, categoryId: id(k), date: { year: 2026, month: m, day: d }, note });
const today = { year: 2026, month: 12, day: 20 };

test('a monthly subscription is priced over a year; rent is an obligation, not a leak', () => {
  const history = [
    ex('entertainment', 9000, 10, 8, 'نتفليكس'),
    ex('entertainment', 9000, 11, 8, 'نتفليكس'),
    ex('entertainment', 9000, 12, 8, 'نتفليكس'),
    ex('housing', 350000, 10, 1, 'إيجار'),
    ex('housing', 350000, 11, 1, 'إيجار'),
  ];
  const r = moneyMachine({ history, today, billCategoryIds: bills });
  expect(r.leaks).toEqual([{ kind: 'subscription', label: 'نتفليكس', categoryId: id('entertainment'), monthlyMinor: 9000, annualMinor: 108000, count: 2 }]);
  expect(r.annualMinor).toBe(108000);
});

test('a habit: the same note bought often in the last 30 days, at the user’s own rate', () => {
  const coffee = [1, 4, 9, 15, 20].map((d) => ex('food', 1500, 12, d, d === 20 ? 'قهوة ' : 'القهوة'));
  const old = ex('food', 1500, 11, 15, 'قهوة'); // outside the 30-day window (window starts 21 Nov)
  const r = moneyMachine({ history: [...coffee, old], today, billCategoryIds: bills });
  expect(r.leaks).toHaveLength(1);
  expect(r.leaks[0]).toMatchObject({ kind: 'habit', label: 'قهوة', monthlyMinor: 7500, annualMinor: 90000, count: 5 });
  expect(r.basedOn).toBe(5);
});

test('fewer than the minimum purchases is not a habit; notes without text are ignored', () => {
  const few = Array.from({ length: HABIT_MIN_COUNT - 1 }, (_, i) => ex('food', 2000, 12, i + 1, 'شاورما'));
  const blank = Array.from({ length: 6 }, (_, i) => ex('food', 2000, 12, i + 1, ''));
  expect(moneyMachine({ history: [...few, ...blank], today, billCategoryIds: bills }).leaks).toEqual([]);
});

test('frequent payments in bill categories (telecom top-ups) are never counted', () => {
  const topUps = [2, 6, 10, 14, 18].map((d) => ex('telecom', 1000, 12, d, 'شحن رصيد'));
  expect(moneyMachine({ history: topUps, today, billCategoryIds: bills }).annualMinor).toBe(0);
});

test('a subscription is not counted again as a habit; largest first; future dates ignored', () => {
  const history = [
    ex('entertainment', 3000, 10, 5, 'جيم'),
    ex('entertainment', 3000, 11, 5, 'جيم'),
    ex('entertainment', 3000, 12, 5, 'جيم'),
    ...[3, 7, 11, 16].map((d) => ex('transport', 2500, 12, d, 'تاكسي')),
    ex('transport', 2500, 12, 25, 'تاكسي'), // after today
  ];
  const r = moneyMachine({ history, today, billCategoryIds: bills });
  expect(r.leaks.map((l) => [l.kind, l.label, l.annualMinor])).toEqual([
    ['habit', 'تاكسي', 120000],
    ['subscription', 'جيم', 36000],
  ]);
  expect(r.annualMinor).toBe(156000);
});
