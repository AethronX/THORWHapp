/** The logging-habit algorithms (D-118): synthetic records only. */
import { addDays, type Day } from '../src/core/dates';
import { markRestDay, parseRestDays, rankShortcuts, REST_KEEP_DAYS, usualAmount, usualLogMinute } from '../src/domain/habit';
import type { Category, Expense } from '../src/domain/models';
import { plan, DEFAULT_NOTIFY, NUDGE_DAYS, QUIET_START, type NotifyFacts } from '../src/domain/notifyPlan';
import { recordingStreak } from '../src/domain/persona';

const today: Day = { year: 2026, month: 10, day: 20 };
let nextId = 1;
/** An expense on `day`, recorded that day at hh:mm local (or `loggedOn` another day). */
function ex(day: Day, hh: number, mm = 0, o: Partial<Expense> & { loggedOn?: Day } = {}): Expense {
  const on = o.loggedOn ?? day;
  return { id: nextId++, amountMinor: o.amountMinor ?? 1000, categoryId: o.categoryId ?? 1, date: day, note: o.note ?? '', loggedAt: new Date(on.year, on.month - 1, on.day, hh, mm).getTime() };
}
const daysAgo = (n: number) => addDays(today, -n);
const cat = (id: number): Category => ({ id, key: null, name: `c${id}`, archived: false }) as unknown as Category;

describe('usual logging time', () => {
  test('learned from same-day entries: the median, rounded to a quarter hour', () => {
    const h = [ex(daysAgo(1), 20, 10), ex(daysAgo(2), 21, 0), ex(daysAgo(3), 20, 40), ex(daysAgo(4), 23, 50), ex(daysAgo(5), 20, 20)];
    expect(usualLogMinute(h, today)).toBe(20 * 60 + 45); // median 20:40 → 20:45
  });
  test('no habit yet → null; back-filled entries do not count', () => {
    expect(usualLogMinute([ex(daysAgo(1), 20), ex(daysAgo(1), 21), ex(daysAgo(2), 20)], today)).toBeNull(); // too few
    const backfilled = [1, 2, 3, 4, 5].map((n) => ex(daysAgo(n + 10), 9, 0, { loggedOn: daysAgo(n) }));
    expect(usualLogMinute(backfilled, today)).toBeNull();
    expect(usualLogMinute([1, 2, 3, 4, 5].map((n) => ({ ...ex(daysAgo(n), 20), loggedAt: undefined })), today)).toBeNull();
  });
  test('only the last weeks count', () => {
    const old = [60, 61, 62, 63, 64].map((n) => ex(daysAgo(n), 8));
    expect(usualLogMinute(old, today)).toBeNull();
  });
});

describe('shortcuts: recent and same time of day first', () => {
  const cats = [cat(1), cat(2), cat(3), cat(4)];
  test('a category used lately beats one used more often long ago', () => {
    const h = [...[40, 41, 42, 43].map((n) => ex(daysAgo(n), 12, 0, { categoryId: 1 })), ex(daysAgo(1), 12, 0, { categoryId: 2 }), ex(daysAgo(2), 12, 0, { categoryId: 2 })];
    expect(rankShortcuts(h, cats, today, 12 * 60).map((c) => c.id)).toEqual([2, 1]);
  });
  test('morning coffee leads in the morning, dinner at night', () => {
    const h = [ex(daysAgo(1), 8, 0, { categoryId: 3 }), ex(daysAgo(1), 21, 0, { categoryId: 4 })];
    expect(rankShortcuts(h, cats, today, 8 * 60 + 30).map((c) => c.id)).toEqual([3, 4]);
    expect(rankShortcuts(h, cats, today, 20 * 60 + 30).map((c) => c.id)).toEqual([4, 3]);
  });
  test('only allowed, used categories; ties keep a stable order', () => {
    const h = [ex(daysAgo(1), 12, 0, { categoryId: 9 }), ex(daysAgo(1), 12, 0, { categoryId: 2 }), ex(daysAgo(1), 12, 0, { categoryId: 1 })];
    expect(rankShortcuts(h, cats, today, 12 * 60).map((c) => c.id)).toEqual([1, 2]);
  });
});

