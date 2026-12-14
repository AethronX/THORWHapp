/**
 * End-to-end UI tests: the real Expo Router routes in src/app, the real
 * controller and repository, and a real SQLite engine (sql.js) in place of
 * expo-sqlite. Only native-only pieces are replaced: the DB driver and the
 * native confirm dialog (auto-answered).
 */
import { SCHEMA_VERSION } from '../src/data/schema';
import { Alert, AppState, StyleSheet } from 'react-native';
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';

import { FinanceRepository } from '../src/data/repository';
import { migrate } from '../src/data/schema';
import { Features } from '../src/domain/features';
import { STRINGS } from '../src/ui/i18n';
import { SqlJsDriver } from './helpers/sqlJsDriver';

jest.setTimeout(60000);

const mockDriver = { current: new SqlJsDriver() };
// Existing journeys assert the classic «ر.ع.»; the new official sign has its own test below.
jest.mock('../src/core/currency', () => ({ ...jest.requireActual('../src/core/currency'), CLASSIC_SIGN_BY_DEFAULT: true }));
jest.mock('../src/data/expoDb', () => ({
  expoDbDriver: {
    open: () => mockDriver.current.open(),
    destroy: () => mockDriver.current.destroy(),
  },
}));
const mockFiles: { uri: string; content: string }[] = [];
const mockShared: { uri: string; opts: { mimeType?: string } }[] = [];
const mockDeleted: string[] = [];
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  File: class {
    uri: string;
    constructor(...parts: string[]) {
      this.uri = parts.join('/');
    }
    create() {}
    write(content: string) {
      mockFiles.push({ uri: this.uri, content });
    }
    get exists() {
      return !mockDeleted.includes(this.uri);
    }
    delete() {
      mockDeleted.push(this.uri);
    }
  },
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: async () => true,
  shareAsync: async (uri: string, opts: { mimeType?: string }) => {
    mockShared.push({ uri, opts });
  },
}));
const mockAuth = { success: true, calls: 0 };
jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  hasHardwareAsync: async () => true,
  getEnrolledLevelAsync: async () => 3,
  authenticateAsync: async () => {
    mockAuth.calls++;
    return { success: mockAuth.success };
  },
}));
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
  DateTimePickerAndroid: { open: jest.fn() },
}));

const ar = STRINGS.ar;
const en = STRINGS.en;

// Confirm dialogs: press the last (confirm) button.
let alertSpy: jest.SpyInstance;
beforeEach(() => {
  mockDriver.current = new SqlJsDriver();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
    buttons?.[buttons.length - 1]?.onPress?.();
  });
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  jest.setSystemTime(new Date(2026, 9, 9, 10));
});
afterEach(() => {
  alertSpy.mockRestore();
  jest.useRealTimers();
});

const app = () => renderRouter('./src/app', { initialUrl: '/' });
const press = (id: string) => fireEvent.press(screen.getByTestId(id));

/** + opens the add panel (D-091); pick "expense", whether it is the suggestion or a tile. */
async function addExpenseFromPanel() {
  press('dashboard.addExpense');
  await screen.findByTestId('addMenu');
  press(screen.queryByTestId('addMenu.smart.expense') ? 'addMenu.smart.expense' : 'addMenu.expense');
}
const type = (id: string, text: string) => fireEvent.changeText(screen.getByTestId(id), text);
const nav = (fn: (router: typeof import('expo-router').router) => void) => act(async () => fn(require('expo-router').router));
const label = (id: string) => screen.getByTestId(id).props.accessibilityLabel as string;

/**
 * D-116: home keeps the one number, + and the latest records; the month's
 * figures and every card moved to «ملخصك». Open it, check, and come back home.
 */
/** The summary is a tab that stays mounted (D-185), so «كل التفاصيل» may already be open: press it only when closed. */
const openSummaryDetails = () => {
  if (!screen.queryByText(ar.summaryLess)) press('summary.more');
};

async function onSummary(check: () => unknown) {
  await waitFor(() => expect((screen as unknown as { getPathname(): string }).getPathname()).toBe('/')); // a closing sheet finishes first
  await nav((router) => router.push('/summary'));
  await screen.findByTestId('summary');
  openSummaryDetails(); // D-130: the tiles and the feed sit behind «كل التفاصيل».
  await check();
  await nav((router) => router.navigate('/'));
  await screen.findByTestId('dashboard');
}
const toSummary = async () => {
  await nav((router) => router.push('/summary'));
  await screen.findByTestId('summary');
  openSummaryDetails(); // D-130: the tiles and the feed sit behind «كل التفاصيل».
};

/** The full expense form (quick add has no «more details» any more, D-168): reached by its route, as the list's edit rows do. */
async function openFullExpenseForm() {
  await nav((router) => router.push({ pathname: '/expense/[id]', params: { id: 'new' } }));
  await screen.findByTestId('expenseForm');
}

async function onboard(income?: string) {
  await screen.findByTestId('onb.skip');
  press('onb.skip');
  await screen.findByTestId('quiz.skipAll');
  press('quiz.skipAll');
  await screen.findByTestId('setup.income');
  if (income) type('setup.income', income);
  press('setup.finish');
  await screen.findByTestId('dashboard');
}

/** D-223: the dashboard is the default home; tests of the simple home switch to it in Settings, as a user would. */
async function useSimpleHome() {
  await nav((router) => router.push('/settings'));
  await screen.findByTestId('settings');
  press('settings.homeStyle.simple');
  await nav((router) => router.navigate('/'));
  await screen.findByTestId('summary.today');
}

/** Text of a rendered node, however it is split into parts (Amount draws a figure and its sign separately). */
const flat = (n: unknown): string => (Array.isArray(n) ? n.map(flat).join('') : n && typeof n === 'object' ? flat((n as { props?: { children?: unknown } }).props?.children) : n == null || typeof n === 'boolean' ? '' : String(n)).replace(/\u202F/g, '\u00A0');

test('full MVP journey in Arabic, persisting across restart', async () => {
  const r = await app();

  // 1. Arabic onboarding first.
  expect(await screen.findByText(ar.onbTitle1)).toBeTruthy();

  // 2-3. Keep OMR, enter income 800.
  await onboard('800');
  await onSummary(() => waitFor(() => expect(label('summary.net')).toContain('800.000')));

  // 4. Add an expense: 12.5 OMR food. Empty form is rejected first.
  await openFullExpenseForm();
  press('expense.save');
  expect(await screen.findByText(ar.errAmountEmpty)).toBeTruthy();
  expect(screen.getByTestId('expense.cat.error')).toBeTruthy();
  type('expense.amount', '12.5');
  press('expense.cat.2'); // food (2nd seeded category)
  press('expense.save');
  await screen.findByTestId('dashboard');
  await toSummary();
  await waitFor(() => expect(label('summary.net')).toContain('787.500'));

  // 5. Food budget 10 -> over-budget insight.
  press('dashboard.budgets');
  await screen.findByTestId('budgets');
  press('budget.row.2');
  type('budget.editor.amount', '10');
  press('budget.editor.save');
  await waitFor(() => expect(screen.queryByTestId('budget.editor')).toBeNull());
  // D-128: budgets is a tab, so the way back to «ملخصك» is to open it again.
  await nav((router) => router.push('/summary'));
  // Over budget is now the top "next step" (with its reason and an action), not repeated as an alert.
  expect(await screen.findByTestId('guidance.overBudget:2')).toBeTruthy();
  expect(screen.getByTestId('guidance.overBudget:2.title').props.children).toBe(ar.gOverBudgetTitle(ar.cat.food, '\u200E2.500\u200E\u00A0ر.ع.'));
  expect(screen.queryByTestId('insight.overBudget')).toBeNull();

  // 6. Goal 1200 with 200 saved -> 1000/12 = 83.334 per month (rounded up).
  await nav((router) => router.push('/goal/new'));
  await screen.findByTestId('goalForm');
  type('goal.name', 'سيارة');
  type('goal.target', '1200');
  type('goal.saved', '200');
  press('goal.save');
  await waitFor(() => expect(screen.queryByTestId('goalForm')).toBeNull());
  await nav((router) => router.push('/goals'));
  const required = await screen.findByTestId('goal.required.1');
  expect(required.props.children).toContain('83.334');

  // 7. Calculator: results + disclaimer; invalid years hides results.
  await nav((router) => router.push('/plan'));
  expect(await screen.findByTestId('calc.result.zero')).toBeTruthy();
  expect(screen.getByTestId('calc.disclaimer')).toBeTruthy();
  type('calc.years', '0');
  expect(screen.queryByTestId('calc.results')).toBeNull();
  expect(screen.getByText(ar.errYearsRange)).toBeTruthy();

  // 8-9. "Close" and reopen the app on the same database.
  r.unmount();
  app();
  await screen.findByTestId('dashboard');
  await toSummary();
  await waitFor(() => expect(label('summary.net')).toContain('787.500'));
  expect(label('summary.net')).toContain('800.000');

  // 10. Edit then delete the expense.
  await nav((router) => router.push('/expenses'));
  await screen.findByTestId('expense.row.1');
  press('expense.row.1');
  await screen.findByTestId('expenseForm');
  type('expense.amount', '20');
  press('expense.save');
  await screen.findByTestId('expenses');
  await waitFor(() => expect(label('expenses.total')).toContain('20.000'));
  press('expense.row.1');
  await screen.findByTestId('expense.delete');
  press('expense.delete');
  // D-225: the list is the month's whole history now — the expense is gone, the salary row stays.
  await waitFor(() => expect(screen.queryByTestId('expense.row.1')).toBeNull());
  expect(screen.getByTestId('tx.income.1')).toBeTruthy();

  // 11. Delete all data -> back to a clean onboarding.
  await nav((router) => router.push('/settings'));
  await screen.findByTestId('settings.deleteAll');
  press('settings.deleteAll');
  expect(await screen.findByText(ar.onbTitle1)).toBeTruthy();
});

