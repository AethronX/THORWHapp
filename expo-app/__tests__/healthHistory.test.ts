import { healthScore } from '../src/domain/analytics';
import { healthChange, MAX_HEALTH_POINTS, parseHealthHistory, recordHealth, snapshot } from '../src/domain/healthHistory';

const score = (incomeMinor: number, expensesMinor: number, budgeted = 0) =>
  healthScore({ incomeMinor, expensesMinor, budgetedCategories: budgeted, categoriesOverBudget: 0, totalSavedMinor: 1200000, monthlySpendingMinor: expensesMinor });

describe('health history (D-201)', () => {
  test('snapshot keeps scores and measured parts only — no amounts', () => {
    const p = snapshot('2026-12', score(1000000, 900000));
    expect(p).toEqual({ m: '2026-12', score: expect.any(Number), parts: { savings: 20, cushion: 6, tracking: 10 } });
    expect(JSON.stringify(p)).not.toMatch(/1000000|900000|1200000/);
    expect(snapshot('2026-12', score(0, 0))).toBeNull();
  });

  test('record returns the same array when nothing changed, replaces the month otherwise', () => {
    const a = snapshot('2026-11', score(1000000, 900000))!;
    const h1 = recordHealth([], a);
    expect(recordHealth(h1, { ...a, parts: { ...a.parts } })).toBe(h1);
    const b = { ...a, score: a.score + 5 };
    const h2 = recordHealth(h1, b);
    expect(h2).toHaveLength(1);
    expect(h2[0].score).toBe(a.score + 5);
  });

  test('change names the part that moved most, measured in both months', () => {
    const nov = snapshot('2026-11', score(1000000, 900000))!; // savings 20
    const dec = snapshot('2026-12', score(1000000, 700000, 2))!; // savings 40, budgets newly measured
    const ch = healthChange([nov], dec)!;
    expect(ch.fromMonth).toBe('2026-11');
    expect(ch.delta).toBe(dec.score - nov.score);
    expect(ch.driver).toEqual({ key: 'savings', delta: 20 });
  });

  test('no earlier month → no change (never invented); later months are ignored', () => {
    const dec = snapshot('2026-12', score(1000000, 900000))!;
    expect(healthChange([], dec)).toBeNull();
    expect(healthChange([{ ...dec, m: '2027-01' }], dec)).toBeNull();
  });

  test('parse drops bad rows, keeps order and the cap', () => {
    const rows = Array.from({ length: MAX_HEALTH_POINTS + 5 }, (_, i) => ({ m: `20${String(10 + Math.floor(i / 12)).padStart(2, '0')}-${String((i % 12) + 1).padStart(2, '0')}`, score: 50, parts: { savings: 10, evil: 3 } }));
    const parsed = parseHealthHistory(JSON.stringify([{ m: 'bad', score: 1 }, { m: '2026-01', score: 140 }, ...rows]));
    expect(parsed).toHaveLength(MAX_HEALTH_POINTS);
    expect(parsed[0].parts).toEqual({ savings: 10 });
    expect(parseHealthHistory('not json')).toEqual([]);
  });
});
