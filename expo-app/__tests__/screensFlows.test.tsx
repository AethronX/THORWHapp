/**
 * End-to-end flows for the screens with the least coverage (pre-release
 * sweep): income, categories, persona, ask, settings, reminders, and the
 * month carry-over (D-082) on the real routes, controller and SQLite.
 * Every amount is synthetic.
 */
import { Alert, Dimensions, Share, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { within } from '@testing-library/react-native';

import { FinanceRepository } from '../src/data/repository';
import { migrate } from '../src/data/schema';
import { STRINGS } from '../src/ui/i18n';
import { SqlJsDriver } from './helpers/sqlJsDriver';
import { dark, light } from '../src/ui/theme';
import { CATEGORY_ICON_LIBRARY } from '../src/ui/categoryIcons';

const ICON_CODE = (key: string) => String(CATEGORY_ICON_LIBRARY.find((e) => e.key === key)!.code);

jest.setTimeout(60000);

const mockDriver = { current: new SqlJsDriver() };
const mockShareAsync = jest.fn(async (..._a: unknown[]) => undefined);
jest.mock('expo-sharing', () => ({ isAvailableAsync: async () => true, shareAsync: (...a: unknown[]) => mockShareAsync(...a) }));
jest.mock('react-native-view-shot', () => ({ captureRef: async () => 'file:///card.png' }));
jest.mock('../src/core/currency', () => ({ ...jest.requireActual('../src/core/currency'), CLASSIC_SIGN_BY_DEFAULT: true }));
jest.mock('../src/data/expoDb', () => ({
  expoDbDriver: {
    open: () => mockDriver.current.open(),
    destroy: () => mockDriver.current.destroy(),
  },
}));
jest.mock('expo-file-system', () => ({ Paths: { cache: 'file:///cache' }, File: class {} }));
jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  hasHardwareAsync: async () => true,
  getEnrolledLevelAsync: async () => 3,
  authenticateAsync: async () => ({ success: true }),
}));
jest.mock('@react-native-community/datetimepicker', () => ({ __esModule: true, default: () => null, DateTimePickerAndroid: { open: jest.fn() } }));
// The reminders layer is tested on its own (notifier.test.ts); here: permission granted.
const mockNotifier = { available: true, granted: true };
jest.mock('../src/ui/notifier', () => ({
  remindersAvailable: () => mockNotifier.available,
  permission: async () => (!mockNotifier.available ? 'unsupported' : mockNotifier.granted ? 'granted' : 'denied'),
  requestPermission: async () => mockNotifier.available && mockNotifier.granted,
  reschedule: jest.fn(async () => undefined),
  onReminderOpened: () => () => undefined,
  ROUTE: {},
}));

const mockPick = { text: null as string | null };
jest.mock('../src/features/settings/exportData', () => ({
  ...jest.requireActual('../src/features/settings/exportData'),
  pickBackupText: async () => mockPick.text,
}));

const ar = STRINGS.ar;
// Wednesday 9 December 2026.
const NOW = () => new Date(2026, 11, 9, 10);

let alertSpy: jest.SpyInstance;
/** Answers the next confirm() with its confirm button. */
const acceptAlerts = () =>
  alertSpy.mockImplementation((_t, _b, buttons?: { style?: string; onPress?: () => void }[]) => {
    buttons?.find((b) => b.style !== 'cancel')?.onPress?.();
  });
beforeEach(() => {
  mockDriver.current = new SqlJsDriver();
  mockNotifier.available = true;
  mockNotifier.granted = true;
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  jest.setSystemTime(NOW());
});
afterEach(() => {
  alertSpy.mockRestore();
  jest.useRealTimers();
});

const open = (url: string) => renderRouter('./src/app', { initialUrl: url });
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const typeIn = (id: string, v: string) => fireEvent.changeText(screen.getByTestId(id), v);
const allText = () => JSON.stringify(screen.toJSON());

/** Onboarded, OMR, salary 1,000 this month unless `income` is null; `expenses` per [key, omr, month, day]. */
async function seed(opts: { income?: number | null; prevIncome?: number; expenses?: [string, number, number, number, string?][] } = {}) {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, NOW);
  const income = opts.income === undefined ? 1000 : opts.income;
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 12 }, incomeMinor: (income ?? 0) * 1000, incomeLabel: 'راتب' });
  await repo.setSetting('home_layout', JSON.stringify({ hidden: [], compact: false })); // D-234: these tests read the full home
  // D-223: the dashboard is the default home; these flows exercise the simple home, which stays a choice.
  await repo.setSetting('home_style', 'simple');
  if (income === null) for (const i of await repo.incomesFor({ year: 2026, month: 12 })) await repo.deleteIncome(i.id);
  if (opts.prevIncome) await repo.addIncome({ year: 2026, month: 11 }, opts.prevIncome * 1000, 'راتب');
  const cat = new Map((await repo.categories()).map((c) => [c.key, c.id]));
  for (const [key, omr, month, day, note] of opts.expenses ?? []) await repo.addExpense({ amountMinor: omr * 1000, categoryId: cat.get(key as never)!, date: { year: 2026, month, day }, note: note ?? '' });
  await db.close();
  return cat;
}

describe('income', () => {
  test('add a second line, edit it, delete it; the total follows', async () => {
    await seed();
    open('/income');
    await screen.findByTestId('income');
    expect(allText()).toContain('1,000.000');
    press('income.add');
    typeIn('income.editor.amount', '250');
    typeIn('income.editor.text', 'عمل حر');
    press('income.editor.save');
    await waitFor(() => expect(allText()).toContain('1,250.000'));
    const row = screen.getAllByTestId(/^income\.row\./).at(-1)!;
    fireEvent.press(row);
    typeIn('income.editor.amount', '300');
    press('income.editor.save');
    await waitFor(() => expect(allText()).toContain('1,300.000'));
    acceptAlerts();
    fireEvent.press(screen.getAllByTestId(/^income\.row\./).at(-1)!);
    press('income.editor.delete');
    await waitFor(() => expect(screen.getAllByTestId(/^income\.row\./)).toHaveLength(1));
    expect(allText()).toContain('1,000.000');
  });

  test('an empty amount is refused, not saved as zero', async () => {
    await seed();
    open('/income');
    await screen.findByTestId('income');
    press('income.add');
    typeIn('income.editor.amount', '');
    press('income.editor.save');
    await act(async () => undefined);
    expect(screen.getByTestId('income.editor')).toBeTruthy();
    expect(screen.getAllByTestId(/^income\.row\./)).toHaveLength(1);
  });

  test('a new month without income offers last month’s and copies it', async () => {
    await seed({ income: null, prevIncome: 900 });
    open('/income');
    await screen.findByTestId('income.copy');
    press('income.copy');
    await waitFor(() => expect(screen.getAllByTestId(/^income\.row\./)).toHaveLength(1));
    expect(allText()).toContain('900.000');
  });
});

describe('fixed monthly payments (D-173)', () => {
  test('add one from More → Fixed payments, see it listed, stop it', async () => {
    await seed();
    open('/more');
    await screen.findByTestId('more');
    press('more.recurring');
    await screen.findByTestId('recurring');
    expect(allText()).toContain(ar.fixedEmpty);
    press('recurring.add');
    typeIn('recurring.amount', '150');
    typeIn('recurring.note', 'إيجار');
    press('recurring.day.25');
    press('recurring.save');
    await waitFor(() => expect(screen.getAllByTestId(/^recurring\.item\./)).toHaveLength(1));
    expect(allText()).toContain('150.000');
    expect(allText()).toContain(ar.fixedEveryMonth('', 25).trim().replace(/^·\s*/, ''));
    acceptAlerts();
    fireEvent.press(screen.getAllByTestId(/^recurring\.stop\./)[0]);
    await waitFor(() => expect(screen.queryAllByTestId(/^recurring\.item\./)).toHaveLength(0));
  });
});