describe('usual amount for a note', () => {
  test('offered when one amount is clearly the habit', () => {
    const h = [ex(daysAgo(1), 8, 0, { note: 'قهوة', amountMinor: 1500 }), ex(daysAgo(2), 8, 0, { note: 'قهوة ', amountMinor: 1500 }), ex(daysAgo(3), 8, 0, { note: 'قهوة', amountMinor: 2000 })];
    expect(usualAmount('قهوة', h)).toBe(1500);
  });
  test('not offered for a one-off, a tie or an empty note', () => {
    expect(usualAmount('قهوة', [ex(daysAgo(1), 8, 0, { note: 'قهوة', amountMinor: 1500 })])).toBeNull();
    const tie = [1500, 1500, 2000, 2000].map((a, i) => ex(daysAgo(i + 1), 8, 0, { note: 'قهوة', amountMinor: a }));
    expect(usualAmount('قهوة', tie)).toBeNull();
    expect(usualAmount('  ', tie)).toBeNull();
  });
});

describe('days without spending keep the streak', () => {
  test('a marked day fills the gap; an unmarked one still breaks it', () => {
    const h = [ex(daysAgo(0), 9), ex(daysAgo(2), 9), ex(daysAgo(3), 9)];
    expect(recordingStreak(h, today)).toBe(1);
    expect(recordingStreak(h, today, [`2026-10-19`])).toBe(4);
  });
  test('the list is bounded, sorted, de-duplicated and parsed defensively', () => {
    const d = markRestDay(markRestDay(['2026-01-01'], today), today);
    expect(d).toEqual(['2026-10-20']); // older than REST_KEEP_DAYS dropped, no duplicate
    expect(REST_KEEP_DAYS).toBeGreaterThan(90);
    expect(parseRestDays('["2026-10-02","x",3,"2026-10-01"]')).toEqual(['2026-10-01', '2026-10-02']);
    expect(parseRestDays('{bad')).toEqual([]);
  });
});

describe('the logging reminder', () => {
  const on = { ...DEFAULT_NOTIFY, enabled: true };
  const facts = (f: Partial<NotifyFacts> = {}): NotifyFacts => ({ today, nowMinutes: 9 * 60, dueDays: [], paydays: [], reviewDays: [], ...f });
  test('at the usual time + 45 min, only on the next few days, never once logged today', () => {
    const r = plan(facts({ logMinute: 20 * 60, loggedToday: false }), on);
    expect(r).toEqual([0, 1, 2].map((i) => ({ kind: 'logNudge', day: addDays(today, i), minutes: 20 * 60 + 45 })));
    expect(r).toHaveLength(NUDGE_DAYS);
    expect(plan(facts({ logMinute: 20 * 60, loggedToday: true }), on).map((x) => x.day)).toEqual([addDays(today, 1), addDays(today, 2)]);
  });
  test('no habit learned → no reminder; switched off → none; late loggers are reminded before quiet hours', () => {
    expect(plan(facts({ logMinute: null }), on)).toEqual([]);
    expect(plan(facts({ logMinute: 20 * 60 }), { ...on, kinds: { ...on.kinds, logNudge: false } })).toEqual([]);
    expect(plan(facts({ logMinute: 22 * 60 + 30 }), on)[0].minutes).toBe(QUIET_START - 15);
  });
  test('a due payment wins the day', () => {
    const r = plan(facts({ logMinute: 20 * 60, dueDays: [addDays(today, 3)] }), on);
    expect(r[1]).toEqual({ kind: 'commitmentDue', day: addDays(today, 1), minutes: 600 });
  });
  test('off unless the user turned reminders on', () => {
    expect(plan(facts({ logMinute: 20 * 60 }), DEFAULT_NOTIFY)).toEqual([]);
  });
});

describe('shortcuts: where the money goes (D-164)', () => {
  const cats = [cat(1), cat(2)];
  test('the category with the most spending leads, even with fewer entries', () => {
    const h = [ex(daysAgo(1), 12, 0, { categoryId: 1, amountMinor: 500 }), ex(daysAgo(1), 12, 0, { categoryId: 1, amountMinor: 500 }), ex(daysAgo(1), 12, 0, { categoryId: 2, amountMinor: 20000 })];
    expect(rankShortcuts(h, cats, today, 12 * 60).map((c) => c.id)).toEqual([2, 1]);
  });
});