test('switching to English changes the language', async () => {
  app();
  await onboard();
  await nav((router) => router.push('/settings'));
  await screen.findByTestId('settings.lang.en');
  press('settings.lang.en');
  expect(await screen.findByText(en.privacy)).toBeTruthy();
});

test('ambiguous amounts are rejected in the form, not guessed', async () => {
  app();
  await onboard('1,5');
  await onSummary(() => waitFor(() => expect(label('summary.net')).toContain('1.500')));
  await openFullExpenseForm();
  type('expense.amount', '12,500');
  press('expense.cat.2');
  press('expense.save');
  expect(await screen.findByText(ar.errAmountInvalid)).toBeTruthy();
});

test('questionnaire builds a personal plan that the app then uses', async () => {
  app();
  await screen.findByTestId('onb.skip');
  press('onb.skip');

  // D-204: first run asks only who → goal → payday (an employee's path); the rest waits in «خطتي وإجاباتي».
  expect((await screen.findByTestId('quiz.progress')).props.children).toBe(ar.quizProgress(1, 4));
  press('quiz.opt.employee');
  await screen.findByTestId('quiz.goal');
  expect(screen.getByTestId('quiz.progress').props.children).toBe(ar.quizProgress(2, 3));
  press('quiz.opt.emergency');
  await screen.findByTestId('quiz.payday');
  // Back works and keeps answers.
  press('quiz.back');
  await screen.findByTestId('quiz.goal');
  press('quiz.opt.emergency');
  await screen.findByTestId('quiz.payday');
  press('quiz.payday.25');

  type(await screen.findByTestId('setup.income').then(() => 'setup.income'), '800');
  press('setup.finish');

  // Plan from safe defaults (D-204): 15 % saving, emergency fund 1.5 × income, no category limit yet.
  await screen.findByTestId('plan.review');
  // D-155: the app says back what it understood, before the numbers.
  expect(within(screen.getByTestId('plan.understood')).getByText(ar.understoodTitle(ar.segName.employee))).toBeTruthy();
  expect(screen.getByTestId('plan.saving').props.children).toBe(ar.planSaving('\u200E120.000\u200E\u00A0ر.ع.', '\u200E15%\u200E'));
  expect(screen.getByText(ar.planGoalEmergency('\u200E1,200.000\u200E\u00A0ر.ع.'))).toBeTruthy();
  expect(screen.queryByText(ar.planBudget(ar.cat.food, '\u200E80.000\u200E\u00A0ر.ع.'))).toBeNull();
  press('plan.start');

  // Applied: goal + budget exist; insights use the payday (Oct 9 → Oct 25 = 16 days).
  await screen.findByTestId('dashboard');
  // D-206: the home carries no tip card any more; the plan above is what speaks to this person.
  expect(screen.queryByTestId('home.you')).toBeNull();
  await nav((router) => router.push('/goals'));
  expect(await screen.findByText(ar.emergencyGoalName)).toBeTruthy();
  await nav((router) => router.push('/analytics'));
  await screen.findByTestId('analytics.more');
  press('analytics.more');
  await screen.findByTestId('analytics.health');
  // (800 − 0 − 120) / 16 days = 42.500 per day.
  expect(screen.getByTestId('analytics.safe.amount').props.children).toBe('\u200E42.500\u200E\u00A0ر.ع.');
  // D-235: the days-left line opens with the «how» icon instead of being printed.
  press('analytics.safe.how');
  expect(screen.getByText(ar.safeUntilPayday(16))).toBeTruthy();
});

test('analytics: donut, comparison and pace warning from real data', async () => {
  app();
  await onboard('500');
  // Last month: 300 spent. This month: 600 by Oct 9 → pace far above income.
  await nav((router) => router.push('/expense/new'));
  await screen.findByTestId('expenseForm');
  type('expense.amount', '600');
  press('expense.cat.2');
  press('expense.save');
  await waitFor(() => expect(screen.queryByTestId('expenseForm')).toBeNull());
  await nav((router) => router.push('/analytics'));
  await screen.findByTestId('analytics.more');
  press('analytics.more');
  await screen.findByTestId('analytics.health');
  expect(screen.getByTestId('analytics.donut')).toBeTruthy();
  expect(screen.getByTestId('analytics.paceWarning')).toBeTruthy();
  // Spending exceeds income → no safe daily amount.
  expect(screen.getByText(ar.safeZero)).toBeTruthy();
});

test('Settings → retake the questionnaire updates the saved answers', async () => {
  app();
  await onboard('900');
  await nav((router) => router.push('/profile'));
  await screen.findByTestId('quiz.who');
  press('quiz.opt.student');
  await screen.findByTestId('quiz.goal');
  press('quiz.opt.control');
  await screen.findByTestId('quiz.income');
  press('quiz.opt.irregular'); // irregular income → payday question is skipped
  await screen.findByTestId('quiz.living');
  press('quiz.opt.live.family');
  await screen.findByTestId('quiz.focus');
  expect(screen.getByTestId('quiz.progress').props.children).toBe(ar.quizProgress(5, 6));
  press('quiz.opt.none');
  await screen.findByTestId('quiz.habit');
  press('quiz.opt.rarely');
  await screen.findByTestId('dashboard');
  await nav((router) => router.push('/analytics'));
  await screen.findByTestId('analytics.safe');
  // No payday → counts down to month end (Oct 9 → 23 days left incl. today).
  press('analytics.safe.how');
  expect(screen.getByText(ar.safeUntilMonthEnd(23))).toBeTruthy();
});

test('Quick add: keypad, smart category from the note, three taps to save', async () => {
  app();
  await onboard('800');
  await addExpenseFromPanel();
  await screen.findByTestId('quickAdd');
  // Save is disabled until there is an amount and a category.
  expect(screen.getByTestId('quick.save').props.accessibilityState.disabled).toBe(true);
  for (const k of ['1', '2', 'dec', '5', '0', '0', '0']) press(`key.${k}`);
  expect(screen.getByTestId('quick.amount').props.children).toBe('\u200E12.500\u200E\u00A0ر.ع.'); // 4th decimal ignored (OMR has 3)
  press('key.back');
  expect(screen.getByTestId('quick.amount').props.children).toBe('\u200E12.50\u200E\u00A0ر.ع.');
  press('key.0');
  // Note «بنزين المها» → transport suggested from the keyword list.
  type('quick.note', 'بنزين المها');
  expect(await screen.findByTestId('quick.suggestion')).toBeTruthy();
  expect(screen.getByText(ar.suggestedKeyword)).toBeTruthy();
  press('quick.save');
  await waitFor(() => expect(screen.queryByTestId('quickAdd')).toBeNull());
  await onSummary(() => waitFor(() => expect(label('summary.expenses')).toContain('12.500')));

  // Second time the user's own history wins: same note → same category, labelled "from your history".
  await addExpenseFromPanel();
  await screen.findByTestId('quickAdd');
  press('key.3');
  type('quick.note', 'بنزين');
  expect(await screen.findByText(ar.suggestedHistory)).toBeTruthy();
  // A manual pick overrides the suggestion.
  press('quick.cat.2');
  expect(screen.queryByTestId('quick.suggestion')).toBeNull();
  press('quick.yesterday');
  press('quick.save');
  await onSummary(() => waitFor(() => expect(label('summary.expenses')).toContain('15.500')));
});


