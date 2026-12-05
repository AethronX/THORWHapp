/**
 * Phase 0 characterization tests (docs/FINANCIAL_PRECISION_REVIEW.md).
 *
 * These lock the CURRENT money-precision behaviour so later refactors (one
 * rounding module, multi-currency) cannot change a result silently. They add
 * coverage only; no existing test or calculation was changed. Inputs are
 * synthetic and generated from a fixed seed, so every run is identical.
 */
import { minorToEditable, MAX_MAJOR_AMOUNT, parseAmount } from '../src/core/amountParser';
import { CURRENCIES, Currency, currencyFromCode, minorPerMajor } from '../src/core/currency';
import { minorToDecimal } from '../src/domain/backup';
import { requiredMonthlySaving, roundMinor, sumMinor } from '../src/domain/financeEngine';
import { mulDivRound } from '../src/domain/ledger';
import { suggestedExtra } from '../src/domain/wealth';
import { formatMoney } from '../src/ui/format';

/** Deterministic pseudo-random generator (LCG), so failures are reproducible. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

const byExponent = (e: number): Currency => CURRENCIES.find((c) => c.exponent === e)!;
const EXPONENTS = [0, 2, 3];

/** Exact reference for a×b÷c, half away from zero, written independently of the code under test. */
function refMulDiv(a: bigint, b: bigint, c: bigint): bigint {
  const n = a * b;
  const q = n / c;
  const r = n % c;
  const twice = (r < 0n ? -r : r) * 2n;
  const cc = c < 0n ? -c : c;
  if (twice < cc) return q;
  return n < 0n !== c < 0n ? q - 1n : q + 1n;
}

describe('currency exponents (ISO 4217) are what the parser and formatters rely on', () => {
  test('3-decimal, 0-decimal and 2-decimal currencies', () => {
    for (const code of ['OMR', 'KWD', 'BHD', 'JOD', 'IQD', 'TND', 'LYD']) expect(currencyFromCode(code).exponent).toBe(3);
    for (const code of ['DJF', 'KMF']) expect(currencyFromCode(code).exponent).toBe(0);
    for (const code of ['AED', 'SAR', 'QAR', 'USD', 'EUR', 'GBP', 'EGP']) expect(currencyFromCode(code).exponent).toBe(2);
  });
  test('OMR is the default and an unknown code falls back to it', () => {
    expect(CURRENCIES[0].code).toBe('OMR');
    expect(currencyFromCode('XYZ').code).toBe('OMR');
    expect(currencyFromCode(null).code).toBe('OMR');
  });
});

describe('the three minor→text converters agree for every exponent', () => {
  const next = rng(20261205);
  const maxMinor = (c: Currency) => MAX_MAJOR_AMOUNT * minorPerMajor(c);
  const sample = (c: Currency) => {
    const out = [0, 1, 9, 10, 99, 100, 999, 1000, 1001, maxMinor(c), maxMinor(c) - 1];
    for (let i = 0; i < 3000; i++) out.push(Math.floor(next() * next() * maxMinor(c)));
    return out;
  };

  test.each(EXPONENTS)('exponent %i: parse(minorToDecimal(x)) === x and parse(minorToEditable(x)) === x', (e) => {
    const c = byExponent(e);
    for (const x of sample(c)) {
      expect(parseAmount(minorToDecimal(x, e), c, { allowZero: true })).toEqual({ ok: true, minor: x });
      expect(parseAmount(minorToEditable(x, c), c, { allowZero: true })).toEqual({ ok: true, minor: x });
    }
  });

  test.each(EXPONENTS)('exponent %i: formatMoney shows exactly the digits minorToDecimal produces', (e) => {
    const c = byExponent(e);
    for (const x of sample(c)) {
      const shown = formatMoney(x, c, 'en').replace(/[^0-9.]/g, '');
      expect(shown).toBe(minorToDecimal(x, e));
    }
  });

  test('negative amounts keep their sign in every converter', () => {
    const omr = currencyFromCode('OMR');
    expect(minorToDecimal(-12500, 3)).toBe('-12.500');
    expect(minorToEditable(-12500, omr)).toBe('-12.5');
    expect(formatMoney(-12500, omr, 'en')).toContain('-12.500');
  });
});

