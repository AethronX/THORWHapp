/**
 * Accessibility on every screen (D-078), checked on the real routes,
 * controller and SQLite (sql.js), so it holds for each new screen too.
 *
 * What is checked is what WCAG 2.2 AA (4.1.2 Name, Role, Value; 1.3.1 Info
 * and Relationships; 2.5.8 Target Size), Apple's VoiceOver label and
 * Google's Core app quality ask of every control:
 *   - each thing you can press says what it is (a role) and what it does
 *     (a name read aloud), and
 *   - each text field has a label of its own, not only a placeholder, and
 *   - a control with a declared size is at least 24 x 24 including its
 *     hit slop (2.5.8), the floor under our own 48 (MIN_TAP).
 * Every amount here is synthetic.
 */
import { Alert } from 'react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ReactTestInstance } from 'react-test-renderer';

import { FinanceRepository } from '../src/data/repository';
import { migrate } from '../src/data/schema';
import { READABLE_WIDTH } from '../src/ui/components';
import { SqlJsDriver } from './helpers/sqlJsDriver';

jest.setTimeout(120000);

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

/** A month with some of everything, so lists, rows and editors all render. */
async function seed() {
  const db = await mockDriver.current.open();
  await migrate(db);
  const repo = new FinanceRepository(db, NOW);
  const today = { year: 2026, month: 10, day: 9 };
  await repo.completeOnboarding({ currencyCode: 'OMR', month: { year: 2026, month: 10 }, incomeMinor: 800000, incomeLabel: 'راتب' });
  const cats = await repo.categories();
  const food = cats.find((c) => c.key === 'food')!.id;
  await repo.addExpense({ amountMinor: 12500, categoryId: food, date: { year: 2026, month: 10, day: 8 }, note: 'غداء' });
  await repo.addExpense({ amountMinor: 4000, categoryId: food, date: { year: 2026, month: 10, day: 8 }, note: '' });
  await repo.addExpense({ amountMinor: 30000, categoryId: cats[1].id, date: { year: 2026, month: 9, day: 2 }, note: '' });
  await repo.setBudget(food, 100000);
  await repo.addGoal({ name: 'سيارة', targetMinor: 3000000, targetDate: { year: 2027, month: 12, day: 1 }, initialSavedMinor: 200000, today });
  await repo.addDebt({ name: 'قرض', remainingMinor: 1500000, annualRatePercent: 5, monthlyPaymentMinor: 50000, dueDay: 5 });
  await repo.addAsset({ name: 'ذهب', kind: 'gold' as never, valueMinor: 500000, isEstimate: true, today });
  await db.close();
}

/** The host component's name ('Text', 'TextInput', 'RCTSwitch' …). */
const kind = (n: ReactTestInstance): string => (typeof n.type === 'string' ? n.type : '');

const name = (n: ReactTestInstance): string => {
  const own = n.props.accessibilityLabel ?? n.props['aria-label'];
  if (typeof own === 'string' && own.trim()) return own;
  return n
    .findAll((c) => kind(c) === 'Text', { deep: true })
    .map((t) => [t.props.children].flat(Infinity as 1).filter((x) => typeof x === 'string' || typeof x === 'number').join(''))
    .join(' ')
    .trim();
};

const flat = (style: unknown): Record<string, number | string | undefined> => Object.assign({}, ...[style].flat(Infinity as 1).filter(Boolean));

let audited = 0;
let routesRun = 0;

function audit(where: string): string[] {
  const host = (n: ReactTestInstance) => typeof n.type === 'string';
  const all = screen.root.findAll(host, { deep: true });
  const out: string[] = [];
  for (const n of all) {
    const id = n.props.testID ?? n.props.nativeID ?? '(no testID)';
    if (typeof n.props.onClick === 'function' && n.props.accessible !== false) {
      audited++;
      const role = n.props.accessibilityRole ?? n.props.role;
      if (!role || role === 'none') out.push(`${where} ${id}: pressable without a role`);
      if (!name(n)) out.push(`${where} ${id}: pressable without a name`);
      const st = flat(n.props.style);
      const slop = typeof n.props.hitSlop === 'number' ? n.props.hitSlop : 0;
      const w = st.width ?? st.minWidth;
      const h = st.height ?? st.minHeight;
      if (typeof w === 'number' && w + 2 * slop < 24) out.push(`${where} ${id}: narrower than 24 (${w})`);
      if (typeof h === 'number' && h + 2 * slop < 24) out.push(`${where} ${id}: shorter than 24 (${h})`);
    }
    if (kind(n) === 'RCTSwitch' || kind(n) === 'AndroidSwitch') {
      const label = n.props.accessibilityLabel ?? n.props['aria-label'];
      if (!label || !String(label).trim()) out.push(`${where} ${id}: switch without a label`);
    }
    if (kind(n) === 'TextInput') {
      const label = n.props.accessibilityLabel ?? n.props['aria-label'];
      if (!label || !String(label).trim()) out.push(`${where} ${id}: text field without a label`);
    }
  }
  return out;
}

const ROUTES: [string, string][] = [
  ['/', 'dashboard'],
  ['/expenses', 'expenses'],
  ['/analytics', 'analytics'],
  ['/goals', 'goals'],
  ['/settings', 'settings'],
  ['/more', 'more'],
  ['/quick-add', 'quickAdd'],
  ['/plan', 'plan'],
  ['/budgets', 'budgets'],
  ['/categories', 'categories'],
  ['/income', 'income'],
  ['/wealth', 'wealth'],
  ['/money', 'money'],
  ['/review', 'review'],
  ['/freedom', 'freedom'],
  ['/why', 'why'],
  ['/ask', 'ask'],
  ['/country', 'country'],
  ['/invest', 'invest'],
  ['/invest-calc', 'investCalc'],
  ['/home-sections', 'homeSections'],
  ['/principles', 'principles'],
  ['/persona', 'persona'],
  ['/plus', 'plus'],
  ['/bank-sms', 'bankSms'],
  ['/goal/new', 'goalForm'],
  ['/debt/new', 'debtForm'],
  ['/asset/new', 'assetForm'],
  ['/holding/new', 'holdingNew'],
];

test.each(ROUTES)('%s: every control has a role and a spoken name; every field a label', async (url, ready) => {
  await seed();
  renderRouter('./src/app', { initialUrl: url });
  await screen.findByTestId(ready, {}, { timeout: 20000 });
  expect(screen.root.findAll((n) => kind(n) === 'Text').length).toBeGreaterThan(0);
  expect(audit(url)).toEqual([]);
  routesRun++;
});

// Not a vacuous pass: the screens above put well over a hundred controls through the checks.
afterAll(() => {
  if (routesRun === ROUTES.length) expect(audited).toBeGreaterThan(100);
});

test('on a tablet or unfolded phone the column stops at a readable width and centres (Android 16 large screens)', async () => {
  await seed();
  renderRouter('./src/app', { initialUrl: '/settings' });
  const scroll = await screen.findByTestId('settings', {}, { timeout: 20000 });
  expect(flat(scroll.props.contentContainerStyle)).toMatchObject({ maxWidth: READABLE_WIDTH, alignSelf: 'center' });
});