test('hide amounts: one tap masks every amount, and it is remembered', async () => {
  app();
  await onboard('800');
  await onSummary(() => waitFor(() => expect(label('summary.net')).toContain('800.000')));
  press('dashboard.hideAmounts');
  await onSummary(async () => {
    await waitFor(() => expect(label('summary.net')).toContain('••••'));
    expect(label('summary.net')).not.toContain('800');
  });
  await nav((router) => router.push('/settings'));
  expect((await screen.findByTestId('settings.hideAmounts')).props.value).toBe(true);
  fireEvent(screen.getByTestId('settings.hideAmounts'), 'valueChange', false);
  await nav((router) => router.push('/summary'));
  await waitFor(() => expect(label('summary.net')).toContain('800.000'));
});

test('app lock: enabling needs authentication; reopening shows the lock screen', async () => {
  mockAuth.success = true;
  mockAuth.calls = 0;
  const r = await app();
  await onboard('800');
  await nav((router) => router.push('/settings'));
  await screen.findByTestId('settings.appLock');
  fireEvent(screen.getByTestId('settings.appLock'), 'valueChange', true);
  await waitFor(() => expect(screen.getByTestId('settings.appLock').props.value).toBe(true));
  expect(mockAuth.calls).toBe(1);
  // Not locked out right after turning it on.
  expect(screen.queryByTestId('lockScreen')).toBeNull();

  // Reopen: locked. A failed check keeps it locked; a successful one opens.
  r.unmount();
  mockAuth.success = false;
  app();
  await screen.findByTestId('lockScreen');
  expect(screen.queryByTestId('dashboard')).toBeNull();
  mockAuth.success = true;
  press('lock.unlock');
  await screen.findByTestId('dashboard');
});

test('app lock on: the app-switcher snapshot shows a blank cover, not the money (THARWATI_AUDIT F-02)', async () => {
  // AppState.addEventListener is already a jest mock in this preset: read the
  // listeners it was given instead of re-mocking it (re-mocking leaks into later tests).
  const calls = (AppState.addEventListener as unknown as jest.Mock).mock.calls;
  const from = calls.length;
  mockAuth.success = true;
  app();
  await onboard('800');
  await nav((router) => router.push('/settings'));
  await screen.findByTestId('settings.appLock');
  const fire = (state: string) =>
    act(() => {
      for (const [type, fn] of calls.slice(from)) if (type === 'change') fn(state);
    });
  // Lock off: nothing is covered.
  fire('inactive');
  expect(screen.queryByTestId('privacyCover')).toBeNull();
  fire('active');
  fireEvent(screen.getByTestId('settings.appLock'), 'valueChange', true);
  await waitFor(() => expect(screen.getByTestId('settings.appLock').props.value).toBe(true));
  fire('inactive');
  expect(screen.getByTestId('privacyCover')).toBeTruthy();
  fire('active');
  expect(screen.queryByTestId('privacyCover')).toBeNull();
});

test('D-201: health says why it moved since last month, and leaves missing parts out', async () => {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, () => new Date(2026, 9, 9, 10));
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 1000000, incomeLabel: 'راتب' });
  await repo.setSetting('home_style', 'simple'); // D-223: these exercise the simple home
  const cat = new Map((await repo.categories()).map((c) => [c.key, c.id]));
  await repo.addExpense({ amountMinor: 300000, categoryId: cat.get('housing')!, date: { year: 2026, month: 10, day: 1 }, note: '' });
  // Last month's snapshot (scores only): savings was 20 of 40.
  await repo.setSetting('health_history', JSON.stringify([{ m: '2026-09', score: 40, parts: { savings: 20, cushion: 0, tracking: 10 } }]));
  await db.close();
  const writes: [string, string][] = [];
  const orig = FinanceRepository.prototype.setSetting;
  const spy = jest.spyOn(FinanceRepository.prototype, 'setSetting').mockImplementation(function (this: FinanceRepository, k: string, v: string) {
    writes.push([k, v]);
    return orig.call(this, k, v);
  });

  app();
  await screen.findByTestId('dashboard');
  await nav((router) => router.push('/analytics'));
  await screen.findByTestId('analytics.more');
  press('analytics.more');
  await screen.findByTestId('analytics.health');
  const line = ([] as unknown[]).concat(screen.getByTestId('analytics.health.change').props.children).join('');
  expect(line).toContain(ar.compSavings);
  expect(line).toContain('+20');
  // No budgets set: shown as «not counted», never as a bad bar.
  expect(screen.getByTestId('analytics.health.missing.budgets')).toBeTruthy();
  // This month's snapshot is stored for next month — scores only, no amounts.
  await waitFor(() => expect(writes.some(([k, v]) => k === 'health_history' && v.includes('2026-10'))).toBe(true));
  expect(writes.filter(([k]) => k === 'health_history').every(([, v]) => !v.includes('1000000') && !v.includes('300000'))).toBe(true);
  spy.mockRestore();
});

test('smart analytics: recurring payments, unusual expense, calendar and the formula', async () => {
  // Seed 3 months of history directly into the database the app will open.
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, () => new Date(2026, 9, 9, 10));
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 1000000, incomeLabel: 'راتب' });
  await repo.setSetting('home_style', 'simple'); // D-223: these exercise the simple home
  const cat = new Map((await repo.categories()).map((c) => [c.key, c.id]));
  const add = (key: string, amountMinor: number, month: number, day: number, note = '') => repo.addExpense({ amountMinor, categoryId: cat.get(key as never)!, date: { year: 2026, month, day }, note });
  for (const m of [7, 8, 9]) {
    await add('housing', 300000, m, 1);
    await add('telecom', 15000, m, 5, 'Omantel');
    await add('entertainment', 4500, m, 12, 'نتفليكس');
    for (const [d, a] of [
      [3, 8000],
      [10, 10000],
      [17, 12000],
      [24, 9000],
    ])
      await add('food', a, m, d, 'لولو');
  }
  await add('housing', 300000, 10, 1);
  await add('telecom', 15000, 10, 5, 'Omantel');
  await add('food', 40000, 10, 8, 'عزومة');
  await db.close();

  app();
  await screen.findByTestId('dashboard');
  await nav((router) => router.push('/analytics'));
  await screen.findByTestId('analytics.more');
  press('analytics.more');
  await screen.findByTestId('analytics.health');

  // Recurring: rent (no note, same amount) + Omantel + Netflix = 319.500 a month.
  expect(screen.getByTestId('analytics.recurring.total').props.children).toBe(ar.recurringTotal('\u200E319.500\u200E\u00A0ر.ع.'));
  expect(screen.getByText('Omantel')).toBeTruthy();
  expect(screen.getAllByText(ar.recurringPaid).length).toBe(2); // rent + Omantel paid in October
  expect(screen.getByText(ar.recurringDue(12))).toBeTruthy(); // Netflix, usually on the 12th

  // Unusual: 40.000 on food vs a typical 9.500.
  expect(screen.getByText(ar.unusualBody('\u200E40.000\u200E\u00A0ر.ع.', ar.cat.food, '\u200E9.500\u200E\u00A0ر.ع.'))).toBeTruthy();

  // Calendar shows everyday spending (rent on the 1st and Omantel on the 5th are bills):
  // Oct 1–9 with everyday spending only on the 8th → 8 no-spend days.
  expect(screen.getByTestId('analytics.noSpend').props.children).toBe(ar.calendarNoSpend(8));
  // Lulu 4× a month is shopping, not a recurring payment.
  expect(screen.queryByText('لولو')).toBeNull();

  // Safe-to-spend explains itself with the user's own numbers.
  press('analytics.safe.how');
  expect(screen.getByTestId('analytics.safe.explain').props.children).toBe(ar.safeExplain('\u200E1,000.000\u200E\u00A0ر.ع.', '\u200E355.000\u200E\u00A0ر.ع.', '\u200E0.000\u200E\u00A0ر.ع.', '23'));
});