describe('accounts (D-177)', () => {
  test('the + on the accounts tab leads with a new account (D-186)', async () => {
    await seed();
    open('/accounts');
    await screen.findByTestId('accounts');
    press('tabs.add');
    press('addMenu.smart.account');
    await screen.findByTestId('accounts.form');
  });

  test('accounts tab: add two, move money between them, the net stays the same', async () => {
    await seed();
    open('/more');
    await screen.findByTestId('more');
    press('more.accounts');
    await screen.findByTestId('accounts');
    expect(allText()).toContain(ar.accEmpty);
    press('accounts.add');
    typeIn('accounts.name', 'بنك مسقط');
    typeIn('accounts.amount', '500');
    press('accounts.save');
    await waitFor(() => expect(screen.getAllByTestId(/^accounts\.item\./)).toHaveLength(1));
    press('accounts.add');
    typeIn('accounts.name', 'ادخار');
    press('accounts.kind.savings');
    press('accounts.save');
    await waitFor(() => expect(screen.getAllByTestId(/^accounts\.item\./)).toHaveLength(2));
    expect(allText()).toContain('500.000');
    press('accounts.move');
    typeIn('accounts.amount', '120');
    press('accounts.moveSave');
    await waitFor(() => expect(screen.getByTestId('accounts.transfers')).toBeTruthy());
    expect(allText()).toContain('380.000');
    expect(allText()).toContain('120.000');
  });
});

describe('CSV import (D-175)', () => {
  test('Settings → import: confirm shows what is added, expenses appear, importing the same file again adds nothing', async () => {
    await seed();
    mockPick.text = 'التاريخ,التصنيف,المبلغ,العملة,ملاحظة\n2026-12-01,طعام,2.500,OMR,قهوة\n2026-12-02,,10.000,OMR,بنزين\n2027-05-01,,1,OMR,مستقبل';
    open('/settings');
    await screen.findByTestId('settings.importCsv');
    acceptAlerts();
    press('settings.importCsv');
    await waitFor(() => expect(alertSpy).toHaveBeenCalled());
    expect(JSON.stringify(alertSpy.mock.calls)).toContain('12.500'); // preview total of the two readable rows
    // The confirm was accepted: the rows show up in the list (this also waits for the write).
    act(() => router.push('/expenses'));
    expect(await screen.findByText(/قهوة/)).toBeTruthy();
    expect(screen.getByText(/بنزين/)).toBeTruthy();
    expect(screen.queryByText(/مستقبل/)).toBeNull(); // a future date is unreadable, never added
    // The same file again: both rows are already here, nothing is added.
    act(() => router.push('/settings'));
    await screen.findByTestId('settings.importCsv');
    alertSpy.mockClear();
    press('settings.importCsv');
    await waitFor(() => expect(alertSpy).toHaveBeenCalled());
    expect(JSON.stringify(alertSpy.mock.calls)).toContain(JSON.stringify(ar.importNothingNew(2, 1, 0)).slice(1, -1));
  });
});

describe('month carry-over (D-082) on the home screen', () => {
  test('November’s leftover keeps the day figure alive before December’s salary', async () => {
    await seed({ income: null, prevIncome: 1000, expenses: [['food', 600, 11, 10]] });
    open('/');
    await screen.findByTestId('dashboard');
    expect(screen.getByTestId('summary.today')).toBeTruthy();
    // 400 left over, 0 spent in December, 23 days left (9–31 December);
    // «ملخصك» names it as carried over (D-116: the month's figures live there).
    await act(async () => router.push('/summary'));
    await screen.findByTestId('summary');
    expect(allText()).toContain('400.000');
    expect(allText()).toContain(ar.carriedShort);
    await act(async () => router.back());
    await screen.findByTestId('dashboard');
    press('summary.why');
    await screen.findByTestId('why.carried');
    expect(screen.getByTestId('why.result')).toBeTruthy();
  });

  test('the headline is the remaining balance; the sum behind it is on its own page (D-146/D-148)', async () => {
    await seed({ income: null, prevIncome: 1000, expenses: [['food', 600, 11, 10]] });
    open('/');
    await screen.findByTestId('dashboard');
    expect(allText()).toContain('400.000'); // 400 left over from November is all December has so far
    expect(screen.queryByTestId('summary.breakdown')).toBeNull();
    press('summary.why');
    await screen.findByTestId('why.carried');
    expect(within(screen.getByTestId('why.carried')).getByText(/400\.000/)).toBeTruthy();
  });
  test('the carried amount can be set by hand and put back to automatic (D-153)', async () => {
    await seed({ income: null, prevIncome: 1000, expenses: [['food', 600, 11, 10]] });
    open('/');
    await screen.findByTestId('dashboard');
    press('summary.why');
    await screen.findByTestId('why.carried');
    press('carry.edit');
    typeIn('carry.editor.amount', '95.938');
    press('carry.editor.save');
    await waitFor(() => expect(within(screen.getByTestId('why.carried')).getByText(/95\.938/)).toBeTruthy());
    press('carry.auto');
    await waitFor(() => expect(within(screen.getByTestId('why.carried')).getByText(/400\.000/)).toBeTruthy());
    expect(screen.queryByTestId('carry.auto')).toBeNull();
  });
  test('an overspent November carries nothing into December', async () => {
    await seed({ income: null, prevIncome: 500, expenses: [['food', 800, 11, 10]] });
    open('/');
    await screen.findByTestId('dashboard');
    expect(screen.queryByTestId('summary.today')).toBeNull();
    expect(allText()).not.toContain(ar.carriedShort);
  });
});

describe('customize home (D-232)', () => {
  // A switch reports its new value, not a press.
  const flip = (id: string) => fireEvent(screen.getByTestId(id), 'valueChange', true);
  test('Settings opens the screen; turning sections off hides them on the home', async () => {
    await seed({ expenses: [['food', 30, 12, 2], ['transport', 20, 12, 3]] });
    open('/settings');
    await screen.findByTestId('settings');
    press('settings.homeStyle.rich');
    press('settings.customizeHome');
    await screen.findByTestId('customizeHome');
    flip('customizeHome.categories');
    flip('customizeHome.recent');
    await act(async () => router.navigate('/'));
    await screen.findByTestId('rich.hero');
    expect(screen.getByTestId('rich.summary')).toBeTruthy();
    expect(screen.queryByTestId('rich.categories')).toBeNull();
    expect(screen.queryByTestId('home.recent')).toBeNull();
    // Back on the screen the change reads as a custom layout, and the stored value survives a reload.
    await act(async () => router.navigate('/customize-home'));
    expect(screen.getByTestId('customizeHome.preset.custom')).toBeTruthy();
  });

  test('the minimal preset keeps the headline and attention; «less detail» drops the secondary lines; reset restores everything', async () => {
    await seed({ expenses: [['food', 30, 12, 2], ['transport', 20, 12, 3]] });
    open('/settings');
    await screen.findByTestId('settings');
    press('settings.homeStyle.rich');
    press('settings.customizeHome');
    await screen.findByTestId('customizeHome');
    press('customizeHome.preset.minimal');
    await act(async () => router.navigate('/'));
    await screen.findByTestId('rich.hero');
    expect(screen.queryByTestId('rich.summary')).toBeNull();
    expect(screen.queryByTestId('rich.categories')).toBeNull();
    expect(screen.queryByTestId('rich.accounts')).toBeNull();
    expect(screen.queryByTestId('rich.monthIncome')).toBeNull();
    await act(async () => router.navigate('/customize-home'));
    press('customizeHome.reset');
    await act(async () => router.navigate('/'));
    await screen.findByTestId('rich.hero');
    expect(screen.getByTestId('rich.summary')).toBeTruthy();
    expect(screen.getByTestId('rich.categories')).toBeTruthy();
  });

  test('«less detail» alone keeps every section but drops the lines under the month figures', async () => {
    await seed({ expenses: [['food', 30, 12, 2], ['transport', 20, 12, 3]] });
    open('/settings');
    await screen.findByTestId('settings');
    press('settings.homeStyle.rich');
    press('settings.customizeHome');
    await screen.findByTestId('customizeHome');
    flip('customizeHome.compact');
    await act(async () => router.navigate('/'));
    await screen.findByTestId('rich.hero');
    expect(screen.getByTestId('rich.summary')).toBeTruthy();
    expect(screen.queryByTestId('rich.spent.delta')).toBeNull();
  });
});

