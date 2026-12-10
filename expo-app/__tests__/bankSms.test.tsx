/**
 * Bank message → expense (D-071), end to end on the real routes, controller and
 * SQLite (sql.js). Every message here is synthetic: no real account, card or
 * amount from anyone.
 */
import { Alert } from 'react-native';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { BANK_SMS_MAX } from '../src/app/bank-sms';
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
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  File: class {
    uri = '';
    create() {}
    write() {}
    get exists() {
      return true;
    }
    delete() {}
  },
}));
jest.mock('expo-sharing', () => ({ isAvailableAsync: async () => true, shareAsync: async () => undefined }));
jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  hasHardwareAsync: async () => true,
  getEnrolledLevelAsync: async () => 3,
  authenticateAsync: async () => ({ success: true }),
}));
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
  DateTimePickerAndroid: { open: jest.fn() },
}));

const ar = STRINGS.ar;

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
/** The records home lists under «latest» (D-116); readable under an open sheet. */
const recentRows = () => screen.queryAllByTestId(/^home\.recent\.\d+$/, { includeHiddenElements: true }).length;
const text = (id: string) => String(screen.getByTestId(id).props.children);

async function onboard() {
  await screen.findByTestId('onb.skip');
  press('onb.skip');
  await screen.findByTestId('quiz.skipAll');
  press('quiz.skipAll');
  await screen.findByTestId('setup.income');
  type('setup.income', '800');
  press('setup.finish');
  await screen.findByTestId('dashboard');
}

const PURCHASE = 'عزيزي العميل، تم خصم OMR 18.750 من حسابك لدى LULU HYPERMARKET بالبطاقة المنتهية 1234 بتاريخ 08/10/2026';

async function openBankSms() {
  await addExpenseFromPanel();
  await screen.findByTestId('quickAdd');
  press('quick.fromBank');
  await screen.findByTestId('bankSms');
}

test('paste a bank alert → quick add filled in → saved only on Save; the same amount again is flagged', async () => {
  app();
  await onboard();
  await openBankSms();
  expect(screen.queryByTestId('bankSms.result')).toBeNull();

  type('bankSms.input', PURCHASE);
  expect(text('bankSms.amount')).toContain('18.750');
  expect(text('bankSms.kind')).toBe(ar.bankSmsKind.purchase);
  expect(text('bankSms.merchant')).toBe('LULU HYPERMARKET');
  expect(text('bankSms.card')).toBe('\u2066•••• 1234\u2069'); // kept left to right inside Arabic text
  expect(screen.queryByTestId('bankSms.duplicate')).toBeNull();

  // Nothing is written yet.
  expect(recentRows()).toBe(0);

  press('bankSms.continue');
  await screen.findByTestId('quickAdd');
  expect(text('quick.amount')).toBe('‎18.75‎ ر.ع.'); // the editable form of 18.750
  expect(screen.getByTestId('quick.note').props.value).toBe('LULU HYPERMARKET');
  // The shop name picks the category, as a typed note would.
  expect(await screen.findByTestId('quick.suggestion')).toBeTruthy();
  press('quick.save');
  await waitFor(() => expect(screen.queryByTestId('quickAdd')).toBeNull());
  await waitFor(() => expect(recentRows()).toBe(1));
  // The month's total on «ملخصك» counts it too.
  await waitFor(() => expect((screen as unknown as { getPathname(): string }).getPathname()).toBe('/'));
  await nav((router) => router.push('/summary'));
  await screen.findByTestId('summary');
  await waitFor(() => expect(label('summary.expenses')).toContain('18.750'));
  await nav((router) => router.back());
  await screen.findByTestId('dashboard');

  // The same alert a second time: probably recorded already.
  await openBankSms();
  type('bankSms.input', PURCHASE);
  expect(screen.getByTestId('bankSms.duplicate')).toBeTruthy();
});

test('nothing is guessed: an OTP or an advert gives no amount, only a way to add by hand', async () => {
  app();
  await onboard();
  await openBankSms();
  type('bankSms.input', 'رمز التحقق الخاص بك هو 548213 لعملية بمبلغ OMR 50.000. لا تشاركه مع أحد.');
  expect(screen.getByTestId('bankSms.unknown')).toBeTruthy();
  expect(screen.queryByTestId('bankSms.continue')).toBeNull();
  expect(screen.queryByTestId('bankSms.amount')).toBeNull();
  press('bankSms.manual');
  await screen.findByTestId('quickAdd');
  expect(text('quick.amount')).toBe('‎0‎ ر.ع.');
});

test('money coming in is never turned into spending', async () => {
  app();
  await onboard();
  await openBankSms();
  type('bankSms.input', 'تم إيداع راتب بمبلغ OMR 1,200.000 في حسابك');
  expect(screen.getByTestId('bankSms.credit')).toBeTruthy();
  expect(screen.getByText(ar.bankSmsCredit)).toBeTruthy();
  expect(screen.queryByTestId('bankSms.continue')).toBeNull();
  press('bankSms.income');
  await screen.findByTestId('income');
});