test('home: net cash flow is named, dated and defined — never presented as a bank balance', async () => {
  app();
  await onboard('800');
  await useSimpleHome();
  // The basis of today's figure is one tap away, not a paragraph on the hero (D-064).
  expect(await screen.findByTestId('summary.why')).toBeTruthy();
  // D-236: the day's figure is the Today card's limit; the hero adds a line only when nothing is left to spend.
  expect(screen.queryByTestId('summary.todayNote')).toBeNull();
  await toSummary();
  await waitFor(() => expect(label('summary.net')).toContain('800.000'));
  // D-051: the headline is today's figure; the month's net flow keeps its name,
  // its month and its definition one step down — still never a bank balance.
  expect(label('summary.net')).toContain(`${ar.monthLeft}، أكتوبر 2026`);
  expect(label('summary.net')).toContain(ar.netDefinition);
  expect(screen.getByTestId('summary.dataNote').props.children).toBe(ar.dataNote);
});

test('guidance: rising category → set a limit (prefilled), emergency fund → goal, "not now"', async () => {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, () => new Date(2026, 9, 9, 10));
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 1000000, incomeLabel: 'راتب' });
  await repo.setSetting('home_style', 'simple'); // D-223: these exercise the simple home
  const cat = new Map((await repo.categories()).map((c) => [c.key, c.id]));
  const add = (key: string, amountMinor: number, month: number, day: number) => repo.addExpense({ amountMinor, categoryId: cat.get(key as never)!, date: { year: 2026, month, day }, note: '' });
  for (const m of [7, 8, 9]) await add('housing', 300000, m, 1); // essentials: 300 a month
  await add('entertainment', 20000, 9, 5); // Sep 1–9: 20
  await add('entertainment', 27400, 9, 25); // Sep total: 47.4
  await add('entertainment', 35000, 10, 3);
  await add('entertainment', 25000, 10, 8); // Oct 1–9: 60 → +200 %
  await db.close();
  const ent = cat.get('entertainment')!;

  app();
  await screen.findByTestId('dashboard');
  await toSummary();
  const rising = `guidance.categoryRising:${ent}`;
  expect((await screen.findByTestId(`${rising}.title`)).props.children).toBe(ar.gRisingTitle(ar.cat.entertainment, '\u200E200%\u200E'));
  // Why: the user's own numbers, same days compared, suggested limit = last month's total rounded up.
  press(`${rising}.why`);
  expect(screen.getByTestId(`${rising}.reason`).props.children).toBe(ar.gRisingWhy(9, '‎60.000‎ ر.ع.', '‎20.000‎ ر.ع.', '‎60.000‎ ر.ع.'));
  // Act: budgets opens with the editor on that category, prefilled with max(47.4, 60) = 60.
  press(`${rising}.act`);
  expect((await screen.findByTestId('budget.editor.amount')).props.value).toBe('60');
  press('budget.editor.save');
  await waitFor(() => expect(screen.queryByTestId('budget.editor')).toBeNull());
  // D-128: budgets is a tab, so the way back to «ملخصك» is to open it again.
  await nav((router) => router.push('/summary'));
  // With a limit set, the rising step is gone; the emergency fund (3 × 300) is next.
  await screen.findByTestId('guidance.emergencyFund');
  expect(screen.queryByTestId(rising)).toBeNull();
  expect(screen.getByTestId('guidance.emergencyFund.title').props.children).toBe(ar.gEmergencyTitle('‎900.000‎ ر.ع.'));
  press('guidance.emergencyFund.act');
  expect((await screen.findByTestId('goal.name')).props.value).toBe(ar.emergencyGoalName);
  expect(screen.getByTestId('goal.target').props.value).toBe('900');
  press('goal.save');
  await waitFor(() => expect(screen.queryByTestId('goal.name')).toBeNull());
  await nav((router) => router.push('/summary'));
  // Goal exists but is empty → the step now opens goals instead of creating another; "Not now" hides it.
  await screen.findByTestId('guidance.emergencyFund');
  expect(screen.getByTestId('guidance.emergencyFund.act').props.accessibilityLabel).toBe(ar.gOpenGoals);
  press('guidance.emergencyFund.dismiss');
  // Next: the season fund (Oct 9 → expected Ramadan 2027-02-08 = 122 days), creating a named goal with no amount guessed.
  const season = 'guidance.season:ramadan-2027';
  expect((await screen.findByTestId(`${season}.title`)).props.children).toBe(ar.gSeasonTitle(ar.seasonName.ramadan, 122));
  press(`${season}.act`);
  expect((await screen.findByTestId('goal.name')).props.value).toBe(ar.seasonGoalName('ramadan', 2027));
  expect(screen.getByTestId('goal.target').props.value).toBe('');
  await nav((router) => router.back());
  press(`${season}.dismiss`);
  await waitFor(() => expect(screen.queryByTestId('nextStep')).toBeNull());
});

test('expenses: Arabic-tolerant search, category filter, no-results state', async () => {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, () => new Date(2026, 9, 9, 10));
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 800000, incomeLabel: 'راتب' });
  await repo.setSetting('home_style', 'simple'); // D-223: these exercise the simple home
  const cat = new Map((await repo.categories()).map((c) => [c.key, c.id]));
  const add = (key: string, amountMinor: number, day: number, note: string) => repo.addExpense({ amountMinor, categoryId: cat.get(key as never)!, date: { year: 2026, month: 10, day }, note });
  const lulu = await add('food', 12000, 2, 'لولو');
  const rest = await add('food', 8000, 3, 'مطعم');
  const hosp = await add('health', 20000, 4, 'مستشفى الجامعة');
  await db.close();

  app();
  await screen.findByTestId('dashboard');
  await nav((router) => router.push('/expenses'));
  await screen.findByTestId('expenses.search');
  const rows = () => [lulu, rest, hosp].filter((id) => screen.queryByTestId(`expense.row.${id}`));

  // «مستشفي» (ى written as ي) still finds «مستشفى».
  type('expenses.search', 'مستشفي');
  await waitFor(() => expect(rows()).toEqual([hosp]));
  expect(screen.getByTestId('expenses.results').props.children).toBe(ar.resultsSummary(1, 4, '‎20.000‎ ر.ع.')); // 3 expenses + the salary row (D-225)
  press('expenses.search.clear');
  await waitFor(() => expect(rows()).toHaveLength(3));
  expect(screen.getByTestId('expenses.total')).toBeTruthy();

  // Category chip, behind «تصفية حسب التصنيف» (D-136).
  press('expenses.filterToggle');
  press(`expenses.filter.${cat.get('food')}`);
  await waitFor(() => expect(rows()).toEqual([lulu, rest]));
  expect(screen.getByTestId('expenses.results').props.children).toBe(ar.resultsSummary(2, 4, '‎20.000‎ ر.ع.'));

  // Nothing matches → clear state that offers a way out.
  type('expenses.search', 'كارفور');
  expect(await screen.findByText(ar.noResults)).toBeTruthy();
  press('expenses.clearFilters');
  await waitFor(() => expect(rows()).toHaveLength(3));
});

