import { DEFAULT_HOME_LAYOUT, type HomeLayout } from '../domain/homeLayout';
import { EMPTY_PREFS, type FeedPrefs } from '../domain/feed';
import { EMPTY_LOG, type ReviewLog } from '../domain/weeklyReview';
import { DEFAULT_NOTIFY, type NotifyPrefs } from '../domain/notifyPlan';
import { type Challenge } from '../domain/challenge';
import { EMPTY_EVENTS, type EventLog } from '../domain/events';
import { type NetWorthPoint } from '../domain/netWorthHistory';
import { type PendingItem } from '../domain/autoInbox';
import { type HealthPoint } from '../domain/healthHistory';
import type { AccountBalance, Transfer } from '../domain/accounts';
import type { Holding, LedgerTx } from '../domain/ledger';
import { CLASSIC_SIGN_BY_DEFAULT, Currency, DEFAULT_CURRENCY } from '../core/currency';
import { Day, monthOf, YearMonth } from '../core/dates';
import { type MonthTotals } from '../domain/analytics';
import type { Asset, Category, Debt, Expense, IncomeEntry, SavingsGoal } from '../domain/models';
import { Profile } from '../domain/profile';
import { type SalaryPlan } from './settingsParse';
import { type RecurringPlan } from '../domain/recurringPlans';
import { type Jamiya } from '../domain/jamiya';
import { type GoldPrice } from '../domain/zakat';
import { type SplitGroup } from '../domain/split';

/** D-225: the state's shape and its empty starting value, out of the controller. */
export type LoadStatus = 'loading' | 'ready' | 'error';
export type Locale = 'ar' | 'en';
export type ThemeMode = 'system' | 'light' | 'dark';

export interface AppState {
  readonly status: LoadStatus;
  /** D-243: why loading failed, when it is something the user can act on (the database key is gone). */
  readonly loadError: 'keyMissing' | null;
  readonly currency: Currency;
  readonly locale: Locale;
  readonly themeMode: ThemeMode;
  /** D-212 trial: 'rich' draws the detailed home (hero ring, month summary, category donut). */
  readonly homeStyle: 'simple' | 'rich';
  /** D-232: which home sections are shown (device only). */
  readonly homeLayout: HomeLayout;
  readonly appLock: boolean;
  readonly hideAmounts: boolean;
  /** Show «ر.ع.»-style abbreviations instead of the new official signs. */
  readonly classicSign: boolean;
  /** ISO 3166-1 alpha-2, or null while the user has not chosen one. */
  readonly country: string | null;
  readonly haptics: boolean;
  /** Tharwati+ entitlement confirmed by the store (this session). See domain/plus.ts. */
  readonly plus: boolean;
  readonly arabicDigits: boolean;
  /** In-app text size multiplier: 1, 1.15 or 1.3 (D-167). */
  readonly textScale: number;
  /** Last full backup shared (epoch ms), D-174. */
  readonly lastBackupAt: number | null;
  /** Day of the month the financial month starts on (1 = calendar month, D-176). */
  readonly cycleStart: number;
  /** Guidance the user dismissed: id → month key "YYYY-MM". */
  readonly dismissedGuidance: Readonly<Record<string, string>>;
  /** What the «For you» card learned from this user's taps (domain/feed.ts). Device only. */
  readonly feedPrefs: FeedPrefs;
  /** The weekly review (domain/weeklyReview.ts, D-075). Device only. */
  readonly reviewLog: ReviewLog;
  /** On-device usage counts (domain/events.ts, D-081). Never leaves the device. */
  readonly events: EventLog;
  /** Local reminders the user turned on (domain/notifyPlan.ts, D-081). */
  readonly notifyPrefs: NotifyPrefs;
  /** Days the user said nothing was spent ("YYYY-MM-DD", sorted); they keep the logging streak (D-118). */
  readonly restDays: readonly string[];
  readonly tourDone: boolean; // first-run tour finished or skipped (D-182)
  readonly onboarded: boolean;
  /** The month being viewed. */
  readonly month: YearMonth;
  readonly today: Day;
  readonly categories: readonly Category[];
  /** Includes archived categories, for history. */
  readonly categoriesById: ReadonlyMap<number, Category>;
  readonly expenses: readonly Expense[];
  readonly incomes: readonly IncomeEntry[];
  readonly budgets: ReadonlyMap<number, number>;
  readonly goals: readonly SavingsGoal[];
  readonly debts: readonly Debt[];
  readonly assets: readonly Asset[];
  /** Investments ledger (D-059). */
  readonly holdings: readonly Holding[];
  readonly holdingTxs: readonly LedgerTx[];
  readonly netWorthHistory: readonly NetWorthPoint[];
  readonly healthHistory: readonly HealthPoint[]; // D-201
  readonly pendingAuto: readonly PendingItem[]; // D-207
  readonly accounts: readonly AccountBalance[];
  readonly transfers: readonly Transfer[];
  /** D-225: the viewed month's transfers (all of them), for the unified transaction list. */
  readonly monthTransfers: readonly Transfer[];
  readonly previousMonthHasIncome: boolean;
  /** Left over from earlier months and rolled into the viewed one (D-082). */
  readonly carryOverMinor: number;
  /** The automatic carry for the viewed month, and whether the user replaced it by hand (D-153). */
  readonly carryAutoMinor: number;
  /** Salary the app records by itself on payday (D-156); null = off. */
  readonly salaryPlan: SalaryPlan | null;
  readonly challenge: Challenge | null; // 7-day challenge with friends (D-200)
  readonly recurringPlans: RecurringPlan[];
  /** D-245: rotating savings groups («الجمعيات»). */
  readonly jamiyas: readonly Jamiya[];
  /** D-245: the last gold price per gram typed for the zakat estimate. */
  readonly goldPrice: GoldPrice | null;
  /** D-246: «القطّة» — costs split with friends, kept on this phone. */
  readonly splitGroups: readonly SplitGroup[];
  readonly carryManual: boolean;
  /** Questionnaire answers; null if skipped. */
  readonly profile: Profile | null;
  /** 6 months of totals ending at the viewed month (oldest first). */
  readonly trend: readonly MonthTotals[];
  /** Last month's spending over days 1..today (current month only, else null). */
  readonly previousSamePeriodExpensesMinor: number | null;
  /** Expenses of the viewed month and the 3 before it (smart features). */
  readonly history: readonly Expense[];
}

