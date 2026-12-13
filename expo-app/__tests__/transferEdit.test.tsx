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

/** D-225: edit or delete a transfer from its own screen; record a refund with no expense behind it. */
const NOW = () => new Date(2026, 9, 20, 10);
const DAY = { year: 2026, month: 10, day: 10 };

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

async function seed() {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, NOW);
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 500000, incomeLabel: 'راتب' });
  const bank = await repo.accounts.add({ name: 'Bank', kind: 'bank', openingMinor: 300000, today: { year: 2026, month: 10, day: 1 } });
  const save = await repo.accounts.add({ name: 'Save', kind: 'savings', openingMinor: 0, today: { year: 2026, month: 10, day: 1 } });
  const cash = await repo.accounts.add({ name: 'Cash', kind: 'cash', openingMinor: 0, today: { year: 2026, month: 10, day: 1 } });
  const tr = await repo.accounts.addTransfer({ fromId: bank, toId: save, amountMinor: 100000, day: DAY, note: '' });
  await db.close();
  return { bank, save, cash, tr };
}

/** The Activity row of a transfer, as a screen reader hears it (names, amount). */
const rowText = (id: number) => screen.getByTestId(`tx.transfer.${id}`).props.accessibilityLabel as string;

async function balances() {
  const db = await mockDriver.current.open();
  const repo = new FinanceRepository(db, NOW);
  const b = await repo.accounts.balances();
  const t = await repo.accounts.transfers();
  await db.close();
  return { bal: new Map(b.map((x) => [x.name, x.balanceMinor])), transfers: t };
}

test('repository: editing a transfer moves the money once, keeps its id, and follows the add rules', async () => {
  const { bank, save, cash, tr } = await seed();
  const db = await mockDriver.current.open();
  const repo = new FinanceRepository(db, NOW);
  await repo.accounts.updateTransfer({ id: tr, fromId: bank, toId: cash, amountMinor: 40000, day: DAY, note: 'x' });
  expect(await repo.accounts.transfer(tr)).toMatchObject({ id: tr, fromId: bank, toId: cash, amountMinor: 40000, note: 'x' });
  await expect(repo.accounts.updateTransfer({ id: tr, fromId: bank, toId: bank, amountMinor: 1, day: DAY })).rejects.toThrow('Pick two different accounts');
  await expect(repo.accounts.updateTransfer({ id: tr, fromId: bank, toId: save, amountMinor: 0, day: DAY })).rejects.toThrow();
  await expect(repo.accounts.updateTransfer({ id: 999, fromId: bank, toId: save, amountMinor: 5, day: DAY })).rejects.toThrow('Unknown transfer');
  await db.close();
  const { bal } = await balances();
  expect(bal.get('Bank')).toBe(300000 - 40000);
  expect(bal.get('Save')).toBe(0);
  expect(bal.get('Cash')).toBe(40000);
});

test('Activity → a transfer opens its edit screen; a new amount and account show in the list', async () => {
  const { tr, cash } = await seed();
  await renderRouter('./src/app', { initialUrl: '/expenses' });
  await screen.findByTestId(`tx.transfer.${tr}`);
  expect(rowText(tr)).toContain(ar.accMoved('Bank', 'Save'));
  press(`tx.transfer.${tr}`);
  await screen.findByTestId('transferForm');
  fireEvent.changeText(screen.getByTestId('transfer.amount'), '25');
  press(`transfer.to.${cash}`);
  press('transfer.save');
  await screen.findByTestId(`tx.transfer.${tr}`);
  await waitFor(() => expect(rowText(tr)).toContain(ar.accMoved('Bank', 'Cash')));
  expect(rowText(tr)).toContain('25.000');
  expect(rowText(tr)).not.toContain('100.000');
});

test('the same account on both sides is refused on screen and nothing is saved', async () => {
  const { bank, tr } = await seed();
  await renderRouter('./src/app', { initialUrl: `/transfer/${tr}` });
  await screen.findByTestId('transferForm');
  press(`transfer.to.${bank}`);
  expect(screen.getByTestId('transfer.same').props.children).toBe(ar.accTransferSame);
  press('transfer.save');
  // Still on the form: the save was refused before reaching the database.
  await waitFor(() => expect(screen.getByTestId('transferForm')).toBeTruthy());
  expect(screen.getByTestId('transfer.same')).toBeTruthy();
});

test('deleting a transfer removes it from Activity; Undo brings it back', async () => {
  const { tr } = await seed();
  await renderRouter('./src/app', { initialUrl: '/expenses' });
  press((await screen.findByTestId(`tx.transfer.${tr}`)).props.testID);
  await screen.findByTestId('transferForm');
  press('transfer.delete');
  await screen.findByText(ar.accTransferDeleted);
  await waitFor(() => expect(screen.queryByTestId(`tx.transfer.${tr}`)).toBeNull());
  fireEvent.press(screen.getByText(ar.undo));
  await waitFor(() => expect(screen.getAllByText(ar.accMoved('Bank', 'Save')).length).toBeGreaterThan(0));
});

test('a transfer that no longer exists shows a clear message instead of an empty form', async () => {
  await seed();
  await renderRouter('./src/app', { initialUrl: '/transfer/999' });
  await screen.findByText(ar.accTransferGone);
  expect(screen.queryByTestId('transfer.save')).toBeNull();
});

test('a new expense can switch to a refund with no expense behind it; it shows as a refund, not income', async () => {
  await seed();
  await renderRouter('./src/app', { initialUrl: '/expenses' });
  await screen.findByTestId('expenses');
  const { router } = jest.requireActual('expo-router');
  router.push('/expense/new');
  await screen.findByTestId('expenseForm');
  fireEvent.changeText(screen.getByTestId('expense.amount'), '7');
  press('expense.asRefund');
  await screen.findByTestId('expense.refundHint');
  expect(screen.queryByTestId('expense.asRefund')).toBeNull();
  // The amount typed so far is kept.
  expect(screen.getByTestId('expense.amount').props.value).toBe('7');
  const food = screen.getAllByTestId(/^expense\.cat\.\d+$/)[0].props.testID as string;
  press(food);
  press('expense.save');
  const tag = await screen.findByTestId(/^expense\.refundTag\.\d+$/);
  expect(tag).toBeTruthy();
  expect(screen.queryAllByTestId(/^tx\.income\./).length).toBe(1); // only the salary
});

test('the + menu offers a refund with no expense behind it', async () => {
  await seed();
  await renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByTestId('dashboard');
  press('dashboard.addExpense');
  await screen.findByTestId('addMenu');
  press('addMenu.refund');
  await screen.findByTestId('expense.refundHint');
  expect(screen.getByTestId('expense.amount').props.value).toBe('');
});