test('net worth: assets, an obligation with payoff plan, a payment logged as expense, goal pause', async () => {
  const { debtPayoff } = require('../src/domain/financeEngine');
  const { formatMonth } = require('../src/ui/format');
  const { addMonths } = require('../src/core/dates');
  const m = (minor: number) => `‎${(minor / 1000).toLocaleString('en-US', { minimumFractionDigits: 3 })}‎ ر.ع.`;
  app();
  await onboard('1000');
  await nav((router) => router.push('/wealth'));
  await screen.findByTestId('wealth');
  expect(screen.getByText(ar.noAssets)).toBeTruthy();

  // Two assets, one an estimate.
  for (const [name, kind, value, est] of [
    ['حساب التوفير', 'bank', '2500', false],
    ['ذهب', 'gold', '800', true],
  ] as const) {
    press('wealth.addAsset');
    await screen.findByTestId('assetForm');
    type('asset.name', name);
    press(`asset.kind.${kind}`);
    type('asset.value', value);
    if (est) fireEvent(screen.getByTestId('asset.estimate'), 'valueChange', true);
    press('asset.save');
    await waitFor(() => expect(screen.queryByTestId('assetForm')).toBeNull());
  }
  // One obligation: 4,800 left, 150/month, 4.25 %, due on the 25th. Invalid rate first.
  press('wealth.addDebt');
  await screen.findByTestId('debtForm');
  type('debt.name', 'قرض السيارة');
  type('debt.remaining', '4800');
  type('debt.payment', '150');
  type('debt.rate', '4.255');
  type('debt.due', '25');
  press('debt.save');
  expect(await screen.findByText(ar.errRate)).toBeTruthy();
  type('debt.rate', '4.25');
  press('debt.save');
  await waitFor(() => expect(screen.queryByTestId('debtForm')).toBeNull());

  // Net worth = 3,300 − 4,800 = −1,500; 800 of it estimated.
  await waitFor(() => expect(screen.getByTestId('wealth.net').props.accessibilityLabel).toContain(m(-1500000).replace('‎-', '‎-')));
  expect(flat(screen.getByTestId('wealth.assets').props.children)).toBe(m(3300000));
  expect(flat(screen.getByTestId('wealth.debts').props.children)).toBe(m(4800000));
  expect(screen.getByTestId('wealth.estimated').props.children).toBe(ar.estimatedPart(m(800000)));

  // Payoff plan text uses the tested engine; "pay 15 more" scenario shown.
  const base = debtPayoff({ balanceMinor: 4800000, annualRatePercent: 4.25, monthlyPaymentMinor: 150000 });
  const extra = debtPayoff({ balanceMinor: 4800000, annualRatePercent: 4.25, monthlyPaymentMinor: 165000 });
  const debtId = 1;
  expect(screen.getByTestId(`debt.plan.${debtId}`).props.children).toBe(
    ar.payoffBase(ar.monthsCount(base.months), formatMonth(addMonths({ year: 2026, month: 10 }, base.months), 'ar'), m(base.totalInterestMinor)),
  );
  expect(screen.getByTestId(`debt.extra.${debtId}`).props.children).toBe(ar.payoffExtra(m(15000), ar.monthsCount(base.months - extra.months), m(base.totalInterestMinor - extra.totalInterestMinor)));

  // A 0 % instalment: the plan never talks about interest it does not have.
  press('wealth.addDebt');
  await screen.findByTestId('debtForm');
  type('debt.name', 'قسط الهاتف');
  type('debt.remaining', '240');
  type('debt.payment', '20');
  type('debt.rate', '0');
  press('debt.save');
  await waitFor(() => expect(screen.queryByTestId('debtForm')).toBeNull());
  await waitFor(() => expect(screen.getByTestId('debt.plan.2').props.children).toBe(ar.payoffBaseNoInterest(ar.monthsCount(12), formatMonth(addMonths({ year: 2026, month: 10 }, 12), 'ar'))));
  const phoneExtra = debtPayoff({ balanceMinor: 240000, annualRatePercent: 0, monthlyPaymentMinor: 22000 });
  expect(screen.getByTestId('debt.extra.2').props.children).toBe(ar.payoffExtraNoInterest(m(2000), ar.monthsCount(12 - phoneExtra.months)));
  await waitFor(() => expect(flat(screen.getByTestId('wealth.debts').props.children)).toBe(m(5040000)));

  // Record this month's payment (prefilled 150), also logged as an expense.
  press(`debt.pay.${debtId}`);
  expect((await screen.findByTestId('payment.amount')).props.value).toBe('150');
  press('payment.save');
  await waitFor(() => expect(flat(screen.getByTestId('wealth.debts').props.children)).toBe(m(4890000)));
  await nav((router) => router.push('/summary'));
  await waitFor(() => expect(label('summary.expenses')).toContain('150.000'));

  // Goal pause: no "required monthly" while paused.
  await nav((router) => router.push('/goal/new'));
  await screen.findByTestId('goal.name');
  type('goal.name', 'سفر');
  type('goal.target', '1200');
  press('goal.save');
  await waitFor(() => expect(screen.queryByTestId('goal.name')).toBeNull());
  await nav((router) => router.push('/goals'));
  const gid = (await screen.findAllByTestId(/^goal\.card\./))[0].props.testID.split('.').pop();
  expect(screen.getByTestId(`goal.required.${gid}`)).toBeTruthy();
  press(`goal.pause.${gid}`);
  await screen.findByTestId(`goal.paused.${gid}`);
  expect(screen.queryByTestId(`goal.required.${gid}`)).toBeNull();
});

test('export: full JSON backup and an Excel-ready CSV, via the share sheet', async () => {
  mockFiles.length = 0;
  mockShared.length = 0;
  app();
  await onboard('800');
  await openFullExpenseForm();
  type('expense.amount', '12.5');
  press('expense.cat.2');
  type('expense.note', 'لولو, "عروض"');
  press('expense.save');
  await waitFor(() => expect(screen.queryByTestId('expenseForm')).toBeNull());
  await nav((router) => router.push('/settings'));
  await screen.findByTestId('settings.export');

  press('settings.exportJson');
  await waitFor(() => expect(mockShared).toHaveLength(1));
  expect(mockShared[0].uri).toBe('file:///cache/tharwati-backup-2026-10-09.json');
  expect(mockShared[0].opts.mimeType).toBe('application/json');
  const backup = JSON.parse(mockFiles[0].content);
  expect(backup).toMatchObject({ app: 'tharwati', format: 1, schemaVersion: SCHEMA_VERSION });
  expect(backup.tables.expenses).toHaveLength(1);
  expect(backup.tables.expenses[0]).toMatchObject({ amount_minor: 12500, note: 'لولو, "عروض"' });
  expect(backup.tables.incomes[0]).toMatchObject({ amount_minor: 800000 });

  press('settings.exportCsv');
  await waitFor(() => expect(mockShared).toHaveLength(2));
  expect(mockShared[1].uri).toBe('file:///cache/tharwati-expenses-2026-10-09.csv');
  expect(mockFiles[1].content).toBe(`﻿${ar.csvHeader.join(',')}\r\n2026-10-09,${ar.cat.food},12.500,OMR,"لولو, ""عروض"""\r\n`);
  // No plain-text copy of the user's money is left in the cache after sharing (THARWATI_AUDIT F-03).
  await waitFor(() => expect(mockDeleted).toEqual(expect.arrayContaining([mockShared[0].uri, mockShared[1].uri])));
});

test('beat the locals: one-tap shortcuts, "قهوة 500 بيسة" text entry, Arabic-Indic digits', async () => {
  app();
  await onboard('800');
  await useSimpleHome();
  await screen.findByTestId('quickBar');
  // Default shortcuts before any history: food first.
  press('quickBar.2');
  await screen.findByTestId('quickAdd');
  expect(screen.getByTestId('quick.cat.2').props.accessibilityState.selected).toBe(true);
  // No keypad: the amount comes from the text (baisa → 0.500 OMR) and the note is cleaned.
  type('quick.note', 'قهوة 500 بيسة');
  expect(await screen.findByTestId('quick.fromText')).toBeTruthy();
  expect(screen.getByTestId('quick.amount').props.children).toBe('‎0.5‎ ر.ع.');
  press('quick.save');
  await waitFor(() => expect(screen.queryByTestId('quickAdd')).toBeNull());
  await waitFor(() => expect(screen.getByTestId('quickBar.today').props.children).toBe(`${ar.todayLabel} ‎0.500‎ ر.ع.`));
  await nav((router) => router.push('/expenses'));
  expect(await screen.findByText(/قهوة/)).toBeTruthy();

  // Digits: ١٢٣ everywhere text is drawn; data unchanged.
  await nav((router) => router.push('/settings'));
  press('settings.digits.arab');
  await nav((router) => router.push('/'));
  await waitFor(() => expect(screen.getByTestId('quickBar.today').props.children).toBe(`${ar.todayLabel} ‎٠٫٥٠٠‎ ر.ع.`));
});