test('a foreign amount is shown as written, never converted, and not carried as a local amount', async () => {
  app();
  await onboard();
  await openBankSms();
  type('bankSms.input', 'Purchase of SAR 300.00 at JARIR BOOKSTORE with card ending 4321');
  expect(text('bankSms.amount')).toBe('SAR 300.00');
  expect(screen.getByTestId('bankSms.foreign')).toBeTruthy();
  press('bankSms.continue');
  await screen.findByTestId('quickAdd');
  expect(text('quick.amount')).toBe('‎0‎ ر.ع.');
  expect(screen.getByTestId('quick.note').props.value).toBe('JARIR BOOKSTORE');
});

test('withdrawals and transfers carry a hint about counting twice', async () => {
  app();
  await onboard();
  await openBankSms();
  type('bankSms.input', 'سحب نقدي بمبلغ OMR 50.000 من الصراف الآلي');
  expect(screen.getByText(ar.bankSmsWithdrawalHint)).toBeTruthy();
  type('bankSms.input', 'تم تحويل مبلغ OMR 100.000 إلى حساب آخر');
  expect(screen.getByText(ar.bankSmsTransferHint)).toBeTruthy();
  press('bankSms.clear');
  expect(screen.getByTestId('bankSms.input').props.value).toBe('');
  expect(screen.queryByTestId('bankSms.result')).toBeNull();
});

test('a link (e.g. an iOS Shortcut) fills the message but saves nothing; long text is capped', async () => {
  app();
  await onboard();
  const before = recentRows();
  await nav((r) => r.push(`/bank-sms?text=${encodeURIComponent(PURCHASE)}`));
  await screen.findByTestId('bankSms');
  expect(screen.getByTestId('bankSms.input').props.value).toBe(PURCHASE);
  expect(text('bankSms.amount')).toContain('18.750');
  expect(recentRows()).toBe(before);

  await nav((r) => r.replace(`/bank-sms?text=${encodeURIComponent('x'.repeat(BANK_SMS_MAX + 500))}`));
  await waitFor(() => expect(screen.getByTestId('bankSms.input').props.value).toHaveLength(BANK_SMS_MAX));
});

test('quick add keeps only a plain number from a link', async () => {
  app();
  await onboard();
  await nav((r) => r.push('/quick-add?amount=12.5&note=Shell'));
  await screen.findByTestId('quickAdd');
  expect(text('quick.amount')).toBe('‎12.5‎ ر.ع.');
  expect(screen.getByTestId('quick.note').props.value).toBe('Shell');

  await nav((r) => r.replace('/quick-add?amount=1e9&note=x'));
  await waitFor(() => expect(text('quick.amount')).toBe('‎0‎ ر.ع.'));
});

const CAFE = 'Card of a/c 0429XXXXXXXX0017 used for OMR 3.000 at ZXQ TRADING on 09/10/2026 15:52:38. Avl Bal OMR 63.103.';

test('one tap: with no known category, tap one chip → saved with the shop as its note; next time the shop is one button', async () => {
  app();
  await onboard();
  await openBankSms();
  type('bankSms.input', CAFE);
  // Nothing is known about this shop yet: category chips, no extra form.
  expect(screen.queryByTestId('bankSms.save')).toBeNull();
  const chips = screen.queryAllByTestId(/^bankSms\.pick\.\d+$/);
  expect(chips.length).toBeGreaterThan(0);
  fireEvent.press(chips[0]);
  await waitFor(() => expect(screen.queryByTestId('bankSms')).toBeNull());
  await waitFor(() => expect(recentRows()).toBe(1));

  // The same shop again: the category is remembered, so a single "save now" button.
  await openBankSms();
  type('bankSms.input', CAFE.replace('3.000', '4.500'));
  expect(screen.getByTestId('bankSms.save')).toBeTruthy();
  expect(screen.queryAllByTestId(/^bankSms\.pick\.\d+$/)).toHaveLength(0);
  press('bankSms.save');
  await waitFor(() => expect(screen.queryByTestId('bankSms')).toBeNull());
  await waitFor(() => expect(recentRows()).toBe(2));
});

test('one tap is never offered for a foreign amount or money coming in', async () => {
  app();
  await onboard();
  await openBankSms();
  type('bankSms.input', 'تم خصم SAR 300.00 من حسابك لدى AMAZON بالبطاقة المنتهية 1234');
  expect(screen.queryByTestId('bankSms.save')).toBeNull();
  expect(screen.queryAllByTestId(/^bankSms\.pick\.\d+$/)).toHaveLength(0);
  expect(screen.getByTestId('bankSms.continue')).toBeTruthy();
});

test('a shop whose name tells the category needs no choice at all: one button', async () => {
  app();
  await onboard();
  await openBankSms();
  type('bankSms.input', CAFE.replace('ZXQ TRADING', 'AL MAHA UNIVERSITY FS'));
  expect(screen.getByTestId('bankSms.save')).toBeTruthy();
  press('bankSms.save');
  await waitFor(() => expect(recentRows()).toBe(1));
});