describe('detailed home (D-212 trial)', () => {
  test('Settings switches home to the detailed layout and back', async () => {
    await seed({ expenses: [['food', 30, 12, 2], ['transport', 20, 12, 3]] });
    open('/settings');
    await screen.findByTestId('settings');
    press('settings.homeStyle.rich');
    await waitFor(() => expect(screen.getByTestId('settings.homeStyle.rich').props.accessibilityState?.selected ?? screen.getByTestId('settings.homeStyle.rich').props.accessibilityState?.checked).toBe(true));
    await act(async () => router.navigate('/'));
    await screen.findByTestId('rich.hero');
    expect(screen.getByTestId('rich.summary')).toBeTruthy();
    expect(screen.getByTestId('rich.categories')).toBeTruthy();
    // D-226: with nothing owned recorded, the headline is the month's remaining, so the card beside it shows income.
    expect(screen.getByTestId('rich.monthIncome')).toBeTruthy();
    await act(async () => router.navigate('/settings'));
    press('settings.homeStyle.simple');
    await act(async () => router.navigate('/'));
    await screen.findByTestId('summary.today');
  });

  test('D-223: a fresh install opens on the dashboard — net worth first, accounts in it, then the month', async () => {
    const db = await mockDriver.current.open();
    await migrate(db);
    const repo = new FinanceRepository(db, NOW);
    await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 12 }, incomeMinor: 1_000_000, incomeLabel: 'راتب' });
    await repo.setSetting('home_layout', JSON.stringify({ hidden: [], compact: false })); // D-234: these tests read the full home
    await repo.accounts.add({ name: 'بنك', kind: 'bank', openingMinor: 500_000, today: { year: 2026, month: 12, day: 1 } });
    await repo.addDebt({ name: 'قرض', remainingMinor: 200_000, annualRatePercent: 0, monthlyPaymentMinor: 0, dueDay: null });
    await db.close();
    open('/');
    await screen.findByTestId('rich.inAccounts');
    // D-233: the headline is the money left in the accounts; net worth (500 + the month's income − 200 owed, as on the wealth screen) is its own card.
    expect(screen.getByTestId('rich.netWorth')).toBeTruthy();
    expect(screen.queryByTestId('rich.equation')).toBeNull();
    expect(String(screen.getByTestId('rich.inAccounts').props.accessibilityLabel)).toContain(ar.heroSpendable);
    expect(screen.getByTestId('rich.budgetLeft')).toBeTruthy();
    expect(screen.getByTestId('home.accounts')).toBeTruthy();
    press('home.profile');
    await screen.findByTestId('more');
    // The simple home says the same: the big number is what is left in the accounts, and the month-remainder explainer is not offered for it.
    await act(async () => router.navigate('/settings'));
    press('settings.homeStyle.simple');
    await act(async () => router.navigate('/'));
    await screen.findByTestId('summary.today');
    expect(screen.getAllByText(ar.heroSpendable).length).toBeGreaterThan(0);
    expect(screen.queryByTestId('summary.why')).toBeNull();
    // D-237: the simple home keeps its door to «ملفك» / settings, so the style can always be switched back.
    expect(screen.getByTestId('home.profile')).toBeTruthy();
  });

  test('a summary tile is calm (no decorative curve, D-222) and opens its trend page (D-214)', async () => {
    await seed({ expenses: [['food', 30, 12, 2], ['transport', 20, 12, 3]] });
    open('/settings');
    await screen.findByTestId('settings');
    press('settings.homeStyle.rich');
    await waitFor(() => expect(screen.getByTestId('settings.homeStyle.rich').props.accessibilityState?.selected ?? screen.getByTestId('settings.homeStyle.rich').props.accessibilityState?.checked).toBe(true));
    await act(async () => router.navigate('/'));
    await screen.findByTestId('rich.spent');
    expect(screen.queryByTestId('rich.spent.spark', { includeHiddenElements: true })).toBeNull();
    press('rich.spent');
    await screen.findByTestId('trend');
    expect(screen.getByTestId('trend.chart')).toBeTruthy();
    expect(screen.getByTestId('trend.stat.avg')).toBeTruthy();
    expect(screen.getByTestId('trend.list')).toBeTruthy();
    // One month of records: the month, day by day, is shown first; the months view explains itself.
    expect(screen.getByTestId('trend.period.month').props.accessibilityState?.selected).toBe(true);
    // Reading a point (here via the screen reader's adjust action) moves the headline to it (D-215).
    const before = screen.getByTestId('trend.caption').props.children;
    fireEvent(screen.getByTestId('trend.chart'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    await waitFor(() => expect(screen.getByTestId('trend.caption').props.children).not.toBe(before));
    press('trend.period.months');
    await screen.findByTestId('trend.needsHistory');
    expect(screen.getByTestId('trend.stats')).toBeTruthy();
    await act(async () => router.navigate({ pathname: '/trend', params: { kind: 'income' } }));
    await waitFor(() => expect(screen.queryByTestId('trend.period.month')).toBeNull());
    expect(screen.getByTestId('trend.period.months')).toBeTruthy();
    expect(screen.getByTestId('trend.list')).toBeTruthy();
  });
});