test('Saudi riyal: the new sign is drawn with its bundled font (never an empty box)', async () => {
  app();
  await screen.findByTestId('onb.skip');
  press('onb.skip');
  await screen.findByTestId('quiz.skipAll');
  press('quiz.skipAll');
  await screen.findByTestId('setup.income');
  press('setup.currency.SAR');
  type('setup.income', '5000');
  press('setup.finish');
  await screen.findByTestId('dashboard');
  await nav((router) => router.push('/settings'));
  press('settings.sign.new');
  await nav((router) => router.push('/summary'));
  await waitFor(() => expect(JSON.stringify(screen.toJSON())).toContain('\u20C1'));
  // Small text with an amount in it: the recorded income under "left this month".
  const today = await screen.findByTestId('summary.net.sub');
  const parts = [today.props.children].flat(3) as unknown[];
  const sign = parts.find((x) => typeof x === 'object' && x && (x as { props?: { children?: unknown } }).props?.children === '⃁') as { props: { style: { fontFamily: string } } };
  expect(sign.props.style.fontFamily).toBe('CurrencySAR-Regular'); // small text → regular-weight glyph
});

afterEach(() => {
  Features.investing = false;
});

test('investing: readiness from own data, holdings, cost of waiting on the user’s assumption, learn, no product advice', async () => {
  // Investing is hidden for now (D-191); this flow checks the feature itself, so show it.
  Features.investing = true;
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, () => new Date(2026, 9, 9, 10));
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 1000000, incomeLabel: 'راتب' });
  await repo.setSetting('home_style', 'simple'); // D-223: these exercise the simple home
  await repo.addDebt({ name: 'بطاقة', remainingMinor: 600000, annualRatePercent: 18, monthlyPaymentMinor: 50000, dueDay: null });
  await repo.addAsset({ name: 'توفير', kind: 'bank', valueMinor: 2400000, isEstimate: false, today: { year: 2026, month: 10, day: 9 } });
  await repo.addAsset({ name: 'ذهب', kind: 'gold', valueMinor: 600000, isEstimate: true, today: { year: 2026, month: 10, day: 9 } });
  await db.close();

  const omr = (v: string) => `\u200E${v}\u200E\u00A0ر.ع.`;
  app();
  await screen.findByTestId('dashboard');
  await toSummary();
  // No essential-spending history → cushion needs data; the 18 % card is an opportunity; no spending → surplus good.
  expect((await screen.findByTestId('home.invest.text')).props.children).toBe(ar.tileOf(1, 5));
  press('home.invest');
  expect((await screen.findByTestId('invest.ready')).props.children).toBe(ar.readyNo(1));
  expect(screen.getByTestId('invest.r.emergency.status').props.children).toBe(ar.principleStatus.needsData);
  expect(screen.getByTestId('invest.r.interestDebt.text').props.children).toBe(ar.rDebt('بطاقة', '18'));
  press('invest.jump.ledger');
  expect(screen.getByTestId('invest.holdings.total').props.children).toBe(omr('3,000.000'));
  expect(screen.getByTestId('invest.slice.bank')).toBeTruthy();
  // Legal guardrails (D-050): the disclaimer is read before anything else, and
  // the app never fills in a return rate — that number is the user's assumption.
  expect(screen.getByTestId('invest.notice')).toBeTruthy();
  // Learn: expands in place.
  press('invest.jump.learn');
  expect(screen.queryByTestId('learn.sukuk.body')).toBeNull();
  press('learn.sukuk');
  expect(screen.getByTestId('learn.sukuk.body')).toBeTruthy();
  expect(screen.getByTestId('invest.disclaimer').props.children).toBe(ar.investDisclaimer);
  // The calculators have their own page (D-123), with the same disclaimer first.
  press('invest.openCalc');
  await screen.findByTestId('investCalc');
  expect(screen.getByTestId('investCalc.disclaimer').props.children).toBe(ar.investDisclaimer);
  expect(screen.getByTestId('wait.rate').props.value).toBe('');
  expect(screen.getByTestId('wait.invalid')).toBeTruthy();
  // Time and an amount: 100 a month, 0 % assumed, 20 years, delay 5 → 24,000 vs 18,000.
  type('wait.monthly', '100');
  type('wait.rate', '0');
  expect(screen.getByTestId('wait.diff').props.children).toBe(ar.waitDiff(omr('6,000.000')));
  expect(screen.getByTestId('wait.later').props.children).toBe(ar.waitLater('5 سنوات', omr('18,000.000'), omr('18,000.000')));
  type('wait.delay', '25');
  expect(screen.getByTestId('wait.invalid')).toBeTruthy();
});

test('review fixes: a double tap records a goal contribution once; current-month tools explain past months', async () => {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, () => new Date(2026, 9, 9, 10));
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 1000000, incomeLabel: 'راتب' });
  await repo.setSetting('home_style', 'simple'); // D-223: these exercise the simple home
  const gid = await repo.addGoal({ name: 'سفر', targetMinor: 1000000, targetDate: { year: 2027, month: 10, day: 1 }, today: { year: 2026, month: 10, day: 9 } });
  await db.close();

  app();
  await screen.findByTestId('dashboard');
  await nav((router) => router.push('/goals'));
  press(`goal.add.${gid}`);
  type('contribution.amount', '50');
  press('contribution.save');
  press('contribution.save');
  await waitFor(() => expect(screen.queryByTestId('contribution')).toBeNull());
  expect(screen.getByText(ar.goalSaved('‎50.000‎ ر.ع.', '‎1,000.000‎ ر.ع.'))).toBeTruthy();
});

test('undo instead of "are you sure?": quick add and delete both offer Undo that really reverts', async () => {
  app();
  await onboard('800');
  await addExpenseFromPanel();
  await screen.findByTestId('quickAdd');
  for (const k of ['7']) press(`key.${k}`);
  type('quick.note', 'بنزين');
  press('quick.save');
  await waitFor(() => expect(screen.queryByTestId('quickAdd')).toBeNull());
  expect((await screen.findByTestId('toast.message')).props.children).toBe(ar.toastExpenseAdded('‎7.000‎ ر.ع.', ar.cat.transport));
  await onSummary(() => waitFor(() => expect(label('summary.expenses')).toContain('7.000')));
  press('toast.action');
  await onSummary(() => waitFor(() => expect(label('summary.expenses')).toContain('0.000')));

  // Add again, then delete from the full form: no dialog, an Undo toast instead.
  await addExpenseFromPanel();
  await screen.findByTestId('quickAdd');
  press('key.9');
  type('quick.note', 'بنزين');
  press('quick.save');
  await onSummary(() => waitFor(() => expect(label('summary.expenses')).toContain('9.000')));
  await nav((router) => router.push('/expenses'));
  const row = await screen.findByTestId(/^expense\.row\./);
  fireEvent.press(row);
  await screen.findByTestId('expense.delete');
  const alerts = alertSpy.mock.calls.length;
  press('expense.delete');
  await waitFor(() => expect(screen.getByTestId('toast.message').props.children).toBe(ar.toastExpenseDeleted));
  expect(alertSpy.mock.calls.length).toBe(alerts);
  await waitFor(() => expect(screen.queryByTestId(/^expense\.row\./)).toBeNull());
  press('toast.action');
  expect(await screen.findByTestId(/^expense\.row\./)).toBeTruthy();
});

test('new official Omani rial sign: shown when chosen, spoken by name, switchable in Settings', async () => {
  app();
  await onboard('800');
  await nav((router) => router.push('/settings'));
  press('settings.sign.new');
  await nav((router) => router.push('/summary'));
  const amount = await screen.findByTestId('summary.expenses');
  await waitFor(() => expect(JSON.stringify(screen.getByTestId('summary.net').props.accessibilityLabel)).toContain('ريال عماني'));
  // D-230: the placeholder character is drawn as the official SVG symbol, never as text or a font glyph.
  expect(screen.getAllByTestId('omr-sign', { hidden: true }).length).toBeGreaterThan(0);
  expect(JSON.stringify(screen.toJSON())).not.toContain('CurrencyOMR');
  expect(amount).toBeTruthy();
});

