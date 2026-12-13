import { EMPTY_PREFS, type FeedPrefs, type FeedSignal, type FeedTopic, learn, parseFeedPrefs } from '../domain/feed';
import { weekendDays } from '../domain/persona';
import { completeReview, EMPTY_LOG, parseReviewLog, type ReviewLog, serializeReviewLog } from '../domain/weeklyReview';
import { countryFromCode } from '../core/countries';
import { DEFAULT_NOTIFY, type NotifyPrefs, parseNotifyPrefs } from '../domain/notifyPlan';
import { markRestDay, parseRestDays } from '../domain/habit';
import { type Challenge, parseChallenge } from '../domain/challenge';
import { EMPTY_EVENTS, type EventLog, type EventName, parseEvents } from '../domain/events';
import { UsageLog } from './usageLog';
import { netWorth } from '../domain/wealth';
import { type NetWorthPoint, parseNetWorthHistory } from '../domain/netWorthHistory';
import { type PendingItem, parsePending } from '../domain/autoInbox';
import { type HealthPoint, parseHealthHistory, recordHealth } from '../domain/healthHistory';
import type { AccountBalance, AccountKind, Transfer } from '../domain/accounts';
import { parseBackup, type ParsedBackup } from '../domain/backup';
import type { Holding, HoldingKind, LedgerTx } from '../domain/ledger';
import { SCHEMA_VERSION , migrate } from '../data/schema';
import { CLASSIC_SIGN_BY_DEFAULT, Currency, currencyFromCode, DEFAULT_CURRENCY } from '../core/currency';
import { addMonths, Day, dayFromDate, monthKey, monthOf, sameMonth, YearMonth } from '../core/dates';
import type { DbDriver } from '../data/db';
import { limitReached, TierRequiredError } from '../domain/entitlements';
import { FREE_LIMITS, hasPlus, PlusRequiredError, type PlusProductId } from '../domain/plus';
import { noBilling, type Billing } from './billing';
import { FinanceRepository, SettingKeys } from '../data/repository';
import { carriedIn, type MonthTotals } from '../domain/analytics';
import type { Asset, AssetKind, Category, Debt, Expense, IncomeEntry, SavingsGoal } from '../domain/models';
import { parseProfile, Profile } from '../domain/profile';
import type { Day as DayT } from '../core/dates';
import { parseCarryOverrides, parseDismissed, parseSalaryPlan, type SalaryPlan } from './settingsParse';
import { clampCycleStart, cycleOf, paceDay } from '../core/cycle';
import { canAddPlan, firstApplied, parseRecurringPlans, type RecurringPlan } from '../domain/recurringPlans';
import { logNetWorth, runRecurring, runSalary } from './autoPlans';
export type { SalaryPlan };

/** Away at least this long before a return counts as a new visit. */
const MIN_AWAY_MS = 30_000;

export type LoadStatus = 'loading' | 'ready' | 'error';
export type Locale = 'ar' | 'en';
export type ThemeMode = 'system' | 'light' | 'dark';

export interface AppState {
  readonly status: LoadStatus;
  readonly currency: Currency;
  readonly locale: Locale;
  readonly themeMode: ThemeMode;
  /** D-212 trial: 'rich' draws the detailed home (hero ring, month summary, category donut). */
  readonly homeStyle: 'simple' | 'rich';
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
  readonly previousMonthHasIncome: boolean;
  /** Left over from earlier months and rolled into the viewed one (D-082). */
  readonly carryOverMinor: number;
  /** The automatic carry for the viewed month, and whether the user replaced it by hand (D-153). */
  readonly carryAutoMinor: number;
  /** Salary the app records by itself on payday (D-156); null = off. */
  readonly salaryPlan: SalaryPlan | null;
  readonly challenge: Challenge | null; // 7-day challenge with friends (D-200)
  readonly recurringPlans: RecurringPlan[];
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

/** App state: screens read the immutable snapshot and call methods; money logic is in the domain. Every mutation: write -> reload the viewed month -> new snapshot. */
export class AppController {
  private repo: FinanceRepository | null = null;
  private listeners = new Set<() => void>();
  private lastSeenCurrentMonth: YearMonth;
  private state: AppState;