describe('categories', () => {
  test('a suggestion fills the name and icon; the picker changes it; the home shortcut shows it (D-188)', async () => {
    await seed();
    open('/categories');
    await screen.findByTestId('categories');
    press('categories.add');
    press('category.suggest.ciScissors');
    press('category.icons.toggle');
    typeIn('category.emoji', '🦄');
    await screen.findByText(ar.categoryEmojiNone);
    typeIn('category.emoji', '☕');
    await waitFor(() => expect(screen.queryByText(ar.categoryEmojiNone)).toBeNull());
    press('category.icon.' + ICON_CODE('ciCoffee'));
    typeIn('category.name', 'حلاقة وصالون');
    press('category.save');
    await screen.findByText('حلاقة وصالون');
  });

  test('a built-in category changes its icon and keeps its translated name (D-211)', async () => {
    await seed();
    open('/categories');
    await screen.findByTestId('categories');
    const first = screen.getAllByTestId(/^category\.rename\./)[0].props.testID as string;
    press(first);
    press('category.icons.toggle');
    press('category.icon.' + ICON_CODE('ciScissors'));
    press('category.save');
    await screen.findByTestId('categories.add');
    expect(screen.queryByText(ar.errNameEmpty)).toBeNull();
    expect(screen.getAllByTestId(/^category\.rename\./).length).toBeGreaterThan(5);
  });

  test('the categories page opens straight on «add» from the chip link (D-211)', async () => {
    await seed();
    open('/categories?add=1');
    await screen.findByTestId('category.name');
  });

  test('add, rename, and delete a custom category; an empty name is refused', async () => {
    await seed();
    open('/categories');
    await screen.findByTestId('categories');
    press('categories.add');
    press('category.save');
    await screen.findByText(ar.errNameEmpty);
    typeIn('category.name', 'هدايا');
    press('category.save');
    await screen.findByText('هدايا');
    const id = screen
      .getAllByTestId(/^category\.rename\./)
      .map((x) => x.props.testID as string)
      .at(-1)!
      .split('.')
      .at(-1);
    press(`category.rename.${id}`);
    typeIn('category.name', 'هدايا وعزائم');
    press('category.save');
    await screen.findByText('هدايا وعزائم');
    acceptAlerts();
    press(`category.rename.${id}`);
    press(`category.delete.${id}`);
    await waitFor(() => expect(screen.queryByText('هدايا وعزائم')).toBeNull());
  });

  test('a category with expenses is archived, not deleted, and the user is told', async () => {
    const cat = await seed({ expenses: [['food', 5, 12, 2]] });
    open('/categories');
    await screen.findByTestId('categories');
    acceptAlerts();
    press(`category.rename.${cat.get('food' as never)}`);
    press(`category.delete.${cat.get('food' as never)}`);
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith(ar.categoryArchivedNote));
  });
});

describe('ask', () => {
  test('a typed question gets an answer card; suggestions are offered', async () => {
    await seed({ expenses: [['food', 12, 12, 3], ['food', 8, 12, 7]] });
    open('/ask');
    await screen.findByTestId('ask');
    expect(screen.getByTestId('ask.try')).toBeTruthy();
    typeIn('ask.input', 'كم صرفت على الأكل هذا الشهر؟');
    press('ask.send');
    await screen.findByTestId('ask.answer.0');
    expect(allText()).toContain('20.000');
  });

  test('nonsense gets "didn’t understand" plus examples, not a made-up number', async () => {
    await seed();
    open('/ask');
    await screen.findByTestId('ask');
    typeIn('ask.input', 'قوس قزح');
    press('ask.send');
    await screen.findByTestId('ask.answer.0');
    expect(allText()).toContain(ar.askUnknown);
  });

  test('the send button stays off for an empty question', async () => {
    await seed();
    open('/ask');
    await screen.findByTestId('ask');
    typeIn('ask.input', '   ');
    press('ask.send');
    expect(screen.queryByTestId('ask.answer.0')).toBeNull();
  });
});

describe('reminders', () => {
  test('settings → reminders: off by default, on asks permission, kinds and morning time show', async () => {
    await seed();
    open('/settings');
    await screen.findByTestId('settings');
    press('settings.notifications');
    await screen.findByTestId('notifications');
    expect(screen.getByTestId('notify.enabled').props.value).toBe(false);
    expect(screen.queryByTestId('notify.kinds')).toBeNull();
    fireEvent(screen.getByTestId('notify.enabled'), 'valueChange', true);
    await screen.findByTestId('notify.kinds');
    expect(screen.queryByTestId('notify.morningAt')).toBeNull();
    fireEvent(screen.getByTestId('notify.kind.morning'), 'valueChange', true);
    // Four times, all outside quiet hours; picking one is kept.
    await screen.findByTestId('notify.morningAt.480');
    press('notify.morningAt.570');
    await waitFor(() => expect(screen.getByTestId('notify.morningAt.570').props.accessibilityState.selected).toBe(true));
  });

  test('permission refused: stays off and says where to turn it on', async () => {
    mockNotifier.granted = false;
    await seed();
    open('/notifications');
    await screen.findByTestId('notifications');
    fireEvent(screen.getByTestId('notify.enabled'), 'valueChange', true);
    await screen.findByTestId('notify.denied');
    expect(screen.getByTestId('notify.enabled').props.value).toBe(false);
  });

  test('an older app build without reminders: a clear note and the switch disabled', async () => {
    mockNotifier.available = false;
    await seed();
    open('/notifications');
    await screen.findByTestId('notify.unavailable');
    expect(screen.getByTestId('notify.enabled').props.disabled).toBe(true);
  });
});

describe('settings', () => {
  test('every row opens or toggles without an error', async () => {
    await seed();
    // D-128: «المزيد» lists the pages; each row opens its page and back returns.
    open('/more');
    await screen.findByTestId('more');
    for (const [row, target] of [
      ['more.budgets', 'budgets'],
      ['more.goals', 'goals'],
      ['more.summary', 'summary'],
      ['more.wealth', 'wealth'],
      ['more.review', 'review'],
      ['more.money', 'money'],
      ['more.ask', 'ask'],
      ['more.plan', 'plan'],
      ['more.guide', 'guide'],
      ['more.settings', 'settings'],
    ] as const) {
      if (row === 'more.review') press('more.advanced'); // D-169: the less common pages sit behind one row
      press(row);
      await screen.findByTestId(target);
      // budgets, goals, summary and wealth are tabs (D-185): go back to «المزيد» by route rather than history.
      if (['budgets', 'goals', 'summary', 'wealth'].includes(target)) await act(async () => router.navigate('/more'));
      else act(() => router.back());
      await screen.findByTestId('more');
    }
    // Income is reached from the Transactions tab; categories from the settings page.
    await act(() => router.push('/expenses'));
    await screen.findByTestId('expenses.income');
    press('expenses.income');
    await screen.findByTestId('income');
    await act(() => router.push('/settings'));
    await screen.findByTestId('settings.categories');
    press('settings.categories');
    await screen.findByTestId('categories');
    act(() => router.back());
    await screen.findByTestId('settings.hideAmounts');
    press('settings.hideAmounts');
    press('settings.haptics');
    expect(alertSpy).not.toHaveBeenCalledWith(ar.errGeneric);
  });
});

