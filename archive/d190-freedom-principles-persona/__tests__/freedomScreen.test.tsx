/**
 * «أيام حريتك» (D-074) end to end on the real routes, controller and SQLite
 * (sql.js). Every amount here is synthetic.
 */
import { Alert, Share } from 'react-native';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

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
const NOW = () => new Date(2026, 9, 9, 10);

let alertSpy: jest.SpyInstance;
let shareSpy: jest.SpyInstance;
beforeEach(() => {
  mockDriver.current = new SqlJsDriver();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  jest.setSystemTime(NOW());
});
afterEach(() => {
  alertSpy.mockRestore();
  shareSpy.mockRestore();
  jest.useRealTimers();
});

const app = () => renderRouter('./src/app', { initialUrl: '/' });
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const text = (id: string) => String(screen.getByTestId(id).props.children);

/** Three months of rent and food (essentials 400 a month), income 1000, and 1200 in the bank: a 3-month shield. */
async function seed() {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, NOW);
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 1000000, incomeLabel: 'راتب' });
  const cat = new Map((await repo.categories()).map((c) => [c.key, c.id]));
  for (const m of [7, 8, 9]) {
    await repo.addIncome({ year: 2026, month: m }, 1000000, 'راتب');
    await repo.addExpense({ amountMinor: 300000, categoryId: cat.get('housing')!, date: { year: 2026, month: m, day: 1 }, note: '' });
    await repo.addExpense({ amountMinor: 100000, categoryId: cat.get('food')!, date: { year: 2026, month: m, day: 10 }, note: '' });
  }
  await repo.addAsset({ name: 'حساب التوفير', kind: 'bank', valueMinor: 1200000, isEstimate: false, today: { year: 2026, month: 10, day: 9 } });
  await db.close();
}

test('home tile → freedom days, the ladder, the summit; sharing sends no amount', async () => {
  await seed();
  app();
  await screen.findByTestId('dashboard');
  // D-116: the freedom tile sits on «ملخصك», one tap from home.
  await act(async () => router.push('/summary'));
  await screen.findByTestId('summary');
  press('summary.more'); // D-130: the tiles sit behind «كل التفاصيل».
  expect(text('home.freedom.text')).toBe(ar.freedomDays(91));

  press('home.freedom');
  await screen.findByTestId('freedom');
  expect(text('freedom.days')).toBe('91 يومًا');
  expect(screen.getByTestId('freedom.reached')).toBeTruthy();
  expect(screen.getAllByText(ar.freedomLevel.shield).length).toBeGreaterThan(0);

  // Reached up to the shield; next is 6 months: 2400 − 1200 = 1200 to go.
  expect(text('freedom.rung.week.state')).toBe(ar.freedomReached);
  expect(text('freedom.rung.shield.state')).toBe(ar.freedomReached);
  expect(text('freedom.rung.calm.state')).toContain('1,200.000');
  expect(screen.queryByTestId('freedom.rung.year.state')).toBeNull();
  // Complete months left 600 a month over → 2 months to the next level.
  expect(text('freedom.eta')).toBe(ar.freedomEta(ar.monthsCount(2)));

  // The summit from complete months: 400 a month → 4800 a year → 120,000.
  // The bar is decoration (the sentence below states the value), so it is hidden from screen readers.
  expect(screen.getByTestId('freedom.summit.bar', { includeHiddenElements: true })).toBeTruthy();
  expect(text('freedom.summit.have')).toContain('1,200.000');

  press('freedom.share');
  expect(shareSpy).toHaveBeenCalledTimes(1);
  const message = shareSpy.mock.calls[0][0].message as string;
  expect(message).toBe(ar.freedomShareText(ar.freedomLevel.shield, ar.freedomDays(91)));
  expect(message).not.toMatch(/ر\.ع|1,200/);

  // A lever opens the screen where the number moves.
  press('freedom.lever.save');
  await screen.findByTestId('goals');
});

test('a new user sees what is needed, never an invented number', async () => {
  app();
  await screen.findByTestId('onb.skip');
  press('onb.skip');
  await screen.findByTestId('quiz.skipAll');
  press('quiz.skipAll');
  await screen.findByTestId('setup.income');
  press('setup.finish');
  await screen.findByTestId('dashboard');
  // D-116: the freedom tile sits on «ملخصك», one tap from home.
  await act(async () => router.push('/summary'));
  await screen.findByTestId('summary');
  press('summary.more'); // D-130: the tiles sit behind «كل التفاصيل».
  expect(text('home.freedom.text')).toBe(ar.tileNeedsData);

  await act(async () => router.push('/freedom'));
  await screen.findByTestId('freedom');
  expect(screen.getByTestId('freedom.needsData')).toBeTruthy();
  expect(screen.queryByTestId('freedom.days')).toBeNull();
  expect(screen.queryByTestId('freedom.share')).toBeNull();
  expect(screen.getByTestId('freedom.summit.needsData')).toBeTruthy();
});