  constructor(
    private readonly driver: DbDriver,
    private readonly clock: () => Date = () => new Date(),
    readonly billing: Billing = noBilling,
  ) {
    const today = dayFromDate(this.clock());
    this.lastSeenCurrentMonth = monthOf(today);
    this.state = {
      status: 'loading',
      currency: DEFAULT_CURRENCY,
      locale: 'ar',
      themeMode: 'light',
      homeStyle: 'rich',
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
      previousMonthHasIncome: false,
      carryOverMinor: 0,
      carryAutoMinor: 0,
      salaryPlan: null,
      challenge: null,
      recurringPlans: [],
      carryManual: false,
      profile: null,
      trend: [],
      previousSamePeriodExpensesMinor: null,
      history: [],
    };
  }

  // -- store plumbing (useSyncExternalStore) --------------------------------

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getState = (): AppState => this.state;

  private set(patch: Partial<AppState>) {
    this.state = { ...this.state, ...patch, today: dayFromDate(this.clock()) };
    this.listeners.forEach((l) => l());
  }

  private get r(): FinanceRepository {
    if (!this.repo) throw new Error('Repository not open');
    return this.repo;
  }

  // -- lifecycle -------------------------------------------------------------

  async init(): Promise<void> {
    this.set({ status: 'loading' });
    try {
      const db = await this.driver.open();
      try {
        await migrate(db);
      } catch (e) {
        await db.close();
        throw e;
      }
      this.repo = new FinanceRepository(db, this.clock);
      const patch = await this.readSettings();
      this.useCycle(patch.cycleStart ?? 1);
      this.set({ ...patch, ...(await this.load(this.nowMonth)), status: 'ready' });
      await this.applyAutoSalary();
      await this.applyRecurring();
      void this.track('app_opened');
    } catch {
      // Never log the error (it may contain amounts). Drop the handle so a retry never leaks a second one (D-054).
      await this.repo?.close().catch(() => undefined);
      this.repo = null;
      this.set({ status: 'error' });
    }
  }

  private async load(month: YearMonth): Promise<Partial<AppState>> {
    const r = this.r;
    const today = dayFromDate(this.clock());
    const cs = r.cycleStart;
    const isCurrentMonth = sameMonth(month, cycleOf(today, cs));
    // Independent reads run together: SQLite still serialises them, but the
    // awaits no longer queue one after another (performance review #16).
    const [all, incomes, history, budgets, goals, debts, assets, prevIncomes, trend, prevSamePeriod, holdings, holdingTxs, accounts, transfers, before] = await Promise.all([
      r.categories(true),
      r.incomesFor(month),
      r.expensesBetween(addMonths(month, -3), month),
      r.budgets(),
      r.goals(),
      r.debts(),
      r.assets(),
      r.incomesFor(addMonths(month, -1)),
      r.monthlyTotals(month, 6),
      isCurrentMonth ? r.expensesUntil(addMonths(month, -1), paceDay(today, cs).day) : Promise.resolve(null),
      r.holdings(),
      r.holdingTxs(),
      r.accounts.balances(),
      r.accounts.transfers(),
      r.totalsBefore(month),
    ]);
    const mk = monthKey(month);
    const settings = await r.loadSettings();
    const overrides = parseCarryOverrides(settings[SettingKeys.carryOverrides]);
    const nwHistory = await logNetWorth(r, parseNetWorthHistory(settings[SettingKeys.netWorthHistory]), monthKey(cycleOf(today, cs)), netWorth(assets, debts, accounts.map((a) => a.balanceMinor)).netMinor);
    const carryManual = typeof overrides[mk] === 'number';
    return {
      month,
      categories: all.filter((c) => !c.archived),
      categoriesById: new Map(all.map((c) => [c.id, c])),
      expenses: history.filter((e) => sameMonth(cycleOf(e.date, cs), month)),
      history,
      incomes,
      budgets: new Map(budgets.map((b) => [b.categoryId, b.limitMinor])),
      goals,
      debts,
      assets,
      previousMonthHasIncome: incomes.length === 0 && prevIncomes.length > 0,
      carryOverMinor: carryManual ? (overrides[mk] as number) : carriedIn(before),
      carryAutoMinor: carriedIn(before),
      carryManual,
      trend,
      previousSamePeriodExpensesMinor: prevSamePeriod,
      holdings,
      holdingTxs,
      netWorthHistory: nwHistory,
      accounts,
      transfers,
    };
  }