describe('home: every control opens something (D-090)', () => {
  test.each([
    ['home.recent.all', '/expenses', '/'],
    ['home.month.details', '/analytics', '/summary'], // on «ملخصك» since D-116
  ])('%s opens %s', async (id, path, from) => {
    await seed({ expenses: [['food', 5, 12, 8]] });
    const r = await open(from);
    await screen.findByTestId(id);
    press(id);
    await waitFor(() => expect(r.getPathname()).toBe(path));
  });

  test('no income yet: home says so and offers to add it, instead of a bare zero', async () => {
    await seed({ income: null });
    const r = await open('/');
    expect((await screen.findByTestId('home.incomeHint')).props.children).toBe(STRINGS.ar.homeIncomeHint);
    expect(screen.queryByTestId('summary.why')).toBeNull();
    press('home.addIncome');
    await waitFor(() => expect(r.getPathname()).toBe('/income'));
  });

  test('a long press on + adds an expense directly; a tap opens the add panel (D-091)', async () => {
    await seed({ expenses: [['food', 5, 12, 9]] });
    open('/');
    await screen.findByTestId('dashboard');
    fireEvent(screen.getByTestId('dashboard.addExpense'), 'longPress');
    await screen.findByTestId('quickAdd');

    const r = await open('/');
    await screen.findByTestId('dashboard');
    press('dashboard.addExpense');
    await screen.findByTestId('addMenu');
    // Income is recorded, so the suggestion is not income; whatever it suggests is not repeated as a tile.
    expect(screen.queryByTestId('addMenu.smart.income')).toBeNull();
    expect(allText()).toContain(ar.addMenuSmart);
    expect(screen.getByTestId('addMenu.income')).toBeTruthy();
    const smartIsExpense = screen.queryByTestId('addMenu.smart.expense') != null;
    expect(screen.queryByTestId('addMenu.expense') == null).toBe(smartIsExpense);
    press('addMenu.debt');
    await waitFor(() => expect(r.getPathname()).toBe('/debt/new'));
  });

  test('with no salary yet this month, the panel puts income first', async () => {
    await seed({ income: null });
    open('/');
    await screen.findByTestId('dashboard');
    press('dashboard.addExpense');
    await screen.findByTestId('addMenu.smart.income');
    expect(screen.getByTestId('addMenu.expense')).toBeTruthy();
    press('addMenu.close');
    await waitFor(() => expect(screen.queryByTestId('addMenu')).toBeNull());
  });
});

describe('one-tap bills (D-103)', () => {
  test('a monthly bill due now is offered on home, and recorded with one tap', async () => {
    await seed({ expenses: [['housing', 350, 10, 8], ['housing', 350, 11, 9]] });
    open('/');
    await screen.findByTestId('dashboard');
    const offer = await screen.findByTestId('quickBar.due.0');
    expect(offer.props.accessibilityLabel).toBe(ar.recordDue('السكن', '\u200E350.000\u200E\u00A0ر.ع.'));
    press('quickBar.due.0');
    await waitFor(() => expect(screen.queryByTestId('quickBar.due.0')).toBeNull());
    // It went in as an expense this month.
    await act(() => router.push('/expenses'));
    await screen.findByTestId('expenses');
    expect(screen.getAllByText(/350\.000/).length).toBeGreaterThan(0);
  });

  test('nothing is offered when the bill is already recorded this month, or not due yet', async () => {
    await seed({ expenses: [['housing', 350, 10, 20], ['housing', 350, 11, 20]] });
    open('/');
    await screen.findByTestId('dashboard');
    await screen.findByTestId('quickBar');
    expect(screen.queryByTestId('quickBar.due.0')).toBeNull();
  });
});

describe('one look on every page (D-104)', () => {
  test('a pushed page wears the green band with its title and a back button that goes back', async () => {
    await seed();
    open('/');
    await screen.findByTestId('dashboard');
    expect(screen.queryByTestId('header.back')).toBeNull();
    // D-185/D-190: tabs are not pushed pages, so push the invest page.
    await act(() => router.push('/invest'));
    await screen.findByTestId('invest');
    expect(screen.getByLabelText(ar.back)).toBeTruthy();
    expect(screen.getAllByText(ar.investTitle).length).toBeGreaterThan(0);
    press('header.back');
    await screen.findByTestId('dashboard');
  });

  test('a sheet gets a close button, and an edit form shows its own title', async () => {
    await seed();
    open('/goal/new');
    await screen.findByTestId('goalForm');
    expect(screen.getByTestId('modal.cancel').props.accessibilityLabel).toBe(ar.cancel);
    expect(screen.getAllByText(ar.addGoal).length).toBeGreaterThan(0);
    expect(screen.queryByTestId('header.back')).toBeNull();
  });
});

describe('faster entry (D-107)', () => {
  test('the full expense form lists the categories this person uses most first', async () => {
    await seed({ expenses: [['transport', 5, 11, 2], ['transport', 6, 11, 3], ['transport', 7, 11, 4], ['food', 3, 11, 5]] });
    open('/expense/new');
    await screen.findByTestId('expenseForm');
    const radios = screen.getAllByRole('radio').filter((x) => String(x.props.testID).startsWith('expense.cat.'));
    expect(within(radios[0]).getByText('المواصلات والوقود')).toBeTruthy();
    expect(within(radios[1]).getByText('الطعام والبقالة')).toBeTruthy();
  });
});

describe('choosing the date of an expense (D-144)', () => {
  test('a field opens a calendar sheet; a shortcut or a day picks the date and closes it', async () => {
    await seed({ expenses: [['food', 5, 11, 20]] });
    open('/expense/new');
    await screen.findByTestId('expenseForm');
    expect(screen.queryByTestId('expense.date.sheet')).toBeNull();
    press('expense.date');
    await screen.findByTestId('expense.date.sheet');
    // «Yesterday» is one tap away inside the sheet.
    press('expense.date.short.1');
    await waitFor(() => expect(screen.queryByTestId('expense.date.sheet')).toBeNull());
    expect(JSON.stringify(screen.toJSON())).toContain('8 ديسمبر 2026');
    // Months can be walked back; days after today stay disabled.
    press('expense.date');
    await screen.findByTestId('expense.date.sheet');
    expect(screen.getByTestId('expense.date.next').props.accessibilityState.disabled).toBe(true);
    press('expense.date.prev');
    expect(within(screen.getByTestId('expense.date.month')).getByText(/نوفمبر 2026/)).toBeTruthy();
    press('expense.date.day.2026-11-20');
    await waitFor(() => expect(screen.queryByTestId('expense.date.sheet')).toBeNull());
    expect(JSON.stringify(screen.toJSON())).toContain('20 نوفمبر 2026');
  });
});

describe('less reading (D-109)', () => {
  test('explanations sit on their own page, one tap from the header (D-116)', async () => {
    await seed({ expenses: [['food', 5, 11, 2]] });
    open('/money');
    await screen.findByTestId('money');
    press('header.guide');
    await screen.findByTestId('guide');
    expect(screen.getByTestId('guide.money')).toBeTruthy();
    // Only the topic asked for; the rest is one tap away.
    expect(screen.queryByTestId('guide.plan')).toBeNull();
    press('guide.all');
    expect(await screen.findByTestId('guide.plan')).toBeTruthy();
  });
});

describe('hidden features (D-191)', () => {
  test('investing shows in no menu, tile or button while hidden, but its page still opens by link', async () => {
    await seed();
    open('/more');
    await screen.findByTestId('more');
    press('more.advanced');
    expect(screen.queryByTestId('more.invest')).toBeNull();
    press('more.wealth');
    await screen.findByTestId('wealth');
    expect(screen.queryByTestId('wealth.invest')).toBeNull();
    await act(() => router.push('/invest'));
    expect(await screen.findByTestId('invest')).toBeTruthy();
  });
});

describe('the daily loop (D-192)', () => {
  test('home shows seven stamps; recording today fills the last one and the line says so', async () => {
    await seed({ expenses: [['food', 2, 12, 7], ['food', 3, 12, 8]] });
    open('/');
    await screen.findByTestId('home.stamps');
    expect(screen.getByTestId('home.stamps.line').props.children).toBe(ar.loopOpen);
    expect(screen.getByTestId('home.stamps.next')).toBeTruthy();
    press('quickBar.noSpend');
    await waitFor(() => expect(screen.getByTestId('home.stamps.line').props.children).not.toBe(ar.loopOpen));
    expect(screen.getByTestId('home.stamps.today').props.accessibilityLabel).toBe(ar.loopCounted);
  });
});

