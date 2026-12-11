import { bestStreak, challengeCode, challengeProgress, parseChallenge, readCode } from '../src/domain/challenge';
import type { Expense } from '../src/domain/models';

const today = { year: 2026, month: 12, day: 11 };
const ex = (y: number, m: number, d: number): Expense => ({ id: d, amountMinor: 1000, categoryId: 1, date: { year: y, month: m, day: d }, note: '' });

describe('challenge (D-200)', () => {
  it('the code is the start day as DDMM and reads back to the same window', () => {
    expect(challengeCode({ start: '2026-12-08' })).toBe('0812');
    expect(readCode('0812', today)).toEqual({ ok: true, challenge: { start: '2026-12-08' } });
  });

  it('accepts Arabic digits and spaces', () => {
    expect(readCode('٠٨ ١٢', today)).toEqual({ ok: true, challenge: { start: '2026-12-08' } });
  });

  it('crosses the year: a late-December code read in early January', () => {
    expect(readCode('3012', { year: 2027, month: 1, day: 2 })).toEqual({ ok: true, challenge: { start: '2026-12-30' } });
  });

  it('rejects nonsense, far-future starts and windows that already ended', () => {
    expect(readCode('12', today)).toEqual({ ok: false, reason: 'invalid' });
    expect(readCode('3102', today)).toEqual({ ok: false, reason: 'invalid' });
    expect(readCode('0112', today)).toEqual({ ok: false, reason: 'ended' });
    expect(readCode('1212', today)).toEqual({ ok: true, challenge: { start: '2026-12-12' } });
  });

  it('counts the days in the window, with rest days, and never a future day', () => {
    const p = challengeProgress({ start: '2026-12-08' }, [ex(2026, 12, 8), ex(2026, 12, 10)], ['2026-12-11'], today);
    expect(p.score).toBe(3);
    expect(p.dayNo).toBe(4);
    expect(p.finished).toBe(false);
    expect(p.days.filter((d) => d.future)).toHaveLength(3);
  });

  it('finishes after the seventh day; perfect when all seven counted', () => {
    const all = [5, 6, 7, 8, 9, 10, 11].map((d) => ex(2026, 12, d));
    const p = challengeProgress({ start: '2026-12-05' }, all, [], { year: 2026, month: 12, day: 12 });
    expect(p.finished).toBe(true);
    expect(p.perfect).toBe(true);
    expect(p.dayNo).toBe(7);
  });

  it('bestStreak is the longest run ever', () => {
    expect(bestStreak([ex(2026, 11, 1), ex(2026, 11, 2), ex(2026, 11, 3), ex(2026, 11, 10)], ['2026-11-11'])).toBe(3);
    expect(bestStreak([], [])).toBe(0);
  });

  it('parses only a well-formed stored challenge', () => {
    expect(parseChallenge('{"start":"2026-12-08"}')).toEqual({ start: '2026-12-08' });
    expect(parseChallenge('{"start":"x"}')).toBeNull();
    expect(parseChallenge('')).toBeNull();
  });
});