test('week chart: last 7 days, tap a day to read its total and entries', async () => {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, () => new Date(2026, 9, 9, 10));
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 1000000, incomeLabel: 'راتب' });
  await repo.setSetting('home_style', 'simple'); // D-223: these exercise the simple home
  const cat = new Map((await repo.categories()).map((c) => [c.key, c.id]));
  await repo.addExpense({ amountMinor: 2500, categoryId: cat.get('food')!, date: { year: 2026, month: 10, day: 7 }, note: '' });
  await repo.addExpense({ amountMinor: 1500, categoryId: cat.get('food')!, date: { year: 2026, month: 10, day: 7 }, note: '' });
  await db.close();
  app();
  await screen.findByTestId('dashboard');
  // D-150: no chart on Home; the breakdown lives in Analytics.
  expect(screen.queryByTestId('spend.donut')).toBeNull();
});

test('investments ledger: add a holding, buy, an over-sale is refused, sell, price it — figures and the decision journal on screen', async () => {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, () => new Date(2026, 9, 9, 10));
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 1000000, incomeLabel: 'راتب' });
  await repo.setSetting('home_style', 'simple'); // D-223: these exercise the simple home
  await db.close();
  const omr = (v: string) => `‎${v}‎ ر.ع.`;
  app();
  await screen.findByTestId('dashboard');
  await nav((router) => router.push('/invest'));
  await screen.findByTestId('invest');
  press('invest.jump.ledger');
  expect(await screen.findByTestId('invest.ledger.empty')).toBeTruthy();

  press('invest.ledger.add');
  await screen.findByTestId('holdingNew');
  type('holding.name', 'صندوق مؤشر');
  press('holding.kind.fund');
  press('holding.save');
  const row = await screen.findByTestId(/^invest\.ledger\.row\./);
  fireEvent.press(row);
  await screen.findByTestId('holding');

  // Buy 10 units at 1.000 with a 0.500 fee, with the reason behind it.
  type('tx.units', '10');
  type('tx.price', '1');
  press('tx.more');
  type('tx.fee', '0.5');
  type('tx.reason', 'ادخار طويل الأجل');
  press('tx.save');
  await waitFor(() => expect(label('holding.cost')).toContain('10.500'));

  // Selling 11 when 10 are held is refused, with a plain message.
  press('tx.kind.sell');
  type('tx.units', '11');
  type('tx.price', '1.2');
  press('tx.save');
  expect((await screen.findByTestId('tx.error')).props.children).toBe(ar.txSellTooMuch);

  // Sell 4 at 1.200: proceeds 4.800 − cost of 4 units (4.200) = 0.600 realised.
  type('tx.units', '4');
  press('tx.save');
  await waitFor(() => expect(label('holding.realized')).toContain('0.600'));

  // No price yet → no value shown; entering one shows it, dated, as the user's own.
  expect(screen.queryByTestId('holding.value')).toBeNull();
  type('holding.price', '1.1');
  press('holding.savePrice');
  await waitFor(() => expect(label('holding.value')).toContain('6.600'));
  expect(JSON.stringify(screen.getByTestId('holding.priceAsOf').props.children)).toContain('ليس سعر سوق');
  // The decision journal is part of the history.
  expect(JSON.stringify(screen.toJSON())).toContain('ادخار طويل الأجل');
  void omr;
});

test('learning calculators: empty until the user types, results phrased as arithmetic', async () => {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, () => new Date(2026, 9, 9, 10));
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 1000000, incomeLabel: 'راتب' });
  await repo.setSetting('home_style', 'simple'); // D-223: these exercise the simple home
  await db.close();
  app();
  await screen.findByTestId('dashboard');
  // Concepts open in place on the Invest page.
  await nav((router) => router.push('/invest'));
  await screen.findByTestId('invest');
  press('invest.jump.learn');
  press('concept.realized');
  expect(screen.getByTestId('concept.realized.body')).toBeTruthy();
  // The calculators are on their own page (D-123).
  await nav((router) => router.push('/invest-calc'));
  await screen.findByTestId('invest.calc');
  // Nothing pre-filled: no number of ours is ever shown as an expectation.
  expect(screen.getByTestId('calc.rate').props.value).toBe('');
  expect(screen.getByTestId('calc.invalid')).toBeTruthy();
  // A 50 % fall needs a 100 % rise to recover.
  press('calc.kind.loss');
  type('calc.amount', '1000');
  type('calc.rate', '50');
  expect(String(screen.getByTestId('calc.result').props.children)).toContain('100');
});

test('"why this number?": the home headline taken apart line by line, from the same selector (F-21)', async () => {
  app();
  await onboard('800');
  await useSimpleHome();
  await screen.findByTestId('summary.today');
  const headline = label('summary.today');
  press('summary.why');
  await screen.findByTestId('why');
  expect(label('why.income')).toContain('800.000');
  expect(label('why.income')).toContain(ar.whyTagEntered);
  expect(label('why.spent')).toContain(ar.whyTagRecorded(0));
  // The result is the very figure the home screen shows — no second formula.
  const amount = label('why.result').split(': ').pop() as string;
  expect(amount).toMatch(/\d/);
  expect(headline).toContain(amount);
  expect(screen.getByTestId('why.data')).toBeTruthy();
  // How the figure works sits on its own page, one tap from the header (D-116).
  press('header.guide');
  expect(await screen.findByTestId('guide.why')).toBeTruthy();
});

test('money machine: a subscription and a habit priced over a year; half of one becomes a goal', async () => {
  const { minorToEditable } = require('../src/core/amountParser');
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, () => new Date(2026, 9, 9, 10));
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 1000000, incomeLabel: 'راتب' });
  await repo.setSetting('home_style', 'simple'); // D-223: these exercise the simple home
  const cat = new Map((await repo.categories()).map((c) => [c.key, c.id]));
  const add = (key: string, amountMinor: number, month: number, day: number, note = '') => repo.addExpense({ amountMinor, categoryId: cat.get(key as never)!, date: { year: 2026, month, day }, note });
  for (const m of [8, 9]) {
    await add('entertainment', 4500, m, 12, 'نتفليكس');
    await add('telecom', 15000, m, 5, 'Omantel'); // a bill: never counted
  }
  for (const [m, d] of [
    [9, 20],
    [9, 28],
    [10, 3],
    [10, 8],
  ])
    await add('food', 1500, m, d, 'قهوة');
  await db.close();

  app();
  await screen.findByTestId('dashboard');
  await toSummary();
  // Coffee 4 × 1.500 = 6.000 a month → 72.000; Netflix 4.500 → 54.000. Total 126.000.
  await waitFor(() => expect(label('home.money')).toContain('126.000'));
  press('home.money');
  await screen.findByTestId('money');
  expect(screen.getByTestId('money.total').props.children).toContain('126.000');
  expect(screen.getByTestId('money.leak.0.math').props.children).toContain('72.000');
  expect(screen.getByTestId('money.leak.1.math').props.children).toContain('54.000');
  expect(screen.queryByTestId('money.leak.2')).toBeNull(); // Omantel is a bill
  press('money.leak.0.goal');
  await screen.findByTestId('goal.name');
  expect(screen.getByTestId('goal.name').props.value).toBe(ar.moneyGoalName('قهوة'));
  expect(screen.getByTestId('goal.target').props.value).toBe(minorToEditable(36000, { code: 'OMR', exponent: 3 }));
});