  /** Every stored setting, read into state shape (used by init and by restore). */
  private async readSettings(): Promise<Partial<AppState>> {
    const s = await this.r.loadSettings();
    const theme = s[SettingKeys.themeMode];
    const patch: Partial<AppState> = {
      currency: currencyFromCode(s[SettingKeys.currency]),
      locale: s[SettingKeys.locale] === 'en' ? 'en' : 'ar',
      // Light is the default (D-020); dark/system only when the user chose it.
      themeMode: theme === 'dark' || theme === 'system' ? theme : 'light',
      homeStyle: s[SettingKeys.homeStyle] === 'simple' ? 'simple' : 'rich', // D-223: the dashboard is the home; the simple one stays a choice
      onboarded: s[SettingKeys.onboarded] === '1',
      tourDone: s[SettingKeys.tourDone] === '1',
      profile: parseProfile(s[SettingKeys.profile]),
      appLock: s[SettingKeys.appLock] === '1',
      hideAmounts: s[SettingKeys.hideAmounts] === '1',
      classicSign: s[SettingKeys.currencySign] ? s[SettingKeys.currencySign] === 'classic' : CLASSIC_SIGN_BY_DEFAULT,
      country: countryFromCode(s[SettingKeys.country])?.code ?? null,
      haptics: s[SettingKeys.haptics] !== '0',
      arabicDigits: s[SettingKeys.digits] === 'arab',
      cycleStart: clampCycleStart(Number(s[SettingKeys.cycleStart])),
      lastBackupAt: Number(s[SettingKeys.lastBackup]) > 0 ? Number(s[SettingKeys.lastBackup]) : null,
      textScale: s[SettingKeys.textScale] === '1.3' ? 1.3 : s[SettingKeys.textScale] === '1.15' ? 1.15 : 1,
      dismissedGuidance: parseDismissed(s[SettingKeys.dismissedGuidance]),
      feedPrefs: parseFeedPrefs(s[SettingKeys.feedPrefs]),
      reviewLog: parseReviewLog(s[SettingKeys.weeklyReview]),
      events: parseEvents(s[SettingKeys.events]),
      notifyPrefs: parseNotifyPrefs(s[SettingKeys.notify]),
      restDays: parseRestDays(s[SettingKeys.restDays]),
      salaryPlan: parseSalaryPlan(s[SettingKeys.salaryPlan]),
      challenge: parseChallenge(s[SettingKeys.challenge]),
      healthHistory: parseHealthHistory(s[SettingKeys.healthHistory]),
      pendingAuto: parsePending(s[SettingKeys.pendingAuto]),
      recurringPlans: parseRecurringPlans(s[SettingKeys.recurringPlans]),
    };
    return patch;
  }

  /** Replaces all data with a backup file (D-058): validated first, then written in one transaction, so a bad file never leaves half a database. */
  async restoreBackup(text: string): Promise<ParsedBackup> {
    const parsed = parseBackup(text, SCHEMA_VERSION);
    if (!parsed.ok) return parsed;
    await this.r.restoreTables(parsed.tables);
    const patch = await this.readSettings();
    this.useCycle(patch.cycleStart ?? 1);
    this.pendingMonth = null;
    this.set({ ...patch, ...(await this.load(this.state.month)), status: 'ready' });
    return parsed;
  }