describe('a light first week (D-204)', () => {
  test('a new user sees no challenge invite until a 3-day streak is earned', async () => {
    await seed({ expenses: [['food', 2, 12, 8]] });
    open('/');
    await screen.findByTestId('home.stamps');
    expect(screen.queryByTestId('home.challenge')).toBeNull();
    expect(screen.queryByTestId('home.stamps.record')).toBeNull();
  });
});

describe('celebration and share (D-193)', () => {
  test('D-203: the share card line follows the goal picked in the questionnaire', async () => {
    await seed({ expenses: [['food', 2, 12, 7], ['food', 3, 12, 8]] });
    const db = await mockDriver.current.open();
    await new FinanceRepository(db, NOW).setSetting('profile', JSON.stringify({ goal: 'debt' }));
    await db.close();
    open('/');
    await screen.findByTestId('home.stamps');
    press('quickBar.noSpend');
    await screen.findByTestId('home.stamps.celebrate');
    expect(screen.getByTestId('shareCard.tagline', { includeHiddenElements: true }).props.children).toBe(ar.shareCardTagline.debt);
  });

  test('a real step (3 days counted) shows a celebration; share sends the image card', async () => {
    // Today is the 9th: the 7th and 8th are recorded; saying «nothing spent» today makes three in a row.
    await seed({ expenses: [['food', 2, 12, 7], ['food', 3, 12, 8]] });
    open('/');
    await screen.findByTestId('home.stamps');
    expect(screen.queryByTestId('home.stamps.celebrate')).toBeNull();
    press('quickBar.noSpend');
    expect(await screen.findByTestId('home.stamps.celebrate')).toBeTruthy();
    expect(screen.getByTestId('home.stamps.share')).toBeTruthy();
    expect(screen.getByTestId('home.stamps.streak').props.children).toBe('3');
    // D-199: full-screen celebration with the big number and the next step on the ladder (7 days).
    expect(screen.getByTestId('celebrate.number').props.children).toBe('3');
    expect(String(screen.getByTestId('celebrate.next').props.children)).toMatch(/7/);
    // The shared image (D-194): drawn with the number and no money figure, sent as a PNG.
    expect(screen.getByTestId('shareCard.number', { includeHiddenElements: true }).props.children).toBe('3');
    // D-203: no questionnaire answer → the default line.
    expect(screen.getByTestId('shareCard.tagline', { includeHiddenElements: true }).props.children).toBe(ar.shareCardTagline.track);
    press('home.stamps.share');
    await waitFor(() => expect(mockShareAsync).toHaveBeenCalledWith('file:///card.png', expect.objectContaining({ mimeType: 'image/png' })));
    await waitFor(() => expect(screen.queryByTestId('home.stamps.celebrate')).toBeNull());
  });

  test('closing the celebration hides it for good', async () => {
    await seed({ expenses: [['food', 2, 12, 7], ['food', 3, 12, 8]] });
    open('/');
    await screen.findByTestId('home.stamps');
    press('quickBar.noSpend');
    await screen.findByTestId('home.stamps.celebrate');
    press('home.stamps.celebrate.close');
    await waitFor(() => expect(screen.queryByTestId('home.stamps.celebrate')).toBeNull());
  });
});

describe('large text (D-187)', () => {
  test('home shortcuts become a 2 × 2 grid at large text so no label breaks inside a word', async () => {
    const win = Dimensions.get('window');
    await seed({ expenses: [['food', 2, 12, 7]] });
    Dimensions.set({ window: { ...win, fontScale: 1 } });
    open('/');
    // D-205: four shortcuts in one row at normal size; a 2 × 2 grid at large text.
    const outer = (n: { parent: unknown }) => n as unknown as { parent: { props: { style: unknown } } };
    const widthOf = (n: Parameters<typeof outer>[0]) => {
      let x = outer(n).parent as unknown as { props: { style?: unknown }; parent?: unknown } | undefined;
      while (x && StyleSheet.flatten(x.props.style as never)?.width == null) x = x.parent as typeof x;
      return x ? StyleSheet.flatten(x.props.style as never).width : undefined;
    };
    const normal = await screen.findAllByTestId(/^quickBar\.\d+$/);
    expect(normal).toHaveLength(4);
    expect(widthOf(normal[0])).toBe('23.5%');
    Dimensions.set({ window: { ...win, fontScale: 1.8 } });
    try {
      screen.unmount();
      open('/');
      const big = await screen.findAllByTestId(/^quickBar\.\d+$/);
      expect(widthOf(big[0])).toBe('48.5%');
    } finally {
      Dimensions.set({ window: win });
    }
  });
});

describe('the logging habit (D-118)', () => {
  test('«nothing spent today» is one tap, keeps the streak, and is remembered', async () => {
    await seed({ expenses: [['food', 2, 12, 7], ['food', 3, 12, 8]] });
    const r = await open('/');
    await screen.findByTestId('quickBar.noSpend');
    // D-204: the streak is shown once, on the stamps card.
    expect(screen.queryByTestId('quickBar.streak')).toBeNull();
    expect(screen.getByTestId('home.stamps.streak').props.children).toBe('2');
    press('quickBar.noSpend');
    expect(await screen.findByTestId('quickBar.restDay')).toBeTruthy();
    expect(screen.queryByTestId('quickBar.noSpend')).toBeNull();
    await waitFor(() => expect(screen.getByTestId('home.stamps.streak').props.children).toBe('3'));
    r.unmount();
    open('/');
    expect(await screen.findByTestId('quickBar.restDay')).toBeTruthy();
  });

  test('a repeated note offers its usual amount; a tap fills it, nothing is filled by itself', async () => {
    await seed({ expenses: [['food', 1.5, 12, 3, 'قهوة'], ['food', 1.5, 12, 5, 'قهوة'], ['food', 2, 12, 6, 'قهوة']] });
    open('/quick-add');
    await screen.findByTestId('quickAdd');
    expect(screen.queryByTestId('quick.usual')).toBeNull();
    typeIn('quick.note', 'قهوة');
    expect((await screen.findByTestId('quick.usual'))).toBeTruthy();
    expect(allText()).toContain(ar.usualAmount('\u200E1.500\u200E\u00A0ر.ع.'));
    expect(screen.getByTestId('quick.save').props.accessibilityState.disabled).toBe(true);
    press('quick.usual');
    expect(screen.getByTestId('quick.amount').props.children).toBe('\u200E1.5\u200E\u00A0ر.ع.');
    expect(screen.queryByTestId('quick.usual')).toBeNull();
  });
});