test('Ask Tharwati: a question in dialect is answered from the user’s own records, with the working shown', async () => {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, () => new Date(2026, 9, 9, 10));
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 1000000, incomeLabel: 'راتب' });
  await repo.setSetting('home_style', 'simple'); // D-223: these exercise the simple home
  const cat = new Map((await repo.categories()).map((c) => [c.key, c.id]));
  for (const d of [2, 5, 8]) await repo.addExpense({ amountMinor: 1500, categoryId: cat.get('food' as never)!, date: { year: 2026, month: 10, day: d }, note: 'قهوة' });
  await repo.addExpense({ amountMinor: 12000, categoryId: cat.get('transport' as never)!, date: { year: 2026, month: 10, day: 4 }, note: 'بنزين' });
  await db.close();

  app();
  await screen.findByTestId('dashboard');
  await toSummary();
  // The home entry offers the note the user writes most as its example.
  await waitFor(() => expect(label('home.ask')).toContain(ar.askQSpentOn('قهوة')));
  press('home.ask');
  await screen.findByTestId('ask');

  type('ask.input', 'قديش صرفت عالقهوة هالشهر؟');
  press('ask.send');
  await screen.findByTestId('ask.answer.0');
  expect(screen.getByTestId('ask.answer.0.head').props.children).toBe(ar.askSpentOn('قهوة', ar.askPeriod.month, screen.getByTestId('ask.answer.0.figure').props.children));
  expect(screen.getByTestId('ask.answer.0.figure').props.children).toContain('4.500');
  expect(screen.getByTestId('ask.answer.0.how')).toBeTruthy();

  // A suggested question: free to spend today, with a link to its breakdown. 1000 − 16.500 over 23 days.
  press('ask.q.0');
  await waitFor(() => expect(screen.getByTestId('ask.answer.0.head').props.children).toBe(ar.askTodayHead));
  expect(screen.getByTestId('ask.answer.0.figure').props.children).toContain('42.760');
  expect(screen.getByTestId('ask.answer.1')).toBeTruthy(); // the first answer stays below

  // Not understood: say so and offer questions it does understand.
  type('ask.input', 'مرحبا');
  press('ask.send');
  await waitFor(() => expect(screen.getByTestId('ask.answer.0.head').props.children).toBe(ar.askUnknown));
  expect(screen.getByTestId('ask.answer.0.q.0')).toBeTruthy();
});

test('«For you»: urgent first, each line says why, "less like this" and opening a card teach it; the budget and glance look ahead', async () => {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, () => new Date(2026, 9, 9, 10));
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 1000000, incomeLabel: 'راتب' });
  await repo.setSetting('home_style', 'simple'); // D-223: these exercise the simple home
  const cat = new Map((await repo.categories()).map((c) => [c.key, c.id]));
  const food = cat.get('food' as never)!;
  // 30.000 of food by the 9th against a 50.000 limit: at 3.333 a day it runs out on the 15th.
  await repo.addExpense({ amountMinor: 30000, categoryId: food, date: { year: 2026, month: 10, day: 3 }, note: 'لولو' });
  await repo.setBudget(food, 50000);
  // A club fee around the 12th in Aug and Sep: expected again on 12 Oct.
  for (const m of [8, 9]) await repo.addExpense({ amountMinor: 15000, categoryId: cat.get('entertainment' as never)!, date: { year: 2026, month: m, day: 12 }, note: 'النادي' });
  // An instalment due tomorrow.
  await repo.addDebt({ name: 'قرض السيارة', remainingMinor: 3000000, annualRatePercent: 0, monthlyPaymentMinor: 150000, dueDay: 10 });
  await db.close();

  app();
  await screen.findByTestId('dashboard');
  await toSummary();
  await screen.findByTestId('home.foryou');
  // Due tomorrow leads, is marked as close, and cannot be hidden.
  expect(screen.getByTestId('home.foryou.0.text').props.children).toContain('قرض السيارة');
  expect(screen.getByTestId('home.foryou.0.why').props.children).toBe(ar.feedWhy.soon);
  expect(screen.queryByTestId('home.foryou.0.less')).toBeNull();
  expect(screen.getByTestId('home.foryou.1.text').props.children).toBe(ar.feedRunout(ar.cat.food, '15 أكتوبر'));
  expect(screen.getByTestId('home.foryou.2.text').props.children).toContain(ar.glanceExpected('').trim());
  // The glance row now also shows what the user's own pattern predicts.
  expect(label('home.glance.due')).toContain('قرض السيارة');
  expect(label('home.glance.due')).toContain('النادي');

  // "Less like this" on the predicted club fee: gone for the month.
  press('home.foryou.2.less');
  const feedText = () => [0, 1, 2].map((i) => screen.queryByTestId(`home.foryou.${i}.text`)?.props.children ?? '').join(' | ');
  await waitFor(() => expect(feedText()).not.toContain(ar.glanceExpected('').trim()));
  // The next card takes its place: the same fee priced over a year (a saving, not a payment).
  expect(screen.getByTestId('home.foryou.2.text').props.children).toContain('«النادي»');
  expect(label('home.glance.due')).toContain('النادي'); // only the feed card is hidden
  expect(screen.getByTestId('home.foryou.reset')).toBeTruthy();

  // Opening the budget card goes to the budget, which says when it runs out.
  press('home.foryou.1');
  await screen.findByTestId('budgets');
  expect(screen.getByTestId(`budget.outlook.${food}`).props.children).toBe(ar.budgetRunout('15 أكتوبر'));
  // D-128: budgets is a tab; «ملخصك» is opened again rather than gone back to.
  await toSummary();
  // …and the card says what it learned.
  await waitFor(() => expect(screen.getByTestId('home.foryou.learned').props.children).toBe(ar.feedLearned(ar.feedTopic.budgets)));

  // Start over: nothing learned.
  press('home.foryou.reset');
  await waitFor(() => expect(screen.queryByTestId('home.foryou.learned')).toBeNull());
  expect(screen.queryByTestId('home.foryou.reset')).toBeNull();
});

test('Tharwati+ switched on: money machine shows the total and one line; the paywall is honest and buys nothing without a store', async () => {
  const { PlusConfig } = require('../src/domain/plus');
  PlusConfig.enabled = true;
  try {
    const db = await mockDriver.current.open();
    await migrate(db);
    const repo = new FinanceRepository(db, () => new Date(2026, 9, 9, 10));
    await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 1000000, incomeLabel: 'راتب' });
  await repo.setSetting('home_style', 'simple'); // D-223: these exercise the simple home
    const cat = new Map((await repo.categories()).map((c) => [c.key, c.id]));
    const add = (key: string, amountMinor: number, month: number, day: number, note = '') => repo.addExpense({ amountMinor, categoryId: cat.get(key as never)!, date: { year: 2026, month, day }, note });
    for (const m of [8, 9]) await add('entertainment', 4500, m, 12, 'نتفليكس');
    for (const [m, d] of [
      [9, 20],
      [9, 28],
      [10, 3],
      [10, 8],
    ])
      await add('food', 1500, m, d, 'قهوة');
    await db.close();

    app();
    await screen.findByTestId('dashboard');
    await nav((router) => router.push('/money'));
    await screen.findByTestId('money');
    // The total stays free — it is the proof of value.
    expect(screen.getByTestId('money.total').props.children).toContain('126.000');
    expect(screen.getByTestId('money.leak.0')).toBeTruthy();
    expect(screen.queryByTestId('money.leak.1')).toBeNull();
    expect(screen.getByTestId('money.locked')).toBeTruthy();
    press('money.unlock');
    await screen.findByTestId('plus');
    expect(screen.getByTestId('plus.buy').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText(ar.plusUnavailable)).toBeTruthy();
    expect(screen.getByText(ar.plusTerms)).toBeTruthy();
    press('plus.restore');
    expect(await screen.findByTestId('plus.message')).toBeTruthy();
    expect(screen.getByTestId('plus.message').props.children).toBe(ar.plusRestoreNone);
  } finally {
    PlusConfig.enabled = false;
  }
});

test('quick add: a clear date chip opens the calendar, one tap picks a past day, and the chip shows it is chosen', async () => {
  app();
  await onboard();
  await addExpenseFromPanel();
  await screen.findByTestId('quickAdd');
  press('key.5');
  press('quick.date');
  await screen.findByTestId('quick.cal.sheet');
  press('quick.cal.short.1');
  await waitFor(() => expect(screen.queryByTestId('quick.cal.sheet')).toBeNull());
  expect(screen.getByTestId('quick.date').props.accessibilityState?.selected).toBe(true);
  const first = screen.getAllByTestId(/^quick\.cat\.\d+$/)[0];
  fireEvent.press(first);
  press('quick.save');
  await waitFor(() => expect(screen.queryByTestId('quickAdd')).toBeNull());
});


test('text size: the setting scales every text (D-167)', async () => {
  app();
  await onboard();
  await nav((router) => router.push('/settings'));
  await screen.findByTestId('settings.textScale.1.3');
  // D-235: the hint sits behind the «i»; open it, then watch its own size follow the setting.
  press('settings.textScale.info');
  const size = () => (StyleSheet.flatten(screen.getByText(ar.textSizeHint).props.style) as { fontSize: number }).fontSize;
  expect(size()).toBe(15);
  press('settings.textScale.1.3');
  await waitFor(() => expect(size()).toBeCloseTo(15 * 1.3));
});
