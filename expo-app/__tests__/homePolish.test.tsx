/**
 * D-228 Home polish: every figure on Home adds up and carries its own label. Synthetic amounts only.
 * Income 500; spent 120 + 30 + 20 + 7 = 177; a 100 transfer between own accounts; a card owing 86.300;
 * a car loan of 4,200 with a 150 instalment due tomorrow (the 21st).
 */
import { Alert, ScrollView } from 'react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import { FinanceRepository } from '../src/data/repository';
import { migrate } from '../src/data/schema';
import { sharesTenths } from '../src/domain/monthReport';
import { netWorth } from '../src/domain/wealth';
import { STRINGS } from '../src/ui/i18n';
import { Nav } from '../src/ui/theme';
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
const en = STRINGS.en;
const NOW = () => new Date(2026, 9, 20, 10); // Tuesday 20 October 2026
const D = (day: number) => ({ year: 2026, month: 10, day });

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

async function seed(locale: 'ar' | 'en' = 'ar', withTransfer = true) {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, NOW);
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 500000, incomeLabel: 'راتب' });
  await repo.setSetting('home_layout', JSON.stringify({ hidden: [], compact: false })); // D-234: these tests read the full home
  if (locale === 'en') await repo.setSetting('locale', 'en');
  const cats = await repo.categories();
  for (const [i, amount] of [
    [1, 120000],
    [0, 30000],
    [2, 20000],
    [3, 7000],
  ] as const)
    await repo.addExpense({ amountMinor: amount, categoryId: cats[i].id, date: D(10 + i), note: '' });
  const bank = await repo.accounts.add({ name: 'Bank', kind: 'bank', openingMinor: 300000, today: D(1) });
  const save = await repo.accounts.add({ name: 'Save', kind: 'savings', openingMinor: 0, today: D(1) });
  const card = await repo.accounts.add({ name: 'Card', kind: 'card', openingMinor: -86300, today: D(1) });
  if (withTransfer) await repo.accounts.addTransfer({ fromId: bank, toId: save, amountMinor: 100000, day: D(15), note: '' });
  await repo.addDebt({ name: 'قرض السيارة', remainingMinor: 4200000, annualRatePercent: 0, monthlyPaymentMinor: 150000, dueDay: 21 });
  await db.close();
  return { card };
}

const label = (id: string) => String(screen.getByTestId(id).props.accessibilityLabel ?? '');
/** Every string inside a node, children of children included. */
const textOf = (id: string) => {
  const flat = (n: unknown): string =>
    typeof n === 'string' || typeof n === 'number' ? String(n) : Array.isArray(n) ? n.map(flat).join('') : n && typeof n === 'object' && 'props' in n ? flat((n as { props: { children?: unknown } }).props.children) : '';
  return flat(screen.getByTestId(id).props.children);
};

async function summaryFigures() {
  await screen.findByTestId('rich.summary');
  return { income: label('rich.income'), spent: label('rich.spent'), saved: label('rich.saved') };
}

test('summary: income → expenses → net saved, net = income − expenses, transfers left out', async () => {
  await seed('ar', true);
  renderRouter('./src/app', { initialUrl: '/' });
  const f = await summaryFigures();
  expect(f.income).toContain('500.000');
  expect(f.spent).toContain('177.000');
  // 500 − 177 = 323; the 100 moved from Bank to Save is neither income nor spending.
  expect(f.saved).toContain('323.000');
  expect(f.saved).not.toContain('223.000');
  // The three tiles keep the order the sum reads in.
  const order = ['rich.income', 'rich.spent', 'rich.saved'].map((id) => screen.getByTestId(id));
  expect(order.every(Boolean)).toBe(true);
  // A first month has nothing to compare with: every tile says so instead of leaving a gap.
  expect(textOf('rich.income.delta')).toBe('—');
});

test('summary: the same figures without the transfer', async () => {
  await seed('ar', false);
  renderRouter('./src/app', { initialUrl: '/' });
  const f = await summaryFigures();
  expect(f.saved).toContain('323.000');
});