describe('automatic logging inbox (D-207)', () => {
  test('a link from an iPhone Shortcut (tharwati://auto?text=…) is read once and waits for a tap', async () => {
    await seed();
    open('/auto?text=' + encodeURIComponent('تم خصم 7.250 ر.ع من بطاقتك المنتهية 4321 لدى لولو'));
    expect(await screen.findByText(ar.autoAdded)).toBeTruthy();
    expect(allText()).toContain('لولو');
    expect(screen.getAllByTestId(/^auto\.item\./)).toHaveLength(1);
    const repo = new FinanceRepository(await mockDriver.current.open(), NOW);
    expect(await repo.expensesBetween({ year: 2026, month: 12 }, { year: 2026, month: 12 })).toHaveLength(0);
  });
  test('a pasted bank message waits for a tap, is recorded once on confirm, and a credit is refused', async () => {
    await seed();
    open('/auto');
    await screen.findByTestId('auto');
    typeIn('auto.input', 'تم خصم 3.500 ر.ع من بطاقتك المنتهية 1234 لدى كارفور');
    await act(async () => {
      press('auto.add');
    });
    expect(await screen.findByText(ar.autoAdded)).toBeTruthy();
    expect(allText()).toContain('كارفور');
    // nothing is recorded until the person taps
    const repo0 = new FinanceRepository(await mockDriver.current.open(), NOW);
    expect(await repo0.expensesBetween({ year: 2026, month: 12 }, { year: 2026, month: 12 })).toHaveLength(0);
    typeIn('auto.input', 'تم إيداع راتب 500 ر.ع في حسابك');
    await act(async () => {
      press('auto.add');
    });
    expect(await screen.findByText(ar.autoCredit)).toBeTruthy();
    await act(async () => {
      fireEvent.press((await screen.findAllByTestId(/^auto\.(confirm|cat\.)/))[0]);
    });
    await waitFor(() => expect(screen.queryByTestId('auto.empty')).toBeTruthy());
  });
});

describe('commitments page (D-208)', () => {
  test('an empty month says what to do', async () => {
    await seed();
    await open('/commitments');
    expect(await screen.findByTestId('commit.empty')).toBeTruthy();
  });
  test('an instalment whose day has passed unpaid is shown as overdue with the days late', async () => {
    await seed();
    const db = await mockDriver.current.open();
    await new FinanceRepository(db, NOW).addDebt({ name: 'قرض متأخر', remainingMinor: 500000, annualRatePercent: 0, monthlyPaymentMinor: 50000, dueDay: 5 });
    await db.close();
    await open('/commitments');
    expect(await screen.findByTestId('commit.overdue')).toBeTruthy();
    expect(allText()).toContain(ar.commitLate(4));
  });
  test('an instalment that falls due soon is listed with a total and its share of income', async () => {
    await seed();
    const db = await mockDriver.current.open();
    await new FinanceRepository(db, NOW).addDebt({ name: 'قسط السيارة', remainingMinor: 855000, annualRatePercent: 0, monthlyPaymentMinor: 95000, dueDay: 12 });
    await db.close();
    await open('/commitments');
    expect(await screen.findByText('قسط السيارة')).toBeTruthy();
    expect(screen.getByTestId('commit.total')).toBeTruthy();
    expect(screen.getByTestId('commit.share')).toBeTruthy();
  });
});

describe('quick add keyboard (D-183)', () => {
  test('the keypad steps aside the moment the note is focused, before the keyboard rises, and returns on blur', async () => {
    await seed();
    open('/quick-add');
    await screen.findByTestId('quickAdd');
    expect(screen.queryByTestId('key.1')).toBeTruthy();
    fireEvent(screen.getByTestId('quick.note'), 'focus');
    // Hidden (display: none) elements are not found by default.
    await waitFor(() => expect(screen.queryByTestId('key.1')).toBeNull());
    fireEvent(screen.getByTestId('quick.note'), 'blur');
    await waitFor(() => expect(screen.queryByTestId('key.1')).toBeTruthy());
  });
});

describe('weak screens lifted (D-120)', () => {
  test('categories: delete is not on every row, only inside the editor', async () => {
    const cat = await seed();
    open('/categories');
    await screen.findByTestId('categories');
    expect(screen.queryAllByTestId(/^category\.delete\./)).toHaveLength(0);
    const id = cat.get('food' as never);
    press(`category.rename.${id}`);
    expect(screen.getByTestId(`category.delete.${id}`)).toBeTruthy();
  });

  test('budgets: no limits set means no «بدون حد» heading and a «حط حد» on each row', async () => {
    await seed();
    open('/budgets');
    await screen.findByTestId('budgets');
    expect(screen.queryByTestId('budgets.openHeader')).toBeNull();
    expect(screen.getAllByText(ar.moneyLimit).length).toBeGreaterThan(0);
  });
});

describe('financial integrity (D-121)', () => {
  test('logging the same income name and amount twice in a month asks first, and saves only on yes', async () => {
    await seed();
    open('/income');
    await screen.findByTestId('income');
    press('income.add');
    typeIn('income.editor.amount', '1000');
    typeIn('income.editor.text', 'راتب');
    press('income.editor.save');
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('1,000.000'), undefined, expect.anything(), expect.anything()));
    expect(allText()).toContain('1,000.000');
    expect(allText()).not.toContain('2,000.000');
    const buttons = alertSpy.mock.calls.at(-1)![2] as { style?: string; onPress?: () => void }[];
    await act(async () => buttons.find((b) => b.style !== 'cancel')?.onPress?.());
    await waitFor(() => expect(allText()).toContain('2,000.000'));
  });
});

describe('analytics trend (D-122)', () => {
  test('a new user with one month of numbers sees no empty six-month chart', async () => {
    await seed();
    open('/analytics');
    await screen.findByTestId('analytics');
    fireEvent.press(screen.getByTestId('analytics.more'));
    await screen.findByTestId('analytics.health');
    expect(screen.queryByTestId('analytics.trend')).toBeNull();
  });

  test('two months with numbers bring the chart and the average back', async () => {
    await seed({ prevIncome: 900, expenses: [['food', 50, 11, 10], ['food', 30, 12, 2]] });
    open('/analytics');
    fireEvent.press(await screen.findByTestId('analytics.more'));
    await screen.findByTestId('analytics.trend');
    expect(allText()).toContain(ar.trendTitle);
  });
});

describe('invest calculators page (D-123)', () => {
  test('Invest no longer carries the calculators; a card opens them on their own page', async () => {
    await seed();
    open('/invest');
    await screen.findByTestId('invest');
    expect(screen.queryByTestId('invest.calc')).toBeNull();
    expect(screen.queryByTestId('wait.rate')).toBeNull();
    expect(screen.queryByTestId('invest.jump.calc')).toBeNull();
    expect(screen.getByTestId('invest.jump.learn')).toBeTruthy();
    press('invest.jump.learn');
    press('invest.openCalc');
    await screen.findByTestId('investCalc');
    // A stack page like the rest: back button and its own title in the header.
    expect(screen.getByTestId('header.back')).toBeTruthy();
    expect(allText()).toContain(ar.investCalcTitle);
    expect(screen.getByTestId('invest.calc')).toBeTruthy();
    expect(screen.getByTestId('wait.rate').props.value).toBe('');
  });
});

describe('appearance (D-124)', () => {
  test('light by default; choosing dark repaints the app on the calm dark canvas, and light brings it back', async () => {
    await seed();
    open('/settings');
    await screen.findByTestId('settings.theme.light');
    const bg = () => JSON.stringify(screen.getByTestId('settings.canvas').props.style);
    expect(bg()).toContain(light.background);
    press('settings.theme.dark');
    await waitFor(() => expect(bg()).toContain(dark.background));
    press('settings.theme.light');
    await waitFor(() => expect(bg()).toContain(light.background));
  });
});