  /** Increments on every load; an older load that finishes late is dropped (month switch during a save). */
  private loadSeq = 0;
  /**
   * The month a switch is loading but has not applied yet. `state.month` only
   * changes when a load lands, so a save started in between used to re-load —
   * and re-apply — the month the user had just left, silently undoing the
   * switch (D-054). Anything that reloads targets this month while it is set.
   */
  private pendingMonth: YearMonth | null = null;
  private async loadLatest(month: YearMonth, extra?: Partial<AppState>) {
    const seq = ++this.loadSeq;
    let next: Partial<AppState>;
    try {
      next = await this.load(month);
    } catch (e) {
      // A load whose repository was closed under it (dispose, delete all data)
      // is dropped, not thrown: nobody is waiting for its result any more.
      if (seq !== this.loadSeq || this.repo === null) return;
      throw e;
    }
    if (seq !== this.loadSeq) {
      if (extra) this.set(extra);
      return;
    }
    this.pendingMonth = null;
    this.set({ ...extra, ...next });
  }

  private async mutate<T>(op: (r: FinanceRepository) => Promise<T>, extra?: Partial<AppState>): Promise<T> {
    const result = await op(this.r);
    await this.loadLatest(this.pendingMonth ?? this.state.month, extra);
    return result;
  }

  async dispose() {
    this.listeners.clear();
    await this.repo?.close();
    this.repo = null;
  }

  /** The current financial month (D-176): the calendar month unless the user starts it on payday. */
  private get nowMonth(): YearMonth {
    return cycleOf(dayFromDate(this.clock()), this.state.cycleStart);
  }

  /** Tell the repository (SQL grouping) and the rollover tracker which day the financial month starts on. */
  private useCycle(cs: number) {
    this.r.cycleStart = cs;
    this.state = { ...this.state, cycleStart: cs };
    this.lastSeenCurrentMonth = this.nowMonth;
  }

  /** Move the start of the financial month (D-176). Nothing stored changes; only how it is grouped. */
  async setCycleStart(n: number) {
    const cs = clampCycleStart(n);
    await this.r.setSetting(SettingKeys.cycleStart, String(cs));
    this.useCycle(cs);
    await this.setMonth(this.nowMonth);
  }

  get isCurrentMonth(): boolean {
    return sameMonth(this.state.month, this.nowMonth);
  }

  private backgroundedAt: number | null = null;
  /** The app went to the background (counts the next return as a visit, D-081). */
  onBackgrounded() {
    this.backgroundedAt = this.clock().getTime();
  }

  /** On return to foreground: follow a month rollover if viewing "now". */
  async onResumed() {
    const now = this.nowMonth;
    const prev = this.lastSeenCurrentMonth;
    // Only mark the rollover as seen once the app is in a state that can act on
    // it; otherwise a resume during loading swallowed it and the app sat on
    // last month until the user switched by hand (D-054).
    if (this.state.status !== 'ready') {
      this.set({});
      return;
    }
    this.lastSeenCurrentMonth = now;
    // A return from a system sheet (Face ID, share, a permission prompt) is not a visit.
    if (this.backgroundedAt != null && this.clock().getTime() - this.backgroundedAt >= MIN_AWAY_MS) void this.track('app_opened');
    this.backgroundedAt = null;
    await this.applyRecurring();
    if (!sameMonth(now, prev) && sameMonth(this.state.month, prev)) await this.setMonth(now);
    else this.set({});
  }

  // -- on-device usage log (D-081, usageLog.ts) ---------------------------------

  private usage = new UsageLog(() => this.clock(), {
    ready: () => !!this.repo && this.state.status === 'ready',
    current: () => this.state.events,
    save: async (serialized, events) => {
      await this.r.setSetting(SettingKeys.events, serialized);
      this.set({ events });
    },
  });
  track = (name: EventName) => this.usage.track(name);
  whenTracked = () => this.usage.whenTracked();
  // -- settings & onboarding -------------------------------------------------