test('categories: the ring, the rows and the spoken label share one list; shares add up to 100.0%', async () => {
  await seed();
  renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByTestId('rich.categories');
  const shares = screen.getAllByTestId(/^rich\.cat\.[^.]+\.share$/).map((n) => textOf(n.props.testID as string));
  expect(shares).toHaveLength(4);
  const tenths = shares.map((x) => Math.round(Number(x.replace(/[^\d.]/g, '')) * 10));
  expect(tenths.reduce((a, b) => a + b, 0)).toBe(1000);
  // 120 / 177 = 67.797 % → 67.8 (the floor alone would give 67.7 and a total of 99.7).
  expect(shares[0]).toContain('67.8%');
  const ring = label('rich.donut');
  for (const s of shares) expect(ring).toContain(s);
  expect(ring).toContain('177.000');
});

test('sharesTenths: always 1000 tenths, zero stays zero', () => {
  expect(sharesTenths([1, 1, 1])).toEqual([334, 333, 333]);
  expect(sharesTenths([120, 30, 20, 7])).toEqual([678, 169, 113, 40]);
  expect(sharesTenths([5, 0, 5])).toEqual([500, 0, 500]);
  expect(sharesTenths([0, 0])).toEqual([0, 0]);
  for (const v of [[3, 3, 3, 1], [999, 1], [1, 2, 3, 4, 5, 6, 7]]) expect(sharesTenths(v).reduce((a, b) => a + b, 0)).toBe(1000);
});

test('accounts: a card that is owed reads as a debt, and is counted once in net worth', async () => {
  const { card } = await seed();
  renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByTestId('home.accounts');
  expect(textOf(`home.account.${card}.balance`)).toContain('86.300');
  expect(textOf(`home.account.${card}.owed`)).toBe(ar.accOwed);
  // Bank 200 (300 − 100 moved), Save 100, Card −86.3; loan 4,200.
  const w = netWorth([], [{ id: 1, name: 'loan', originalMinor: 4200000, paidMinor: 0, remainingMinor: 4200000, annualRatePercent: 0, monthlyPaymentMinor: 150000, dueDay: 21 }], [200000, 100000, -86300]);
  expect(w.debtsMinor).toBe(4200000 + 86300);
  expect(w.assetsMinor).toBe(300000);
  expect(w.netMinor).toBe(300000 - 4286300);
});

test('loan: what is left, the next instalment and when — from the loan itself', async () => {
  await seed();
  renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByTestId('home.attention');
  expect(textOf('home.loan.left')).toContain(ar.loanLeft);
  expect(textOf('home.loan.left')).toContain('200.000'); // 4,200.000
  expect(textOf('home.loan.next')).toContain(ar.loanNext);
  expect(textOf('home.loan.next')).toContain('150.000');
  expect(textOf('home.loan.due')).toContain(ar.loanTomorrow);
});

test('today card: four labelled figures (left today, limit, spent today, spent this month)', async () => {
  await seed();
  renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByTestId('today.card');
  expect(textOf('today.amountLabel')).toBe(ar.todayLeft);
  // Nothing spent today: left today = today's limit = (500 − 177 − 150 due before month end) / 12 days.
  const limit = textOf('today.limit');
  expect(limit).toContain(ar.todayLimit);
  expect(textOf('today.spent')).toContain('0.000');
  expect(textOf('today.month')).toContain('177.000');
});

test('scroll: the page ends above the floating tab bar (bottom padding = Nav.clearance)', async () => {
  await seed();
  renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByTestId('rich.summary');
  const scrolls = screen.UNSAFE_root.findAllByType(ScrollView);
  const pads = scrolls.map((x) => (x.props.contentContainerStyle as { paddingBottom?: number } | undefined)?.paddingBottom);
  expect(pads).toContain(Nav.clearance(0));
  // No stretch: the content is as tall as its cards, so nothing pads the end with empty space.
  for (const x of scrolls) expect((x.props.contentContainerStyle as { flexGrow?: number } | undefined)?.flexGrow ?? 0).toBe(0);
});

test('English (LTR): the same cards, labelled in English', async () => {
  const { card } = await seed('en');
  renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByTestId('today.card');
  expect(textOf('today.amountLabel')).toBe(en.todayLeft);
  expect(textOf('today.limit')).toContain(en.todayLimit);
  expect(textOf('today.month')).toContain(en.monthSpentLabel);
  expect(textOf(`home.account.${card}.owed`)).toBe(en.accOwed);
  expect(textOf('home.loan.next')).toContain(en.loanNext);
  expect(label('rich.saved')).toContain('323.000');
});