describe('parseAmount never goes through a float', () => {
  test('values that are inexact as binary floats come out exact', () => {
    const omr = currencyFromCode('OMR');
    expect(parseAmount('0.1', omr)).toEqual({ ok: true, minor: 100 });
    expect(parseAmount('0.3', omr)).toEqual({ ok: true, minor: 300 });
    expect(parseAmount('1.005', omr)).toEqual({ ok: true, minor: 1005 });
    expect(parseAmount('999999999.999', omr)).toEqual({ ok: true, minor: 999999999999 });
    expect(parseAmount('1000000000', omr)).toEqual({ ok: false, error: 'tooLarge' });
    expect(parseAmount('1.0005', omr)).toEqual({ ok: false, error: 'tooManyDecimals' });
  });
  test('the largest accepted amount is far below 2^53 in every currency', () => {
    for (const c of CURRENCIES) expect(Number.isSafeInteger(MAX_MAJOR_AMOUNT * minorPerMajor(c) * 1000)).toBe(true);
  });
});

describe('rounding policies as built (one per situation)', () => {
  test('roundMinor is half away from zero; bare Math.round is not (documents the divergence)', () => {
    expect(roundMinor(-0.5)).toBe(-1);
    expect(Math.round(-0.5)).toBe(-0);
    expect(roundMinor(-1.5)).toBe(-2);
    expect(Math.round(-1.5)).toBe(-1);
    // For non-negative inputs — the only ones the bare Math.round call sites receive today — they agree.
    const next = rng(7);
    for (let i = 0; i < 5000; i++) {
      const v = next() * 1e9;
      expect(roundMinor(v)).toBe(Math.round(v));
    }
  });

  test('mulDivRound equals an independent BigInt reference, including products past 2^53', () => {
    const next = rng(42);
    for (let i = 0; i < 20000; i++) {
      const a = Math.floor(next() * 4e12) * (next() < 0.2 ? -1 : 1);
      const b = Math.floor(next() * 1e6);
      const c = [1, 2, 3, 7, 1000, 1_000_000][Math.floor(next() * 6)];
      const expected = refMulDiv(BigInt(a), BigInt(b), BigInt(c));
      if (expected > BigInt(Number.MAX_SAFE_INTEGER) || expected < BigInt(-Number.MAX_SAFE_INTEGER)) {
        expect(() => mulDivRound(a, b, c)).toThrow();
      } else {
        expect(mulDivRound(a, b, c)).toBe(Number(expected));
      }
    }
  });

  test('mulDivRound rounds half away from zero and rejects non-integers', () => {
    expect(mulDivRound(1, 1, 2)).toBe(1);
    expect(mulDivRound(-1, 1, 2)).toBe(-1);
    expect(mulDivRound(3, 1, 2)).toBe(2);
    expect(mulDivRound(-3, 1, 2)).toBe(-2);
    expect(() => mulDivRound(1.5, 1, 1)).toThrow();
    expect(() => mulDivRound(1, 1, 0)).toThrow();
  });

  test('requiredMonthlySaving rounds UP: following the advice always reaches the target (0 %)', () => {
    const next = rng(99);
    for (let i = 0; i < 5000; i++) {
      const target = 1 + Math.floor(next() * 1e10);
      const saved = Math.floor(next() * target);
      const months = 1 + Math.floor(next() * 360);
      const pay = requiredMonthlySaving({ targetMinor: target, savedMinor: saved, months });
      expect(Number.isSafeInteger(pay)).toBe(true);
      expect(saved + pay * months).toBeGreaterThanOrEqual(target);
      expect(saved + (pay - 1) * months).toBeLessThan(target);
    }
  });

  test('suggestedExtra (float ×0.1) equals exact integer ceiling across the whole input range', () => {
    const next = rng(5);
    for (const unit of [1, 100, 1000]) {
      for (let i = 0; i < 20000; i++) {
        const m = 1 + Math.floor(next() * next() * 999_999_999_000);
        const exact = Math.max(unit, Math.floor((m + 10 * unit - 1) / (10 * unit)) * unit);
        expect(suggestedExtra(m, unit)).toBe(exact);
      }
    }
  });
});

describe('sums stay exact', () => {
  test('sumMinor is exact and order-independent for amounts within the input cap', () => {
    const next = rng(11);
    const xs = Array.from({ length: 5000 }, () => Math.floor(next() * 999_999_999_999));
    const forward = sumMinor(xs);
    const backward = sumMinor([...xs].reverse());
    const ref = xs.reduce((a, b) => a + BigInt(b), 0n);
    expect(forward).toBe(backward);
    expect(BigInt(forward)).toBe(ref);
    expect(Number.isSafeInteger(forward)).toBe(true);
  });
});
