/** @jest-environment node */
/** On-device usage log (D-081): counts only, never amounts or text, never leaves the device. */
import { currencyFromCode } from '../src/core/currency';
import { activeDays, EMPTY_EVENTS, KEEP_DAYS, parseEvents, record, serializeEvents, timeToFirstValueMinutes } from '../src/domain/events';
import { AppController } from '../src/state/appController';
import { SqlJsDriver } from './helpers/sqlJsDriver';

describe('events domain', () => {
  const t0 = new Date(2026, 11, 1, 9, 0, 37);

  it('counts per local day and keeps the first time at minute precision', () => {
    let log = record(EMPTY_EVENTS, 'expense_added', t0);
    log = record(log, 'expense_added', new Date(2026, 11, 1, 18, 0));
    log = record(log, 'expense_added', new Date(2026, 11, 2, 8, 0));
    expect(log.days['2026-12-01'].expense_added).toBe(2);
    expect(log.days['2026-12-02'].expense_added).toBe(1);
    expect(new Date(log.first.expense_added!).getSeconds()).toBe(0);
  });

  it('drops days older than the kept window', () => {
    const log = record(EMPTY_EVENTS, 'app_opened', t0);
    const later = record(log, 'app_opened', new Date(2026, 11, 1 + KEEP_DAYS, 9));
    expect(Object.keys(later.days)).toEqual([expect.not.stringMatching('2026-12-01')]);
    expect(later.first.app_opened).toBe(log.first.app_opened);
  });

  it('measures time to first value from onboarding start to the first figure or expense', () => {
    let log = record(EMPTY_EVENTS, 'onboarding_started', t0);
    expect(timeToFirstValueMinutes(log)).toBeNull();
    log = record(log, 'expense_added', new Date(2026, 11, 1, 9, 6));
    log = record(log, 'daily_allowance_viewed', new Date(2026, 11, 1, 9, 3));
    expect(timeToFirstValueMinutes(log)).toBe(3);
  });

  it('round-trips and rejects anything that is not a known event count', () => {
    const log = record(record(EMPTY_EVENTS, 'app_opened', t0), 'app_opened', new Date(2026, 11, 3));
    expect(parseEvents(serializeEvents(log))).toEqual(log);
    expect(activeDays(log)).toEqual([{ year: 2026, month: 12, day: 1 }, { year: 2026, month: 12, day: 3 }]);
    const bad = JSON.stringify({ days: { '2026-12-01': { salary: 900, app_opened: -1, expense_added: 2 }, nope: {} }, first: { amount: '5', app_opened: 'x' } });
    expect(parseEvents(bad)).toEqual({ days: { '2026-12-01': { expense_added: 2 } }, first: {} });
    expect(parseEvents('{')).toEqual(EMPTY_EVENTS);
  });
});

describe('controller tracking', () => {
  let now: Date;
  let app: AppController;
  beforeEach(async () => {
    now = new Date(2026, 9, 10, 10, 0);
    app = new AppController(new SqlJsDriver(), () => now);
    await app.init();
  });
  afterEach(() => app.dispose());
  const s = () => app.getState();
  const today = () => s().events.days['2026-10-10'] ?? {};

  it('records the onboarding funnel and money actions without any amount', async () => {
    await app.track('onboarding_started');
    await app.completeOnboarding({ currency: currencyFromCode('OMR'), monthlyIncomeMinor: 654321, budget: { categoryKey: 'food', limitMinor: 50000 } });
    const food = s().categories.find((c) => c.key === 'food')!.id;
    await app.addExpense({ amountMinor: 1234, categoryId: food, date: { year: 2026, month: 10, day: 10 }, note: 'قهوة سرية' });
    await app.whenTracked();
    const d = today();
    expect(d.app_opened).toBe(1);
    expect(d.onboarding_started).toBe(1);
    expect(d.onboarding_completed).toBe(1);
    expect(d.salary_setup_completed).toBe(1);
    expect(d.budget_created).toBe(1);
    expect(d.expense_added).toBe(1);
    const stored = serializeEvents(s().events);
    expect(stored).not.toMatch(/654321|1234|50000|قهوة/);
  });

  it('counts a viewed event once per day', async () => {
    await app.track('daily_allowance_viewed');
    await app.track('daily_allowance_viewed');
    expect(today().daily_allowance_viewed).toBe(1);
  });

  it('is cleared by delete all data', async () => {
    await app.track('assistant_used');
    expect(today().assistant_used).toBe(1);
    await app.deleteAllData();
    expect(today().assistant_used).toBeUndefined();
  });
});

describe('visits', () => {
  it('counts a return as a visit only after time away, not after a system sheet', async () => {
    let now = new Date(2026, 9, 10, 10, 0, 0);
    const app = new AppController(new SqlJsDriver(), () => now);
    await app.init();
    app.onBackgrounded();
    now = new Date(2026, 9, 10, 10, 0, 5); // Face ID prompt, share sheet…
    await app.onResumed();
    app.onBackgrounded();
    now = new Date(2026, 9, 10, 11, 0, 0);
    await app.onResumed();
    await app.whenTracked();
    expect(app.getState().events.days['2026-10-10'].app_opened).toBe(2);
    await app.dispose();
  });
});