  async completeOnboarding(args: {
    currency: Currency;
    monthlyIncomeMinor?: number | null;
    incomeLabel?: string;
    profile?: Profile | null;
    /** Record this salary by itself every payday from now on (D-156). */
    salaryPlan?: SalaryPlan | null;
    goal?: { name: string; targetMinor: number; targetDate: DayT } | null;
    budget?: { categoryKey: string; limitMinor: number } | null;
  }) {
    const result = await this.mutate(
      (r) =>
        r.completeOnboarding({
          currencyCode: args.currency.code,
          month: this.state.month,
          incomeMinor: args.monthlyIncomeMinor,
          incomeLabel: args.incomeLabel,
          profileJson: args.profile ? JSON.stringify(args.profile) : undefined,
          goal: args.goal,
          budget: args.budget,
        }),
      { currency: args.currency, onboarded: true, profile: args.profile ?? this.state.profile },
    );
    if (args.salaryPlan) {
      // This month's salary was just recorded by onboarding; the plan takes over from next month.
      await this.r.setSetting(SettingKeys.salaryApplied, monthKey(this.nowMonth));
      await this.setSalaryPlan(args.salaryPlan);
    }
    void this.track('onboarding_completed');
    if (args.monthlyIncomeMinor) void this.track('salary_setup_completed');
    if (args.budget) void this.track('budget_created');
    if (args.goal) void this.track('goal_created');
    return result;
  }

  /** Update questionnaire answers later (Settings → "Your plan"). */
  async setProfile(profile: Profile) {
    await this.r.setSetting(SettingKeys.profile, JSON.stringify(profile));
    this.set({ profile });
  }

  /** Turn the automatic salary on (new amount/day) or off (null), then catch up if payday has passed (D-156). */
  async setSalaryPlan(plan: SalaryPlan | null) {
    if (plan) await this.r.setSetting(SettingKeys.salaryPlan, JSON.stringify(plan));
    else await this.r.setSetting(SettingKeys.salaryPlan, '');
    this.set({ salaryPlan: plan });
    await this.applyAutoSalary();
  }

  /** On or after payday this month gets the salary once, never twice (autoPlans.ts, D-156). */
  async applyAutoSalary() {
    const plan = this.state.salaryPlan;
    if (plan && (await runSalary(this.r, plan, dayFromDate(this.clock()), this.state.cycleStart))) await this.loadLatest(this.state.month);
  }

  /** Record the fixed monthly payments that have come due (D-173); safe to call any time. */
  async applyRecurring() {
    const { plans, recorded } = await runRecurring(this.r, this.state.recurringPlans, dayFromDate(this.clock()), new Set(this.state.categoriesById.keys()));
    if (plans !== this.state.recurringPlans) this.set({ recurringPlans: plans });
    if (recorded > 0) await this.loadLatest(this.state.month);
  }

  /** A new fixed monthly payment; it starts at its next occurrence (never back-dated). */
  async addRecurringPlan(p: { amountMinor: number; categoryId: number; day: number; note: string }) {
    if (!canAddPlan(this.state.recurringPlans) || !(p.amountMinor > 0)) return;
    if (limitReached('fixedPayments', this.state.recurringPlans.length, this.state.plus)) throw new TierRequiredError('fixedPayments');
    const id = `${this.clock().getTime()}-${this.state.recurringPlans.length}`;
    await this.saveRecurring([...this.state.recurringPlans, { ...p, id, appliedThrough: firstApplied(dayFromDate(this.clock()), p.day) }]);
    await this.applyRecurring();
  }

  /** Stop a fixed payment; what it already recorded stays. */
  removeRecurringPlan(id: string) {
    return this.saveRecurring(this.state.recurringPlans.filter((p) => p.id !== id));
  }

  private async saveRecurring(recurringPlans: RecurringPlan[]) {
    await this.r.setSetting(SettingKeys.recurringPlans, JSON.stringify(recurringPlans));
    this.set({ recurringPlans });
  }

  /** Set (minor) or clear (null → automatic) the carry-over that flows into `month` (D-153). */
  async setCarryOver(month: YearMonth, minor: number | null) {
    const mk = monthKey(month);
    const cur = parseCarryOverrides((await this.r.loadSettings())[SettingKeys.carryOverrides]);
    if (minor == null) delete cur[mk];
    else cur[mk] = Math.max(0, Math.round(minor));
    await this.r.setSetting(SettingKeys.carryOverrides, JSON.stringify(cur));
    await this.loadLatest(this.state.month);
  }

