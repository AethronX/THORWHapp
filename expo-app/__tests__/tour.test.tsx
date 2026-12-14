/**
 * The first-run tour (D-182): shown once after onboarding, points at real controls, can be skipped, ends with the
 * first expense, and is never shown again. Layout does not exist in jest, so the registered views are given a position.
 */
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { FinanceRepository } from '../src/data/repository';
import { migrate } from '../src/data/schema';
import { STRINGS } from '../src/ui/i18n';
import { tourTargetsForTest } from '../src/ui/tour';
import { SqlJsDriver } from './helpers/sqlJsDriver';

jest.setTimeout(60000);
const mockDriver = { current: new SqlJsDriver() };
jest.mock('../src/data/expoDb', () => ({ expoDbDriver: { open: () => mockDriver.current.open(), destroy: () => mockDriver.current.destroy() } }));
jest.mock('../src/ui/notifier', () => ({
  remindersAvailable: () => false,
  permission: async () => 'unsupported',
  requestPermission: async () => false,
  reschedule: jest.fn(async () => undefined),
  onReminderOpened: () => () => undefined,
  ROUTE: {},
}));

const NOW = () => new Date(2026, 11, 9, 10);
beforeEach(async () => {
  mockDriver.current = new SqlJsDriver();
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  jest.setSystemTime(NOW());
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, NOW);
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 12 }, incomeMinor: 1_000_000, incomeLabel: 'راتب' });
  await repo.setSetting('home_layout', JSON.stringify({ hidden: [], compact: false })); // D-234: these tests read the full home
  await db.close();
});
afterEach(() => jest.useRealTimers());

/** Gives every registered target a box, as a real layout would. */
const layOut = () => {
  let y = 100;
  for (const node of tourTargetsForTest.values()) {
    const box = { x: 20, y, w: 200, h: 60 };
    (node as { measureInWindow: unknown }).measureInWindow = (cb: (x: number, y: number, w: number, h: number) => void) => cb(box.x, box.y, box.w, box.h);
    y += 80;
  }
};
const settle = async () => {
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
  layOut();
  await act(async () => {
    jest.advanceTimersByTime(400);
  });
};

test('walks the steps with Next, then offers the first expense and never returns', async () => {
  renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByTestId('dashboard');
  await settle();
  const s = STRINGS.ar;
  await waitFor(() => expect(screen.getByTestId('tour.title')).toBeTruthy());
  expect(screen.getByTestId('tour.title').props.children).toBe(s.tourHeadlineTitle);
  // D-223: the dashboard (default home) has no shortcut row, so the «quick» step is skipped: headline → eye → add → tabs.
  for (let i = 0; i < 3; i++) {
    fireEvent.press(screen.getByTestId('tour.next'));
    await settle();
  }
  await waitFor(() => expect(screen.getByTestId('tour.title').props.children).toBe(s.tourTabsTitle));
  fireEvent.press(screen.getByTestId('tour.next'));
  await waitFor(() => expect(screen.getByTestId('tour.title').props.children).toBe(s.tourFirstTitle));
  fireEvent.press(screen.getByTestId('tour.first'));
  await waitFor(() => expect(screen.queryByTestId('tour')).toBeNull());
});

test('Skip ends the tour for good', async () => {
  renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByTestId('dashboard');
  await settle();
  await waitFor(() => expect(screen.getByTestId('tour.skip')).toBeTruthy());
  fireEvent.press(screen.getByTestId('tour.skip'));
  await waitFor(() => expect(screen.queryByTestId('tour')).toBeNull());
  await settle();
  expect(screen.queryByTestId('tour')).toBeNull();
});