describe('home answers four questions (D-129)', () => {
  test('a brand-new month with no numbers shows no section at all: no zeros, no empty chart, no alert', async () => {
    await seed({ income: null });
    open('/');
    await screen.findByTestId('dashboard');
    for (const id of ['home.s.netWorth', 'home.attention', 'home.you']) expect(screen.queryByTestId(id)).toBeNull();
    // No way to switch sections on and off any more: the order is fixed.
    expect(screen.queryByTestId('home.customize')).toBeNull();
  });

  test('ONE alert and the latest records, in that order; no net worth on Home (D-206); the alert opens its page', async () => {
    const cat = await seed({ expenses: [['food', 85, 12, 8], ['transport', 10, 12, 7]] });
    const db = await mockDriver.current.open();
    const repo = new FinanceRepository(db, NOW);
    await repo.setBudget(cat.get('food' as never)!, 100000); // 85 of 100 → 85 %
    await repo.setBudget(cat.get('transport' as never)!, 50000); // 20 % → not worth a word
    await repo.addAsset({ name: 'حساب التوفير', kind: 'bank', valueMinor: 2000000, isEstimate: false, today: { year: 2026, month: 12, day: 9 } });
    await db.close();
    open('/');
    await screen.findByTestId('dashboard');
    expect(screen.queryByTestId('home.s.netWorth')).toBeNull(); // net worth lives on its own page
    expect(screen.queryByTestId('summary.breakdown')).toBeNull(); // one number in the header, the sum lives behind «ليش هذا الرقم؟»
    expect(screen.queryByTestId('home.spend')).toBeNull(); // no chart on Home (D-150)
    // One alert only, the budget at 85 %; the transport budget is not mentioned anywhere on Home.
    expect(screen.getByTestId(`home.attention.near:${cat.get('food' as never)}`).props.children).toBe(ar.homeAttnNear(ar.cat.food, '\u200E85%\u200E'));
    expect(screen.queryByTestId(`home.attention.near:${cat.get('transport' as never)}`)).toBeNull();
    const order = ['home.attention', 'home.recent'].map((id) => JSON.stringify(screen.toJSON()).indexOf(`"testID":"${id}"`));
    expect(order.every((x) => x >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    press('home.attention');
    await screen.findByTestId('budgets');
  });
});

describe('7-day challenge with friends (D-200)', () => {
  test('start one and send the code; leave; a code for an ended window is refused; join with a friend\'s code', async () => {
    await seed({ expenses: [['food', 2, 12, 8], ['food', 3, 12, 9]] });
    const shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
    open('/challenge');
    await screen.findByTestId('challenge');
    press('challenge.start');
    await waitFor(() => expect(shareSpy).toHaveBeenCalledWith({ message: expect.stringContaining('0912') }));
    expect((await screen.findByTestId('challenge.myCode')).props.children).toBe('0912');
    // The message carries no money figure.
    expect(String(shareSpy.mock.calls[0][0] && (shareSpy.mock.calls[0][0] as { message: string }).message)).not.toMatch(/\d+\.\d{3}/);
    press('challenge.leave');
    await screen.findByTestId('challenge.code');
    typeIn('challenge.code', '0112');
    press('challenge.join');
    await waitFor(() => expect(allText()).toContain('انتهى'));
    typeIn('challenge.code', '٠٨١٢');
    press('challenge.join');
    expect((await screen.findByTestId('challenge.myCode')).props.children).toBe('0812');
    // Days 8 and 9 counted: 2 of 7, today is day 2.
    expect(screen.getByTestId('challenge.score').props.children).toContain('2');
    shareSpy.mockRestore();
  });

  test('the streak strip opens the challenge, which shows the record to beat', async () => {
    await seed({ expenses: [['food', 2, 12, 1], ['food', 2, 12, 2], ['food', 2, 12, 3], ['food', 2, 12, 4], ['food', 3, 12, 9]] });
    open('/');
    await screen.findByTestId('home.stamps');
    expect(screen.queryByTestId('home.challenge')).toBeNull(); // D-206: Home carries only the strip
    press('home.stamps');
    await screen.findByTestId('challenge');
    // Best run was 4 days (1–4 Dec); today makes 1: 4 more to break it.
    expect(String(screen.getByTestId('challenge.record').props.children)).toContain('4');
  });
});

describe('one fintech system (D-217)', () => {
  test('profile: four named groups; hiding amounts and the app lock switch from the privacy group', async () => {
    await seed();
    open('/more');
    await screen.findByTestId('more');
    for (const id of ['more.group.money', 'more.group.tools', 'more.group.privacy', 'more.group.personal']) expect(screen.getByTestId(id)).toBeTruthy();
    expect(allText()).toContain(ar.profPrivacy);
    expect(screen.getByTestId('more.hideAmounts').props.value).toBe(false);
    fireEvent(screen.getByTestId('more.hideAmounts'), 'valueChange', true);
    await waitFor(() => expect(screen.getByTestId('more.hideAmounts').props.value).toBe(true));
    // The lock asks the phone first, exactly as on the settings page.
    fireEvent(screen.getByTestId('more.appLock'), 'valueChange', true);
    await waitFor(() => expect(screen.getByTestId('more.appLock').props.value).toBe(true));
    press('more.settings');
    await screen.findByTestId('settings');
    expect(screen.getByTestId('settings.appLock').props.value).toBe(true);
    expect(screen.getByTestId('settings.hideAmounts').props.value).toBe(true);
  });

  test('analytics: the spending trend switches its time range and says which one is on', async () => {
    await seed({ prevIncome: 900, expenses: [['food', 40, 10, 5], ['food', 60, 11, 6], ['transport', 20, 12, 3], ['food', 12, 12, 8]] });
    open('/analytics');
    await screen.findByTestId('analytics.spendTrend');
    const selected = () => ['month', 'weeks', 'months'].filter((v) => screen.getByTestId(`analytics.range.${v}`).props.accessibilityState?.selected);
    expect(selected()).toHaveLength(1);
    press('analytics.range.weeks');
    await waitFor(() => expect(selected()).toEqual(['weeks']));
    press('analytics.range.months');
    await waitFor(() => expect(selected()).toEqual(['months']));
    // Months: the last point is the running month, named so.
    expect(screen.getByTestId('analytics.trend.value').props.accessibilityLabel).toContain(ar.trendSoFar);
    // D-242: labelled directly on the chart, no separate legend.
    expect(screen.queryByTestId('analytics.trend.legend')).toBeNull();
  });

  test('budgets: the month-end forecast and the daily allowance sit under the summary', async () => {
    await seed({ expenses: [['food', 30, 12, 2], ['food', 25, 12, 8]] });
    open('/budgets');
    await screen.findByTestId('budgets');
    expect(screen.getByTestId('budgets.outlook')).toBeTruthy();
    expect(screen.getByTestId('budgets.forecast')).toBeTruthy();
    expect(screen.getByTestId('budgets.safe')).toBeTruthy();
  });

  test('D-224: with limits set, the budget tiles speak about the budget, not income', async () => {
    const cat = await seed({ expenses: [['food', 80, 12, 2]] });
    const db = await mockDriver.current.open();
    await new FinanceRepository(db, NOW).setBudget(cat.get('food' as never)!, 100000);
    await db.close();
    open('/budgets');
    await screen.findByTestId('budgets.summary');
    const json = JSON.stringify(screen.toJSON());
    expect(json).toContain(ar.budPerDay);
    expect(json).toContain(ar.budForecastLimit('').trim());
    expect(json).not.toContain(ar.budForecastIncome('').trim());
  });

  test('wealth: with no recorded history the chart is not drawn, and no sentence is printed to explain it (D-235)', async () => {
    await seed();
    open('/wealth');
    await screen.findByTestId('wealth');
    expect(screen.queryByTestId('wealth.chart')).toBeNull();
    expect(allText()).not.toContain(ar.wealthHistoryEmpty);
  });
});