  /** Save one setting and show it (the simple on/off and choice settings below). */
  private async pref(key: string, value: string, patch: Partial<AppState>) {
    await this.r.setSetting(key, value);
    this.set(patch);
  }

  /** Start or join a 7-day challenge (D-200); null leaves it. */
  setChallenge = (challenge: Challenge | null) => this.pref(SettingKeys.challenge, challenge ? JSON.stringify(challenge) : '', { challenge });
  /** D-201: remember this month's health score (only scores and part points) so the next month can say why it moved. */
  setPendingAuto = (list: readonly PendingItem[]) => this.pref(SettingKeys.pendingAuto, JSON.stringify(list), { pendingAuto: list });
  noteHealth = (p: HealthPoint) => { const next = recordHealth(this.state.healthHistory, p); return next === this.state.healthHistory ? Promise.resolve() : this.pref(SettingKeys.healthHistory, JSON.stringify(next), { healthHistory: next }); };
  setLocale = (locale: Locale) => this.pref(SettingKeys.locale, locale, { locale });
  setThemeMode = (themeMode: ThemeMode) => this.pref(SettingKeys.themeMode, themeMode, { themeMode });
  setHomeStyle = (homeStyle: 'simple' | 'rich') => this.pref(SettingKeys.homeStyle, homeStyle, { homeStyle });
  setAppLock = (appLock: boolean) => this.pref(SettingKeys.appLock, appLock ? '1' : '0', { appLock });
  async setCountry(country: string) {
    const c = countryFromCode(country);
    if (!c) return;
    await this.r.setSetting(SettingKeys.country, c.code);
    this.set({ country: c.code });
  }

  setClassicSign = (classicSign: boolean) => this.pref(SettingKeys.currencySign, classicSign ? 'classic' : 'new', { classicSign });
  setHideAmounts = (hideAmounts: boolean) => this.pref(SettingKeys.hideAmounts, hideAmounts ? '1' : '0', { hideAmounts });

  /** "Not now" on a guidance step: hidden for the rest of the current month. */
  async dismissGuidance(id: string) {
    const key = monthKey(this.nowMonth);
    // Keep only this month's entries so the setting never grows.
    const kept = Object.fromEntries(Object.entries(this.state.dismissedGuidance).filter(([, v]) => v === key));
    const dismissedGuidance = { ...kept, [id]: key };
    await this.r.setSetting(SettingKeys.dismissedGuidance, JSON.stringify(dismissedGuidance));
    this.set({ dismissedGuidance });
  }

  /** «For you» signal: opened/asked/"less like this" on `topic` (hides `itemId` this month). Settings only. */
  async feedLearn(topic: FeedTopic, signal: FeedSignal, itemId?: string) {
    const key = monthKey(this.nowMonth);
    const feedPrefs = learn(this.state.feedPrefs, key, topic, signal, itemId);
    await this.r.setSetting(SettingKeys.feedPrefs, JSON.stringify(feedPrefs));
    this.set({ feedPrefs });
  }

  /** Forget everything the «For you» card learned. */
  async feedReset() {
    await this.r.setSetting(SettingKeys.feedPrefs, JSON.stringify(EMPTY_PREFS));
    this.set({ feedPrefs: EMPTY_PREFS });
  }

  /** The weekly review is done: remember the day, the streak and the freedom days now (D-075). */
  async completeWeeklyReview(freedomDays: number | null) {
    const reviewLog = completeReview(this.state.reviewLog, dayFromDate(this.clock()), weekendDays(this.state.country, this.state.currency.code), freedomDays);
    await this.r.setSetting(SettingKeys.weeklyReview, serializeReviewLog(reviewLog));
    this.set({ reviewLog });
  }

  /** "Not now" on the weekly review: hidden until next week; the streak is kept as it is. */
  async skipWeeklyReview() {
    const reviewLog = { ...this.state.reviewLog, skipped: dayFromDate(this.clock()) };
    await this.r.setSetting(SettingKeys.weeklyReview, serializeReviewLog(reviewLog));
    this.set({ reviewLog });
  }