/** The snapshot before anything is read from the database. */
export function initialState(today: Day): AppState {
  return {
  status: 'loading',
  loadError: null,
  currency: DEFAULT_CURRENCY,
  locale: 'ar',
  themeMode: 'light',
  homeStyle: 'rich',
  homeLayout: DEFAULT_HOME_LAYOUT,
  appLock: false,
  hideAmounts: false,
  classicSign: CLASSIC_SIGN_BY_DEFAULT,
  country: null,
  haptics: true,
  plus: false,
  arabicDigits: false,
  textScale: 1,
  lastBackupAt: null,
  cycleStart: 1,
  dismissedGuidance: {},
  feedPrefs: EMPTY_PREFS,
  reviewLog: EMPTY_LOG,
  events: EMPTY_EVENTS,
  notifyPrefs: DEFAULT_NOTIFY,
  restDays: [],
  tourDone: false,
  onboarded: false,
  month: monthOf(today),
  today,
  categories: [],
  categoriesById: new Map(),
  expenses: [],
  incomes: [],
  budgets: new Map(),
  goals: [],
  debts: [],
  assets: [],
  holdings: [],
  holdingTxs: [],
  accounts: [],
  netWorthHistory: [],
  healthHistory: [],
  pendingAuto: [],
  transfers: [],
  monthTransfers: [],
  previousMonthHasIncome: false,
  carryOverMinor: 0,
  carryAutoMinor: 0,
  salaryPlan: null,
  challenge: null,
  recurringPlans: [],
  jamiyas: [],
  goldPrice: null,
  splitGroups: [],
  carryManual: false,
  profile: null,
  trend: [],
  previousSamePeriodExpensesMinor: null,
  history: [],
};
}
