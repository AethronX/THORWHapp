/** @jest-environment node */
import { jamiyaDue, jamiyaProblem, jamiyaStatus, parseJamiyas, serializeJamiyas, type Jamiya } from '../src/domain/jamiya';
import { NISAB_GOLD_GRAMS, parseGoldPrice, zakat } from '../src/domain/zakat';

// A 10-member group, 100.000 OMR a month, starting January 2027, the user's turn is the 4th month, paid on the 5th.
const J: Jamiya = { id: 'a', name: 'جمعية الدوام', shareMinor: 100000, members: 10, start: { year: 2027, month: 1 }, myTurn: 4, payDay: 5 };
const day = (year: number, month: number, d: number) => ({ year, month, day: d });

describe('jamʿiya', () => {
  test('before it starts: nothing paid, payout in 3 months from January', () => {
    const s = jamiyaStatus(J, day(2026, 12, 20));
    expect(s).toMatchObject({ phase: 'notStarted', paidCount: 0, leftCount: 10, payoutMinor: 1000000, positionMinor: 0 });
    expect(s.payoutMonth).toEqual({ year: 2027, month: 4 });
    expect(s.lastMonth).toEqual({ year: 2027, month: 10 });
    expect(s.next).toEqual({ day: day(2027, 1, 5), inDays: 16 });
    expect(s.monthsToPayout).toBe(4);
  });

  test('a share counts from its pay day; the group holds what was paid before the turn', () => {
    expect(jamiyaStatus(J, day(2027, 2, 4))).toMatchObject({ phase: 'saving', paidCount: 1, positionMinor: 100000, monthsToPayout: 2 });
    expect(jamiyaStatus(J, day(2027, 2, 5))).toMatchObject({ phase: 'saving', paidCount: 2, positionMinor: 200000 });
  });

  test('the turn month: before the pay day still owed the pot; on it the user owes the rest', () => {
    expect(jamiyaStatus(J, day(2027, 4, 1))).toMatchObject({ phase: 'payoutThisMonth', paidCount: 3, monthsToPayout: 0, positionMinor: 300000 });
    expect(jamiyaStatus(J, day(2027, 4, 5))).toMatchObject({ phase: 'payoutThisMonth', paidCount: 4, monthsToPayout: null, positionMinor: -600000 });
    expect(jamiyaStatus(J, day(2027, 6, 10))).toMatchObject({ phase: 'repaying', paidCount: 6, leftMinor: 400000, positionMinor: -400000 });
  });

  test('finished after the last pay day: nothing left, no next payment, position 0', () => {
    const s = jamiyaStatus(J, day(2027, 10, 5));
    expect(s).toMatchObject({ phase: 'finished', leftCount: 0, next: null, positionMinor: 0 });
    expect(Object.is(s.positionMinor, 0)).toBe(true);
  });

  test('paid in always equals the pot over the life of the group', () => {
    const s = jamiyaStatus(J, day(2030, 1, 1));
    expect(s.paidMinor).toBe(s.payoutMinor);
  });

  test('due within a window, soonest first', () => {
    const K: Jamiya = { ...J, id: 'b', payDay: 20 };
    const due = jamiyaDue([K, J], day(2027, 3, 1), 10);
    expect(due.map((x) => [x.jamiya.id, x.inDays])).toEqual([['a', 4]]);
    expect(jamiyaDue([K, J], day(2027, 3, 1), 30).map((x) => x.jamiya.id)).toEqual(['a', 'b']);
  });

  test('validation and storage drop anything malformed', () => {
    expect(jamiyaProblem({ ...J, name: ' ' })).toBe('name');
    expect(jamiyaProblem({ ...J, myTurn: 11 })).toBe('turn');
    expect(jamiyaProblem({ ...J, members: 1 })).toBe('members');
    expect(jamiyaProblem({ ...J, payDay: 31 })).toBe('day');
    expect(jamiyaProblem({ ...J, shareMinor: 0.5 })).toBe('share');
    expect(parseJamiyas(serializeJamiyas([J]))).toEqual([J]);
    expect(parseJamiyas('{bad')).toEqual([]);
    expect(parseJamiyas(JSON.stringify([J, { ...J, members: 'x' }, null, { ...J, start: { year: 2027, month: 13 } }]))).toEqual([J]);
  });
});

describe('zakat', () => {
  const base = { cashMinor: 0, savingsMinor: 0, goldMinor: 0, investMinor: 0, receivableMinor: 0, dueDebtsMinor: 0, goldGramPriceMinor: 0 };

  test('without a gold price the nisab is unknown and nothing is claimed', () => {
    expect(zakat({ ...base, cashMinor: 5_000_000 })).toEqual({ baseMinor: 5_000_000, nisabMinor: null, reachesNisab: null, zakatMinor: 0 });
  });

  test('2.5 % above the nisab (85 g of gold), debts due deducted, integer half-up', () => {
    // Gold at 40.000 OMR a gram → nisab 3,400.000 OMR.
    const r = zakat({ ...base, cashMinor: 3_000_000, savingsMinor: 2_000_000, goldMinor: 1_000_000, dueDebtsMinor: 999_980, goldGramPriceMinor: 40_000 });
    expect(r.nisabMinor).toBe(40_000 * NISAB_GOLD_GRAMS);
    expect(r.baseMinor).toBe(5_000_020);
    expect(r.reachesNisab).toBe(true);
    expect(r.zakatMinor).toBe(125_001); // 125,000.5 → 125,001
  });

  test('below the nisab: no zakat; debts never make the base negative', () => {
    expect(zakat({ ...base, cashMinor: 1_000_000, goldGramPriceMinor: 40_000 })).toMatchObject({ reachesNisab: false, zakatMinor: 0 });
    expect(zakat({ ...base, cashMinor: 100, dueDebtsMinor: 500, goldGramPriceMinor: 1 }).baseMinor).toBe(0);
    expect(zakat({ ...base, cashMinor: -500, goldGramPriceMinor: 1 }).baseMinor).toBe(0);
  });

  test('gold price storage is read defensively', () => {
    expect(parseGoldPrice(JSON.stringify({ priceMinor: 40000, day: day(2026, 12, 1) }))).toEqual({ priceMinor: 40000, day: day(2026, 12, 1) });
    expect(parseGoldPrice('{"priceMinor":-1,"day":{"year":2026,"month":1,"day":1}}')).toBeNull();
    expect(parseGoldPrice('nope')).toBeNull();
  });
});