  /** «ما صرفت شي اليوم»: an honest day without spending keeps the logging streak (D-118). */
  async markNoSpendToday() {
    const restDays = markRestDay(this.state.restDays, dayFromDate(this.clock()));
    await this.r.setSetting(SettingKeys.restDays, JSON.stringify(restDays));
    this.set({ restDays });
  }

  setNotifyPrefs = (notifyPrefs: NotifyPrefs) => this.pref(SettingKeys.notify, JSON.stringify(notifyPrefs), { notifyPrefs });

  /** Add many expenses together or none (CSV import, D-175). */
  importExpenses = (rows: Omit<Expense, 'id'>[]) => this.mutate((r) => r.atomically(async (tx) => { for (const e of rows) await r.addExpense(e, tx); }));
  markBackedUp = () => this.pref(SettingKeys.lastBackup, String(this.clock().getTime()), { lastBackupAt: this.clock().getTime() });
  setTextScale = (textScale: number) => this.pref(SettingKeys.textScale, String(textScale), { textScale });

  setArabicDigits = (arabicDigits: boolean) => this.pref(SettingKeys.digits, arabicDigits ? 'arab' : 'latn', { arabicDigits });

  /** Buy Tharwati+ through the store adapter. Returns true when the store confirms it. */
  async buyPlus(productId: PlusProductId): Promise<boolean> {
    const ok = await this.billing.purchase(productId);
    if (ok) this.set({ plus: true });
    return ok;
  }

  /** Restore a purchase made on another device or before a reinstall. */
  async restorePlus(): Promise<boolean> {
    const ok = await this.billing.restore();
    if (ok) this.set({ plus: true });
    return ok;
  }

  setTourDone = () => this.pref(SettingKeys.tourDone, '1', { tourDone: true });
  setHaptics = (haptics: boolean) => this.pref(SettingKeys.haptics, haptics ? '1' : '0', { haptics });

  async setMonth(month: YearMonth) {
    this.pendingMonth = month;
    await this.loadLatest(month);
  }

  // -- mutations -------------------------------------------------------------

  /** Passes a mutation's result through and counts `name` (without waiting for the count). */
  private after = (name: EventName) => <T>(x: T): T => {
    void this.track(name);
    return x;
  };

