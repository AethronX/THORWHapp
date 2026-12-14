/**
 * D-226 on the real routes, controller and SQLite (sql.js): what can be spent today and this week on
 * Home, the «finish setup» card, the budget amount check, and the quick stats on Insights. Synthetic amounts.
 */
import { Alert } from 'react-native';
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import { router } from 'expo-router';

import { FinanceRepository } from '../src/data/repository';
import { migrate } from '../src/data/schema';
import { STRINGS } from '../src/ui/i18n';
import { SqlJsDriver } from './helpers/sqlJsDriver';

jest.setTimeout(60000);

const mockDriver = { current: new SqlJsDriver() };
jest.mock('../src/core/currency', () => ({ ...jest.requireActual('../src/core/currency'), CLASSIC_SIGN_BY_DEFAULT: true }));
jest.mock('../src/data/expoDb', () => ({
  expoDbDriver: {
    open: () => mockDriver.current.open(),
    destroy: () => mockDriver.current.destroy(),
  },
}));
jest.mock('expo-file-system', () => ({ Paths: { cache: 'file:///cache' }, File: class {} }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: async () => true, shareAsync: async () => undefined }));
jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  hasHardwareAsync: async () => true,
  getEnrolledLevelAsync: async () => 3,
  authenticateAsync: async () => ({ success: true }),
}));
jest.mock('@react-native-community/datetimepicker', () => ({ __esModule: true, default: () => null, DateTimePickerAndroid: { open: jest.fn() } }));

const ar = STRINGS.ar;

// Tuesday 20 Oct 2026; Oman's weekend is Friday–Saturday, so the week ends Saturday 24th.
const NOW = () => new Date(2026, 9, 20, 10);

let alertSpy: jest.SpyInstance;
beforeEach(() => {
  mockDriver.current = new SqlJsDriver();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  jest.setSystemTime(NOW());
});
afterEach(() => {
  alertSpy.mockRestore();
  jest.useRealTimers();
});

const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const text = (id: string) => {
  const flat = (n: unknown): string => (typeof n === 'string' ? n : Array.isArray(n) ? n.map(flat).join('') : '');
  return flat(screen.getByTestId(id).props.children);
};

async function seed(withExpense = true) {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, NOW);
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 500000, incomeLabel: 'راتب' });
  await repo.setSetting('home_layout', JSON.stringify({ hidden: [], compact: false })); // D-234: these tests read the full home
  const cats = await repo.categories();
  if (withExpense) {
    await repo.addExpense({ amountMinor: 12000, categoryId: cats[1].id, date: { year: 2026, month: 10, day: 20 }, note: '' });
    await repo.addExpense({ amountMinor: 3000, categoryId: cats[0].id, date: { year: 2026, month: 10, day: 18 }, note: '' });
  }
  await db.close();
  return { cats };
}

test('Home: what can be spent today, and the week until Saturday', async () => {
  await seed();
  renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByTestId('today.card');
  expect(screen.getByTestId('today.amount')).toBeTruthy();
  expect(screen.getByTestId('today.weekLeft')).toBeTruthy();
  // The week began Sunday 18th, so both expenses count: 12 + 3 = 15.000.
  expect(text('today.weekSpent')).toContain('15.000');
  // D-228: every figure has its label. 500 income, 3 spent before today, 12 days left (20th → 31st):
  // today's limit = (500 − 3) / 12 = 41.416; spent today 12; left today 29.416; spent this month 15.
  const within = (id: string) => {
    const flat = (n: unknown): string => (typeof n === 'string' ? n : Array.isArray(n) ? n.map(flat).join('') : n && typeof n === 'object' && 'props' in n ? flat((n as { props: { children?: unknown } }).props.children) : '');
    return flat(screen.getByTestId(id).props.children);
  };
  expect(text('today.amountLabel')).toBe(ar.todayLeft);
  expect(screen.getByTestId('today.amount')).toBeTruthy();
  expect(within('today.limit')).toContain(ar.todayLimit);
  expect(within('today.limit')).toContain('41.416');
  expect(within('today.spent')).toContain(ar.todaySpentLabel);
  expect(within('today.spent')).toContain('12.000');
  expect(within('today.month')).toContain(ar.monthSpentLabel);
  expect(within('today.month')).toContain('15.000');
  // The week (Tue 20th → Sat 24th, 5 days): limit 41.416 × 5 + 3 spent on Sunday = 210.080; left 195.080.
  expect(text('today.weekSpent')).toContain('210.080');
  expect(text('today.weekLeft')).toContain('195.080');
  expect(screen.getByText(new RegExp(`${ar.weekdays[6]}`))).toBeTruthy();
  press('today.why');
  await screen.findByTestId('why');
});

test('Home: the setup card counts steps, links each one, and hides for the month', async () => {
  await seed();
  renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByTestId('setup.card');
  // Income and an expense are in; no budget, no account yet → 2 of 4.
  expect(screen.getByText(new RegExp(ar.setupCount(2, 4)))).toBeTruthy();
  // Only the next step is shown: the budget (income and the first expense are done).
  expect(screen.queryByTestId('setup.income')).toBeNull();
  expect(screen.getByTestId('setup.budget')).toBeTruthy();
  press('setup.budget');
  await screen.findByTestId('budgets');
  await act(async () => router.navigate('/'));
  await screen.findByTestId('setup.card');
  press('setup.hide');
  await waitFor(() => expect(screen.queryByTestId('setup.card')).toBeNull());
});

test('Budgets: a limit above the whole income asks first; «change the amount» keeps the editor open', async () => {
  const { cats } = await seed();
  renderRouter('./src/app', { initialUrl: '/budgets' });
  await screen.findByTestId('budgets');
  press(`budget.row.${cats[1].id}`);
  fireEvent.changeText(screen.getByTestId('budget.editor.amount'), '909090');
  press('budget.editor.save');
  await waitFor(() => expect(alertSpy).toHaveBeenCalled());
  const [title, body, buttons] = alertSpy.mock.calls[0];
  expect(title).toBe(ar.budgetBigTitle);
  expect(String(body)).toContain('500.000');
  // «أعدّل المبلغ» → nothing saved, the editor stays.
  buttons[0].onPress();
  await waitFor(() => expect(screen.getByTestId('budget.editor')).toBeTruthy());
  // A sensible limit saves without a question.
  alertSpy.mockClear();
  fireEvent.changeText(screen.getByTestId('budget.editor.amount'), '60');
  press('budget.editor.save');
  await waitFor(() => expect(screen.queryByTestId('budget.editor')).toBeNull());
  expect(alertSpy).not.toHaveBeenCalled();
});

test('Insights: purchases, daily average and the biggest expense', async () => {
  await seed();
  renderRouter('./src/app', { initialUrl: '/analytics' });
  await screen.findByTestId('analytics.stats');
  const row = (k: string) => within(screen.getByTestId(`analytics.stats.${k}`));
  expect(row('count').getByText('2')).toBeTruthy();
  // 15.000 over 20 days so far = 0.750 a day.
  expect(row('perDay').getByText(/0\.750/)).toBeTruthy();
  expect(row('biggest').getByText(/12\.000/)).toBeTruthy();
});

test('Home: a brand-new user sees no Today card until there is money to plan with', async () => {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, NOW);
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 0, incomeLabel: '' });
  await repo.setSetting('home_layout', JSON.stringify({ hidden: [], compact: false })); // D-234: these tests read the full home
  await db.close();
  renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByTestId('setup.card');
  expect(screen.queryByTestId('today.card')).toBeNull();
});
