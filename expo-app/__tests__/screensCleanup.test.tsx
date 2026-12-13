/**
 * Cleaner screens (D-076) on the real routes, controller and SQLite (sql.js):
 * the country list moved to its own screen, and a comparison that would read
 * "5247 %" says "more than double". Every amount here is synthetic.
 */
import { Alert } from 'react-native';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { FinanceRepository } from '../src/data/repository';
import { migrate } from '../src/data/schema';
import { countryName } from '../src/ui/format';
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
const NOW = () => new Date(2026, 9, 9, 10);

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

/** Onboarded in Oman; 1 spent by 9 September and 50 by 9 October. */
async function seed() {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, NOW);
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 1000000, incomeLabel: 'راتب' });
  const food = (await repo.categories()).find((c) => c.key === 'food')!.id;
  await repo.addExpense({ amountMinor: 1000, categoryId: food, date: { year: 2026, month: 9, day: 5 }, note: '' });
  await repo.addExpense({ amountMinor: 50000, categoryId: food, date: { year: 2026, month: 10, day: 5 }, note: '' });
  await db.close();
}

test('Settings shows the country as one row; its list is a screen of its own; picking goes back', async () => {
  await seed();
  renderRouter('./src/app', { initialUrl: '/settings' });
  await screen.findByTestId('settings.country');
  // No 22 radio rows inline any more.
  expect(screen.queryByTestId('settings.country.OM')).toBeNull();
  expect(screen.getByText(countryName('OM', 'ar'))).toBeTruthy();

  press('settings.country');
  await screen.findByTestId('country');
  expect(screen.getByTestId('settings.country.OM').props.accessibilityState).toMatchObject({ selected: true });
  press('settings.country.SA');

  await screen.findByTestId('settings.country');
  await waitFor(() => expect(screen.getByText(countryName('SA', 'ar'))).toBeTruthy());
  expect(screen.getByText(ar.weekendFriSat)).toBeTruthy();
});

test('a jump from 1 to 50 reads "more than double", not a four-digit percentage', async () => {
  await seed();
  renderRouter('./src/app', { initialUrl: '/analytics' });
  await screen.findByTestId('analytics.compare');
  expect(screen.getByText(`${ar.expenses}: ${ar.changeOverDouble}`)).toBeTruthy();
  expect(screen.queryByText(/4900/)).toBeNull();
});

test('D-225 Insights report: income vs spending, categories vs the same days last month, budget performance', async () => {
  await seed();
  const db = await mockDriver.current.open();
  const repo = new FinanceRepository(db, NOW);
  const food = (await repo.categories()).find((c) => c.key === 'food')!.id;
  await repo.setBudget(food, 60000);
  await db.close();
  renderRouter('./src/app', { initialUrl: '/analytics' });
  await screen.findByTestId('analytics.flow');
  // 1,000 in, 50 out → kept 95%.
  expect(screen.getByTestId('analytics.flow.explain').props.children).toBe(ar.anKeptRate('‎95%‎'));
  // Food: 50 now against 1 by the same day (9th) last month.
  expect(screen.getByTestId(`analytics.catCompare.${food}`)).toBeTruthy();
  expect(screen.getByTestId('analytics.catCompare.note').props.children).toBe(ar.anCatSameDays(9));
  // 50 of 60 used → near the limit.
  expect(screen.getByTestId('analytics.budgetPerf.counts').props.children).toBe(ar.anBudgetCounts(0, 1, 0));
});
