/** @jest-environment node */
/** Local reminders (D-081): rare, useful, quiet at night, never a number on the lock screen. */
import { currencyFromCode } from '../src/core/currency';
import { addDays, type Day, dayKey } from '../src/core/dates';
import { DEFAULT_NOTIFY, MAX_PER_WEEK, MORNING_CHOICES, NOTIFY_KINDS, type NotifyFacts, type NotifyPrefs, parseNotifyPrefs, plan, QUIET_END, QUIET_START } from '../src/domain/notifyPlan';
import { AppController } from '../src/state/appController';
import { notifyFacts } from '../src/state/selectors';
import { STRINGS } from '../src/ui/i18n';
import { SqlJsDriver } from './helpers/sqlJsDriver';

const today: Day = { year: 2026, month: 10, day: 10 };
const on: NotifyPrefs = { ...DEFAULT_NOTIFY, enabled: true };
const facts = (f: Partial<NotifyFacts> = {}): NotifyFacts => ({ today, nowMinutes: 9 * 60, dueDays: [], paydays: [], reviewDays: [], ...f });

describe('planner', () => {
  it('plans nothing until the user turns reminders on', () => {
    expect(plan(facts({ paydays: [addDays(today, 1)] }), DEFAULT_NOTIFY)).toEqual([]);
  });

  it('announces a commitment two days ahead, or today when it is closer', () => {
    expect(plan(facts({ dueDays: [addDays(today, 5)] }), on)).toEqual([{ kind: 'commitmentDue', day: addDays(today, 3), minutes: 600 }]);
    expect(plan(facts({ dueDays: [addDays(today, 1)] }), on)).toEqual([{ kind: 'commitmentDue', day: today, minutes: 600 }]);
  });

  it('never schedules in the past, beyond two weeks, or for a kind that is off', () => {
    expect(plan(facts({ nowMinutes: 11 * 60, paydays: [today] }), on)).toEqual([]);
    expect(plan(facts({ paydays: [addDays(today, 20)] }), on)).toEqual([]);
    expect(plan(facts({ paydays: [addDays(today, 2)] }), { ...on, kinds: { ...on.kinds, payday: false } })).toEqual([]);
  });

  it('keeps one reminder a day, the most useful one', () => {
    const d = addDays(today, 3);
    const r = plan(facts({ dueDays: [addDays(d, 2)], paydays: [d], reviewDays: [d] }), on);
    expect(r).toEqual([{ kind: 'commitmentDue', day: d, minutes: 600 }]);
  });

  it(`sends at most ${MAX_PER_WEEK} in any 7 days, even with the morning reminder on`, () => {
    const r = plan(facts(), { ...on, kinds: { ...on.kinds, morning: true } });
    for (const x of r) {
      const from = dayKey(addDays(x.day, -6));
      expect(r.filter((y) => dayKey(y.day) >= from && dayKey(y.day) <= dayKey(x.day)).length).toBeLessThanOrEqual(MAX_PER_WEEK);
    }
    expect(new Set(r.map((x) => dayKey(x.day))).size).toBe(r.length);
  });

  it('respects quiet hours, for every time the user can pick too', () => {
    const quiet = (m: number) => m >= QUIET_START || m < QUIET_END;
    for (const m of MORNING_CHOICES) expect(quiet(m)).toBe(false);
    expect(parseNotifyPrefs(JSON.stringify({ enabled: true, morningMinutes: 23 * 60 })).morningMinutes).toBe(DEFAULT_NOTIFY.morningMinutes);
    const r = plan(facts({ dueDays: [addDays(today, 4)], paydays: [addDays(today, 6)], reviewDays: [addDays(today, 8)] }), { ...on, kinds: { ...on.kinds, morning: true } });
    for (const x of r) expect(quiet(x.minutes)).toBe(false);
  });

  it('parses stored prefs defensively', () => {
    expect(parseNotifyPrefs(null)).toEqual(DEFAULT_NOTIFY);
    expect(parseNotifyPrefs('{')).toEqual(DEFAULT_NOTIFY);
    const p = parseNotifyPrefs(JSON.stringify({ enabled: 'yes', kinds: { payday: false, spam: true }, morningMinutes: 570 }));
    expect(p.enabled).toBe(false);
    expect(p.kinds).toEqual({ ...DEFAULT_NOTIFY.kinds, payday: false });
    expect(p.morningMinutes).toBe(570);
  });
});

describe('reminder texts', () => {
  it.each(['ar', 'en'] as const)('%s: no digits, currency or amounts on the lock screen', (l) => {
    for (const k of NOTIFY_KINDS) {
      const t = STRINGS[l].notifyText[k];
      expect(`${t.title} ${t.body}`).not.toMatch(/[0-9٠-٩]|ر\.ع|ر\.س|د\.إ|OMR|SAR|AED|\$|﷼/);
    }
  });
});

describe('facts from the app state', () => {
  let app: AppController;
  let driver: SqlJsDriver;
  const now = new Date(2026, 9, 10, 9, 0);
  beforeEach(async () => {
    driver = new SqlJsDriver();
    app = new AppController(driver, () => now);
    await app.init();
  });
  afterEach(() => app.dispose());

  it('asks for this month and next month salary until income is recorded', async () => {
    await app.completeOnboarding({ currency: currencyFromCode('OMR') });
    expect(notifyFacts(app.getState(), now).paydays.map(dayKey)).toEqual(['2026-10-01', '2026-11-01']);
    await app.addIncome(500000);
    expect(notifyFacts(app.getState(), now).paydays.map(dayKey)).toEqual(['2026-11-01']);
  });

  it('includes an unpaid instalment and next week’s review', async () => {
    await app.completeOnboarding({ currency: currencyFromCode('OMR') });
    await app.addDebt({ name: 'قرض', remainingMinor: 1000000, annualRatePercent: 0, monthlyPaymentMinor: 100000, dueDay: 15 });
    const f = notifyFacts(app.getState(), now);
    expect(f.dueDays.map(dayKey)).toContain('2026-10-15');
    expect(f.reviewDays.length).toBeGreaterThanOrEqual(1);
  });

  it('starts off, and keeps the user’s choices across a restart', async () => {
    expect(app.getState().notifyPrefs.enabled).toBe(false);
    const chosen = { ...on, kinds: { ...on.kinds, morning: true }, morningMinutes: 570 };
    await app.setNotifyPrefs(chosen);
    await app.dispose();
    app = new AppController(driver, () => now);
    await app.init();
    expect(app.getState().notifyPrefs).toEqual(chosen);
  });
});
