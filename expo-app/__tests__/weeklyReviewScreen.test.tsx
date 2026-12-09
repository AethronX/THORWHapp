/**
 * The weekly review (D-075) end to end on the real routes, controller and
 * SQLite (sql.js). 9 October 2026 is a Friday: the Omani weekend has begun.
 * Every amount here is synthetic.
 */
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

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

const app = () => renderRouter('./src/app', { initialUrl: '/' });
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const text = (id: string) => String(screen.getByTestId(id).props.children);

/**
 * Rent 300 on the 1st of July–September, food 30 a week for the four weeks
 * before this one, and 10 this week; 1,020 in the bank (3 months of essentials).
 */
async function seed() {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, NOW);
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 1000000, incomeLabel: 'راتب' });
  const cat = new Map((await repo.categories()).map((c) => [c.key, c.id]));
  const add = (key: string, omr: number, month: number, day: number) => repo.addExpense({ amountMinor: omr * 1000, categoryId: cat.get(key as never)!, date: { year: 2026, month, day }, note: '' });
  for (const m of [7, 8, 9]) await add('housing', 300, m, 1);
  for (const day of [6, 13, 20, 27]) await add('food', 30, 9, day);
  await add('food', 10, 10, 5);
  await repo.addAsset({ name: 'حساب التوفير', kind: 'bank', valueMinor: 1020000, isEstimate: false, today: { year: 2026, month: 10, day: 9 } });
  await db.close();
}

test('Friday: the review card → the week, freedom days, next 7 days → done, and the card is gone', async () => {
  await seed();
  app();
  await screen.findByTestId('dashboard');
  // D-116: the review card sits on «ملخصك», one tap from home.
  await act(async () => router.push('/summary'));
  await screen.findByTestId('summary');
  expect(screen.getByTestId('home.review')).toBeTruthy();
  expect(screen.queryByTestId('home.review.streak')).toBeNull();

  press('home.review.start');
  await screen.findByTestId('review');
  expect(text('review.spent')).toContain('10.000');
  // 10 this week against a usual 30: 20 under, said as good news, and offered to savings.
  expect(text('review.versus')).toBe(ar.reviewUnder('‎20.000‎ ر.ع.'));
  expect(screen.getByTestId('review.saved')).toBeTruthy();
  // D-130: freedom days and the next 7 days are in the full report, closed by default.
  expect(screen.queryByTestId('review.freedom')).toBeNull();
  press('review.full');
  expect(text('review.freedom.days')).toBe(ar.freedomDays(91));
  expect(text('review.freedom.change')).toBe(ar.reviewFreedomFirst);
  expect(screen.getByTestId('review.nothingDue')).toBeTruthy();

  press('review.done');
  await screen.findByTestId('summary');
  await waitFor(() => expect(screen.queryByTestId('home.review')).toBeNull());
});

test('"Not now" puts the review off until next week', async () => {
  await seed();
  app();
  await screen.findByTestId('dashboard');
  // D-116: the review card sits on «ملخصك», one tap from home.
  await act(async () => router.push('/summary'));
  await screen.findByTestId('summary');
  press('home.review.skip');
  await waitFor(() => expect(screen.queryByTestId('home.review')).toBeNull());
});

test('no card without recent records: nothing to review is not a chore', async () => {
  app();
  await screen.findByTestId('onb.skip');
  press('onb.skip');
  await screen.findByTestId('quiz.skipAll');
  press('quiz.skipAll');
  await screen.findByTestId('setup.income');
  press('setup.finish');
  await screen.findByTestId('dashboard');
  expect(screen.queryByTestId('home.review')).toBeNull();
});
