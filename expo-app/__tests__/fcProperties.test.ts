/**
 * D-227: property tests with fast-check, alongside the seeded ones in moneyProperties.test.ts (D-103). fast-check
 * adds shrinking: a failure is reduced to the smallest input that breaks the rule, and covers the D-226 rules too.
 */
import fc from 'fast-check';

import { currencyFromCode, minorPerMajor } from '../src/core/currency';
import { MAX_MAJOR_AMOUNT, minorToEditable, parseAmount } from '../src/core/amountParser';
import { addDays, dayKey, dayToDate } from '../src/core/dates';
import { safeToSpendPerDay } from '../src/domain/analytics';
import { budgetSanity, spendStats } from '../src/domain/monthReport';
import { weekEndDay, weekPlan, weekStartOf } from '../src/domain/weekPlan';
import type { Expense } from '../src/domain/models';
import { formatMoney } from '../src/ui/format';

const RUNS = { numRuns: 2000 };
const CURRENCIES = ['OMR', 'SAR', 'KWD', 'AED', 'EGP', 'DJF'].map(currencyFromCode);
const currency = fc.constantFrom(...CURRENCIES);
const amountIn = (c: (typeof CURRENCIES)[number]) => fc.integer({ min: 1, max: MAX_MAJOR_AMOUNT * minorPerMajor(c) });
const day = fc.date({ min: new Date(2020, 0, 1), max: new Date(2035, 11, 31), noInvalidDate: true }).map((d) => ({ year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() }));
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

describe('amounts survive every round trip', () => {
  it('typed text → minor units → editable text → the same minor units', () => {
    fc.assert(
      fc.property(currency.chain((c) => fc.tuple(fc.constant(c), amountIn(c))), ([c, minor]) => {
        const r = parseAmount(minorToEditable(minor, c), c);
        expect(r).toEqual({ ok: true, minor });
      }),
      RUNS,
    );
  });

  it('Arabic-Indic digits parse to the same amount as Western digits', () => {
    fc.assert(
      fc.property(currency.chain((c) => fc.tuple(fc.constant(c), amountIn(c))), ([c, minor]) => {
        const western = minorToEditable(minor, c);
        const arabic = western.replace(/\d/g, (d) => AR_DIGITS[Number(d)]).replace('.', '٫');
        expect(parseAmount(arabic, c)).toEqual(parseAmount(western, c));
      }),
      RUNS,
    );
  });

  it('what is shown is exactly what is stored, with the sign in the right place, in both languages', () => {
    fc.assert(
      fc.property(currency, fc.integer({ min: -1e12, max: 1e12 }), (c, minor) => {
        for (const l of ['ar', 'en'] as const) {
          const shown = formatMoney(minor, c, l, true);
          const digits = shown.replace(/[^\d]/g, '');
          expect(Number(digits)).toBe(Math.abs(minor));
          expect(shown.includes('-')).toBe(minor < 0);
          expect(shown.includes('+')).toBe(minor > 0);
        }
      }),
      RUNS,
    );
  });
});

describe('the safe daily amount never promises money that is not there', () => {
  it('per day × days ≤ what is left, and it is never negative', () => {
    fc.assert(
      fc.property(fc.nat(1e10), fc.nat(1e10), fc.nat(1e9), fc.nat(1e9), fc.integer({ min: 1, max: 31 }), (income, spent, saving, reserved, days) => {
        const perDay = safeToSpendPerDay({ incomeMinor: income, spentMinor: spent, plannedSavingMinor: saving, daysLeft: days, reservedMinor: reserved });
        expect(perDay).toBeGreaterThanOrEqual(0);
        expect(Number.isInteger(perDay)).toBe(true);
        expect(perDay * days).toBeLessThanOrEqual(Math.max(0, income - spent - saving - reserved));
      }),
      RUNS,
    );
  });
});

describe('the week plan holds for every day, weekend and history', () => {
  const weekend = fc.constantFrom([5, 6], [6, 0], [5], [0], [4, 5]);
  const history = fc.array(fc.record({ offset: fc.integer({ min: -20, max: 5 }), amountMinor: fc.integer({ min: -5000, max: 50000 }) }), { maxLength: 60 });
  it('left = limit − spent; days fit the week and the cycle; the week starts the day after the weekend ends', () => {
    fc.assert(
      fc.property(day, weekend, fc.integer({ min: 0, max: 100000 }), fc.integer({ min: 1, max: 31 }), history, (today, wk, perDay, cycleLeft, hist) => {
        const expenses = hist.map((h) => ({ date: addDays(today, h.offset), amountMinor: h.amountMinor }));
        const w = weekPlan({ today, perDayMinor: perDay, cycleDaysLeft: cycleLeft, weekend: wk, expenses });
        // D-228: left = limit − spent, never below zero; the limit does not move with today's spending.
        expect(w.leftMinor).toBe(Math.max(0, w.limitMinor - w.spentMinor));
        expect(w.days).toBeGreaterThanOrEqual(1);
        expect(w.days).toBeLessThanOrEqual(Math.min(7, cycleLeft));
        expect(w.spentMinor).toBeGreaterThanOrEqual(0);
        const start = weekStartOf(today, wk);
        expect(dayKey(start) <= dayKey(today)).toBe(true);
        expect(dayToDate(start).getDay()).toBe((weekEndDay(wk) + 1) % 7);
        // Nothing dated after today, or before the week began, is counted.
        const counted = expenses.filter((e) => dayKey(e.date) >= dayKey(start) && dayKey(e.date) <= dayKey(today)).reduce((a, e) => a + e.amountMinor, 0);
        expect(w.spentMinor).toBe(Math.max(0, counted));
        const before = expenses.filter((e) => dayKey(e.date) >= dayKey(start) && dayKey(e.date) < dayKey(today)).reduce((a, e) => a + e.amountMinor, 0);
        expect(w.limitMinor).toBe(perDay * w.days + Math.max(0, before));
        // With nothing spent today, what is left is exactly the day's limit times the days.
        if (counted === before && before >= 0) expect(w.leftMinor).toBe(perDay * w.days);
      }),
      RUNS,
    );
  });
});

describe('quick stats and the budget check', () => {
  const expense = fc.record({ id: fc.nat(), amountMinor: fc.integer({ min: -10000, max: 100000 }).filter((x) => x !== 0), categoryId: fc.integer({ min: 1, max: 8 }) });
  it('the biggest expense is at least every purchase; refunds are never counted as purchases', () => {
    fc.assert(
      fc.property(fc.array(expense, { maxLength: 80 }), fc.integer({ min: 1, max: 31 }), (rows, days) => {
        const list = rows.map((r) => ({ ...r, date: { year: 2026, month: 12, day: 1 }, note: '' })) as Expense[];
        const st = spendStats(list, days);
        const buys = list.filter((e) => e.amountMinor > 0);
        if (buys.length === 0) return expect(st).toBeNull();
        expect(st!.count).toBe(buys.length);
        for (const b of buys) expect(st!.biggest!.amountMinor).toBeGreaterThanOrEqual(b.amountMinor);
        expect(st!.perDayMinor).toBeGreaterThanOrEqual(0);
      }),
      RUNS,
    );
  });

  it('if a limit passes the check, every smaller limit passes too', () => {
    fc.assert(
      fc.property(fc.nat(1e10), fc.nat(1e10), fc.nat(1e10), fc.constantFrom(0, 2, 3), (a, b, income, exp) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        if (budgetSanity(hi, income, exp) === 'ok') expect(budgetSanity(lo, income, exp)).toBe('ok');
      }),
      RUNS,
    );
  });
});
