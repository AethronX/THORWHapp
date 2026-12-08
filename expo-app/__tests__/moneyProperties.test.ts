/**
 * Property tests (D-103): instead of a handful of hand-picked examples, each
 * rule below is checked against thousands of generated inputs. A seeded PRNG
 * keeps every run identical, so a failure is reproducible. Synthetic numbers
 * only — never real financial data.
 */
import { MAX_MAJOR_AMOUNT, minorToEditable, parseAmount } from '../src/core/amountParser';
import { CURRENCIES, minorPerMajor } from '../src/core/currency';
import { addDays, compareDays, daysInMonth, type Day } from '../src/core/dates';
import { categoryBreakdown, daysLeftInMonth, daysUntilPayday, safeToSpendPerDay } from '../src/domain/analytics';
import { currencySymbol, formatMoney } from '../src/ui/format';

// mulberry32: small, fast, deterministic.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = rng(20261208);
const int = (lo: number, hi: number) => lo + Math.floor(R() * (hi - lo + 1));
const pick = <T>(xs: readonly T[]) => xs[int(0, xs.length - 1)];
const N = 3000;

const randomDay = (): Day => {
  const year = int(2000, 2100);
  const month = int(1, 12);
  return { year, month, day: int(1, daysInMonth(year, month)) };
};

describe('amounts: parsing and formatting never lose a single fils', () => {
  test('minor → editable text → minor is exact, for every currency and size', () => {
    for (let i = 0; i < N; i++) {
      const c = pick(CURRENCIES);
      const max = MAX_MAJOR_AMOUNT * minorPerMajor(c) + (minorPerMajor(c) - 1);
      const minor = int(1, Math.min(max, Number.MAX_SAFE_INTEGER));
      const back = parseAmount(minorToEditable(minor, c), c);
      expect([c.code, minor, back]).toEqual([c.code, minor, { ok: true, minor }]);
    }
  });

  test('formatted money shows exactly the stored value (grouping and sign aside)', () => {
    for (let i = 0; i < N; i++) {
      const c = pick(CURRENCIES);
      const minor = int(-1e12, 1e12);
      const l = pick(['ar', 'en'] as const);
      const text = formatMoney(minor, c, l).replace(currencySymbol(c, l, false), '');
      const digits = text.replace(/[^\d.]/g, '');
      const per = minorPerMajor(c);
      const abs = Math.abs(minor);
      const expected = c.exponent === 0 ? String(abs) : `${Math.floor(abs / per)}.${String(abs % per).padStart(c.exponent, '0')}`;
      expect([c.code, minor, digits]).toEqual([c.code, minor, expected]);
      expect(text.includes('-')).toBe(minor < 0);
    }
  });

  test('more decimals than the currency has are refused, never rounded silently', () => {
    for (let i = 0; i < N; i++) {
      const c = pick(CURRENCIES);
      const frac = String(int(1, 9)).padStart(c.exponent + 1, '0');
      expect(parseAmount(`${int(0, 99999)}.${frac}`, c)).toEqual({ ok: false, error: 'tooManyDecimals' });
    }
  });
});

describe('category breakdown: the slices always add up', () => {
  test('amounts sum to the total and shares to 1, whatever the mix', () => {
    for (let i = 0; i < N / 3; i++) {
      const n = int(0, 15);
      const spends = Array.from({ length: n }, (_, k) => ({ category: { id: k + 1 }, spentMinor: int(0, 5) === 0 ? 0 : int(1, 5e9), limitMinor: null }));
      const total = spends.reduce((a, s) => a + s.spentMinor, 0);
      const slices = categoryBreakdown(spends as never, int(1, 6));
      if (total === 0) {
        expect(slices).toEqual([]);
        continue;
      }
      expect(slices.reduce((a, s) => a + s.amountMinor, 0)).toBe(total);
      expect(Math.abs(slices.reduce((a, s) => a + s.share, 0) - 1)).toBeLessThan(1e-9);
      for (const s of slices) expect(s.amountMinor).toBeGreaterThan(0);
    }
  });
});

describe('safe to spend: never promises money that is not there', () => {
  test('never negative, and the days ahead never add up to more than what is left', () => {
    for (let i = 0; i < N; i++) {
      const args = { incomeMinor: int(0, 5e9), spentMinor: int(0, 5e9), plannedSavingMinor: int(0, 1e9), reservedMinor: int(0, 1e9), daysLeft: int(0, 31) };
      const perDay = safeToSpendPerDay(args);
      const left = args.incomeMinor - args.spentMinor - args.plannedSavingMinor - args.reservedMinor;
      expect(perDay).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(perDay)).toBe(true);
      expect(perDay * Math.max(1, args.daysLeft)).toBeLessThanOrEqual(Math.max(0, left));
    }
  });
});

describe('calendar: payday and month arithmetic', () => {
  test('payday is always ahead (0 = today) and lands on the payday or a short month’s last day', () => {
    for (let i = 0; i < N; i++) {
      const today = randomDay();
      const payday = int(1, 31);
      const d = daysUntilPayday(today, payday);
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(31);
      const pay = addDays(today, d);
      expect(pay.day).toBe(Math.min(payday, daysInMonth(pay.year, pay.month)));
      expect(compareDays(pay, today)).toBeGreaterThanOrEqual(0);
    }
  });

  test('days left in the month count today and end on the last day', () => {
    for (let i = 0; i < N; i++) {
      const today = randomDay();
      const last = addDays(today, daysLeftInMonth(today) - 1);
      expect([last.year, last.month, last.day]).toEqual([today.year, today.month, daysInMonth(today.year, today.month)]);
    }
  });
});