  addExpense = (e: Omit<Expense, 'id'>) => this.mutate((r) => r.addExpense(e)).then(this.after('expense_added'));
  addHolding = (h: { name: string; kind: HoldingKind; currency: string; note?: string }) => {
    // Enforced here, not only by hiding a button (MONETIZATION.md): a free user keeps FREE_LIMITS.holdings.
    if (!hasPlus(this.state.plus) && this.state.holdings.length >= FREE_LIMITS.holdings) return Promise.reject(new PlusRequiredError('holdings'));
    return this.mutate((r) => r.addHolding(h));
  };
  setHoldingPrice = (id: number, priceMinor: number | null) => this.mutate((r) => r.setHoldingPrice(id, priceMinor, this.state.today));
  deleteHolding = (id: number) => this.mutate((r) => r.deleteHolding(id));
  addHoldingTx = (t: Omit<LedgerTx, 'id'>) => this.mutate((r) => r.addHoldingTx(t));
  deleteHoldingTx = (id: number) => this.mutate((r) => r.deleteHoldingTx(id));
  updateExpense = (e: Expense) => this.mutate((r) => r.updateExpense(e));
  deleteExpense = (id: number) => this.mutate((r) => r.deleteExpense(id));
  addIncome = (amountMinor: number, label = '') => this.mutate((r) => r.addIncome(this.state.month, amountMinor, label)).then(this.after('salary_setup_completed'));
  updateIncome = (e: IncomeEntry) => this.mutate((r) => r.updateIncome(e));
  deleteIncome = (id: number) => this.mutate((r) => r.deleteIncome(id));
  copyIncomeFromPreviousMonth = () => this.mutate((r) => r.copyIncome(addMonths(this.state.month, -1), this.state.month)).then(this.after('salary_setup_completed'));
  setBudget = (categoryId: number, limitMinor: number | null) => {
    const isNew = limitMinor !== null && !this.state.budgets.has(categoryId);
    return this.mutate((r) => r.setBudget(categoryId, limitMinor)).then(isNew ? this.after('budget_created') : (x) => x);
  };
  addCategory = (name: string, iconCode?: number) => this.mutate((r) => r.addCategory(name, iconCode));
  renameCategory = (id: number, name: string | null, iconCode?: number) => this.mutate((r) => r.renameCategory(id, name, iconCode));
  removeCategory = (id: number) => this.mutate((r) => r.removeCategory(id));
  addGoal = (args: { name: string; targetMinor: number; targetDate: Day; initialSavedMinor?: number }) => this.mutate((r) => r.addGoal({ ...args, today: dayFromDate(this.clock()) })).then(this.after('goal_created'));
  updateGoal = (args: { id: number; name: string; targetMinor: number; targetDate: Day }) => this.mutate((r) => r.updateGoal(args));
  deleteGoal = (id: number) => this.mutate((r) => r.deleteGoal(id));
  addContribution = (goalId: number, amountMinor: number) => this.mutate((r) => r.addContribution(goalId, amountMinor, dayFromDate(this.clock()))).then(this.after('goal_progress_updated'));
  setGoalPaused = (id: number, paused: boolean) => this.mutate((r) => r.setGoalPaused(id, paused));
  addDebt = (d: { name: string; remainingMinor: number; annualRatePercent: number; monthlyPaymentMinor: number; dueDay: number | null }) => this.mutate((r) => r.addDebt(d));
  updateDebt = (d: { id: number; name: string; remainingMinor: number; annualRatePercent: number; monthlyPaymentMinor: number; dueDay: number | null }) => this.mutate((r) => r.updateDebt(d));
  deleteDebt = (id: number) => this.mutate((r) => r.deleteDebt(id));
  addDebtPayment = (args: { debtId: number; amountMinor: number; alsoExpense: boolean; note: string }) => this.mutate((r) => r.addDebtPayment({ ...args, date: dayFromDate(this.clock()) }));
  addAsset = (a: { name: string; kind: AssetKind; valueMinor: number; isEstimate: boolean }) => this.mutate((r) => r.addAsset({ ...a, today: dayFromDate(this.clock()) }));
  updateAsset = (a: { id: number; name: string; kind: AssetKind; valueMinor: number; isEstimate: boolean }) => this.mutate((r) => r.updateAsset({ ...a, today: dayFromDate(this.clock()) }));
  deleteAsset = (id: number) => this.mutate((r) => r.deleteAsset(id));

  addAccount = (a: { name: string; kind: AccountKind; openingMinor: number }) => limitReached('accounts', this.state.accounts.length, this.state.plus) ? Promise.reject(new TierRequiredError('accounts')) : this.mutate((r) => r.accounts.add({ ...a, today: dayFromDate(this.clock()) }));
  renameAccount = (id: number, name: string) => this.mutate((r) => r.accounts.rename(id, name));
  archiveAccount = (id: number) => this.mutate((r) => r.accounts.archive(id));
  addTransfer = (t: { fromId: number; toId: number; amountMinor: number; note?: string }) => this.mutate((r) => r.accounts.addTransfer({ ...t, day: dayFromDate(this.clock()) }));
  deleteTransfer = (id: number) => this.mutate((r) => r.accounts.deleteTransfer(id));

  /** Raw tables for a manual export (read-only). */
  exportTables = () => this.r.exportTables();

  /** Permanently deletes the database and returns to first run. */
  async deleteAllData() {
    this.usage.reset();
    try {
      await this.repo?.close();
      this.repo = null;
      await this.driver.destroy();
      this.set({ currency: DEFAULT_CURRENCY, onboarded: false, locale: 'ar', month: cycleOf(dayFromDate(this.clock()), 1), profile: null });
    } finally {
      // Always reopen, so a failure never leaves a half-closed app.
      await this.init();
    }
  }
}
