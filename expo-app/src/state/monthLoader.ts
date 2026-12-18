import { parseHomeLayout } from '../domain/homeLayout';
import { parseFeedPrefs } from '../domain/feed';
import { parseReviewLog } from '../domain/weeklyReview';
import { countryFromCode } from '../core/countries';
import { parseNotifyPrefs } from '../domain/notifyPlan';
import { parseRestDays } from '../domain/habit';
import { parseChallenge } from '../domain/challenge';
import { parseEvents } from '../domain/events';
import { netWorth } from '../domain/wealth';
import { parseNetWorthHistory } from '../domain/netWorthHistory';
import { parsePending } from '../domain/autoInbox';
import { parseHealthHistory } from '../domain/healthHistory';
import { CLASSIC_SIGN_BY_DEFAULT, currencyFromCode } from '../core/currency';
import { addMonths, dayFromDate, monthKey, sameMonth, YearMonth } from '../core/dates';
import { FinanceRepository, SettingKeys } from '../data/repository';
import { carriedIn } from '../domain/analytics';
import { parseProfile } from '../domain/profile';
import { parseCarryOverrides, parseDismissed, parseSalaryPlan } from './settingsParse';
import { clampCycleStart, cycleEndDay, cycleOf, cycleStartDay, paceDay } from '../core/cycle';
import { parseRecurringPlans } from '../domain/recurringPlans';
import { parseJamiyas } from '../domain/jamiya';
import { parseGoldPrice } from '../domain/zakat';
import { parseSplitGroups } from '../domain/split';
import { logNetWorth } from './autoPlans';
import type { AppState } from './appState';

/**
 * D-225: reading the database into state, out of the controller — one viewed month (with its history,
 * budgets, accounts and totals) and every stored setting. No writes except the monthly net-worth point.
 */
export async function loadMonth(r: FinanceRepository, month: YearMonth, clock: () => Date): Promise<Partial<AppState>> {
  const today = dayFromDate(clock());
  const cs = r.cycleStart;
  const isCurrentMonth = sameMonth(month, cycleOf(today, cs));
  // Independent reads run together: SQLite still serialises them, but the
  // awaits no longer queue one after another (performance review #16).
  const [all, incomes, history, budgets, goals, debts, assets, prevIncomes, trend, prevSamePeriod, holdings, holdingTxs, accounts, transfers, before, monthTransfers] = await Promise.all([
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
    r.accounts.transfersIn(cycleStartDay(month, cs), cycleEndDay(month, cs)),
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
    monthTransfers,
  };
}

/** Every stored setting, read into state shape (used by init and by restore). */
export async function readSettings(r: FinanceRepository): Promise<Partial<AppState>> {
  const s = await r.loadSettings();
  const theme = s[SettingKeys.themeMode];
  const patch: Partial<AppState> = {
    currency: currencyFromCode(s[SettingKeys.currency]),
    locale: s[SettingKeys.locale] === 'en' ? 'en' : 'ar',
    // Light is the default (D-020); dark/system only when the user chose it.
    themeMode: theme === 'dark' || theme === 'system' ? theme : 'light',
    homeStyle: s[SettingKeys.homeStyle] === 'simple' ? 'simple' : 'rich', // D-223: the dashboard is the home; the simple one stays a choice
    homeLayout: parseHomeLayout(s[SettingKeys.homeLayout]),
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
    jamiyas: parseJamiyas(s[SettingKeys.jamiyas]),
    goldPrice: parseGoldPrice(s[SettingKeys.goldPrice]),
    splitGroups: parseSplitGroups(s[SettingKeys.splitGroups]),
  };
  return patch;
}
