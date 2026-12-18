import { focusOptions } from '../domain/quizFlow';
import { buildTransactions } from '../domain/transactions';
import { backupDue } from '../domain/backupReminder';
import { cycleDaysLeft, cycleLength, cycleOf, cycleStartDay, paceDay } from '../core/cycle';
import { weekPlan as planWeek, type WeekPlan } from '../domain/weekPlan';
import { spendStats, type SpendStats } from '../domain/monthReport';
import { addDays, Day, dayKey, dayToDate, daysInMonth, monthOf, sameMonth } from '../core/dates';
import * as fe from '../domain/financeEngine';
import {
  averageSpending,
  daysUntilPayday,
  daysToNextPayday,
  healthScore,
  HealthScore,
  MonthTotals,
  FIXED_CATEGORY_KEYS,
  projectMonthEndSpending,
} from '../domain/analytics';
import { hasSpendableAccount, spendableBalance } from '../domain/accounts';
import { safeToSpendEngine } from '../domain/safeToSpendEngine';
import { buildGuidance, Guidance, withoutDismissed } from '../domain/guidance';
import { nextSeason, SeasonKey } from '../domain/seasons';
import { jamiyaDue } from '../domain/jamiya';
import { essentialMonthTotals, evaluatePrinciples, liquidSavings, PrincipleResult } from '../domain/principles';
import { investReadiness } from '../domain/investing';
import { freedom as findFreedom, Freedom } from '../domain/freedom';
import { reviewDue, reviewOpens, weekExtras, type WeekExtras, weekSummary, type WeekSummary } from '../domain/weeklyReview';
import { Persona, readPersona, weekendDays } from '../domain/persona';
import { netWorth, NetWorth } from '../domain/wealth';
import { buildInsights, Insight } from '../domain/insights';
import { moneyMachine as findMoney, MoneyMachine } from '../domain/moneyMachine';
import { dailyTotals, detectRecurring, RecurringPayment, unusualExpense, UnusualExpense, weekdayPattern, WeekdayPattern } from '../domain/smart';
import { suggestPlan } from '../domain/profile';
import { budgetOutlook, BudgetOutlook, goalEta, GoalEta } from '../domain/forecast';
import { EMERGENCY_GOAL_NAMES, type Category, type CategorySpend, type Expense } from '../domain/models';
import { DUE_NOTICE_DAYS, HORIZON_DAYS, type NotifyFacts } from '../domain/notifyPlan';
import { rankShortcuts, usualLogMinute } from '../domain/habit';
import type { AppState } from './appController';

/**
 * «Today» and the loaded history moved back by `cycleStart - 1` days (D-176), so month-based domain code
 * (guidance, principles, readiness) sees the financial month as a calendar month. Used only for amounts and
 * ids, never for a date that is shown. Identical to the real values when the cycle starts on the 1st.
 */
function cycleView(s: AppState): { today: Day; history: readonly Expense[] } {
  if (s.cycleStart === 1) return { today: s.today, history: s.history };
  return { today: paceDay(s.today, s.cycleStart), history: s.history.map((e) => ({ ...e, date: paceDay(e.date, s.cycleStart) })) };
}

const incomeTotalRaw = (s: AppState) => fe.sumMinor(s.incomes.map((i) => i.amountMinor));
const expenseTotalRaw = (s: AppState) => fe.sumMinor(s.expenses.map((e) => e.amountMinor));
export const netCashFlow = (s: AppState) => fe.netCashFlow(incomeTotal(s), expenseTotal(s));
export const savingsRate = (s: AppState) => fe.savingsRate(incomeTotal(s), expenseTotal(s));
/** What this month has to live on: its income plus what earlier months left over (D-082). */
export const availableTotal = (s: AppState) => incomeTotal(s) + s.carryOverMinor;
/** What is left of that after this month's spending (may be negative). */
export const monthRemaining = (s: AppState) => availableTotal(s) - expenseTotal(s);
/** D-225: the viewed month's expenses, refunds, income and transfers as one history, newest first. */
const transactionsRaw = (s: AppState) => buildTransactions({ expenses: s.expenses, incomes: s.incomes, transfers: s.monthTransfers, incomeDay: cycleStartDay(s.month, s.cycleStart) });
/** Refunded so far against one expense (its linked refund rows), as a positive amount. */
export const refundedOf = (s: AppState, expenseId: number) => s.history.filter((e) => e.kind === 'refund' && e.refundOf === expenseId).reduce((a, e) => a - e.amountMinor, 0);
const totalBudgetRaw = (s: AppState) => fe.sumMinor(s.budgets.values());
export const isViewingCurrentMonth = (s: AppState) => sameMonth(s.month, cycleOf(s.today, s.cycleStart));

/** Per-category spend incl. budgeted-but-unspent categories, largest first. */
function spendsRaw(s: AppState): CategorySpend[] {
  const byCat = new Map<number, number>();
  for (const e of s.expenses) byCat.set(e.categoryId, (byCat.get(e.categoryId) ?? 0) + e.amountMinor);
  for (const id of s.budgets.keys()) if (!byCat.has(id)) byCat.set(id, 0);
  const out: CategorySpend[] = [];
  byCat.forEach((spent, id) => {
    const category = s.categoriesById.get(id);
    if (category) out.push({ category, spentMinor: spent, limitMinor: s.budgets.get(id) ?? null });
  });
  return out.sort((a, b) => b.spentMinor - a.spentMinor);
}

export function insights(s: AppState): Insight[] {
  return buildInsights({
    incomeMinor: incomeTotal(s),
    expensesMinor: expenseTotal(s),
    spends: spends(s),
    goals: s.goals.filter((g) => !g.paused),
    today: s.today,
    assessGoalFeasibility: isViewingCurrentMonth(s),
  });
}

// -- analytics ------------------------------------------------------------------

/** Previous month's totals from the trend (null if not loaded). */
export function previousMonthTotals(s: AppState): MonthTotals | null {
  return s.trend.length >= 2 ? s.trend[s.trend.length - 2] : null;
}

export function health(s: AppState): HealthScore {
  const sp = spends(s).filter((x) => x.limitMinor != null);
  return healthScore({
    incomeMinor: incomeTotal(s),
    expensesMinor: expenseTotal(s),
    budgetedCategories: sp.length,
    categoriesOverBudget: sp.filter((x) => x.spentMinor > (x.limitMinor ?? 0)).length,
    // Counted like the emergency fund elsewhere (goals vs cash/bank, never both).
    totalSavedMinor: liquidSavings(s.goals, s.assets),
    monthlySpendingMinor: averageSpending([...s.trend]) ?? expenseTotal(s),
  });
}

export interface SafeToSpend {
  /** D-240: min(budget ceiling, cash ceiling). */
  perDayMinor: number;
  budgetPerDayMinor: number;
  /** null when the owner has no cash/bank account. */
  cashPerDayMinor: number | null;
  binding: 'budget' | 'cash' | 'equal';
  daysLeft: number;
  untilPayday: boolean;
  plannedSavingMinor: number;
  incomeMinor: number;
  /** Left over from earlier months (D-082). */
  carriedMinor: number;
  /** incomeMinor + carriedMinor: what the spending is measured against. */
  availableMinor: number;
  spentMinor: number;
  /** Instalments due before payday and not yet paid this month: already spoken for. */
  reserved: { name: string; day: Day; amountMinor: number }[];
  reservedMinor: number;
  /** Number of expenses recorded this month (shown as the basis of "spent"). */
  expenseCount: number;
}

/**
 * Only for the current month, once it has money to live on: income recorded
 * this month or money left over from earlier months (D-082). Uses the payday from the
 * questionnaire when set, otherwise the days left in the month.
 */
function safeToSpendRaw(s: AppState): SafeToSpend | null {
  const income = incomeTotal(s);
  const available = availableTotal(s);
  if (!isViewingCurrentMonth(s) || available <= 0) return null;
  const payday = s.profile?.payday ?? null;
  // On payday itself the salary must last until the NEXT payday.
  const daysLeft = payday != null ? daysUntilPayday(s.today, payday) || daysToNextPayday(s.today, payday) : cycleDaysLeft(s.today, s.cycleStart);
  const plannedSavingMinor = s.profile ? suggestPlan(s.profile, income, s.currency).monthlySavingMinor : 0;
  const reserved = dueBeforePayday(s, daysLeft);
  const reservedMinor = reserved.reduce((a, r) => a + r.amountMinor, 0);
  // D-240: the lower of the budget ceiling and the cash ceiling (cash + bank accounts only).
  const engine = safeToSpendEngine({ availableMinor: available, spentMinor: expenseTotal(s), plannedSavingMinor, reservedMinor, daysLeft, liquidMinor: hasSpendableAccount(s.accounts) ? spendableBalance(s.accounts) : null });
  return {
    perDayMinor: engine.perDayMinor,
    budgetPerDayMinor: engine.budgetPerDayMinor,
    cashPerDayMinor: engine.cashPerDayMinor,
    binding: engine.binding,
    daysLeft,
    untilPayday: payday != null,
    plannedSavingMinor,
    incomeMinor: income,
    carriedMinor: s.carryOverMinor,
    availableMinor: available,
    spentMinor: expenseTotal(s),
    reserved,
    reservedMinor,
    expenseCount: s.expenses.length,
  };
}

/** Month-end spending forecast (current month only, once spending exists). */
function monthEndForecastRaw(s: AppState): number | null {
  const spent = expenseTotal(s);
  if (!isViewingCurrentMonth(s) || spent === 0) return null;
  const fixed = spends(s)
    .filter((x) => x.category.key != null && (FIXED_CATEGORY_KEYS as readonly string[]).includes(x.category.key))
    .reduce((a, x) => a + x.spentMinor, 0);
  return projectMonthEndSpending(spent - fixed, paceDay(s.today, s.cycleStart), fixed);
}

// -- smart (src/domain/smart.ts) -----------------------------------------------

/** Ids of the categories paid about once a month (rent, bills, instalments). */
function fixedCategoryIdsRaw(s: AppState): Set<number> {
  const keys = FIXED_CATEGORY_KEYS as readonly string[];
  return new Set([...s.categoriesById.values()].filter((c) => c.key != null && keys.includes(c.key)).map((c) => c.id));
}

/** Recurring payments seen in the 3 months before the viewed month. */
const recurringRaw = (s: AppState): RecurringPayment[] => detectRecurring(cycleView(s).history, s.month, fixedCategoryIds(s));

/** Everyday-spending weekday habit over the loaded history (fixed bills excluded). */
const weekdayHabitRaw = (s: AppState): WeekdayPattern | null => weekdayPattern(s.history, fixedCategoryIds(s));

/** Latest unusually large everyday expense of the viewed month. */
export const unusual = (s: AppState): UnusualExpense | null => unusualExpense(cycleView(s).history, s.month, fixedCategoryIds(s));

/** Everyday spending per day of the viewed month (rent and bills excluded, so habits show). */
export function calendar(s: AppState): number[] {
  const fixed = fixedCategoryIds(s);
  const shift = (e: Expense) => (s.cycleStart === 1 ? e : { ...e, date: paceDay(e.date, s.cycleStart) });
  return dailyTotals(
    s.expenses.filter((e) => !fixed.has(e.categoryId)).map(shift),
    s.month,
  );
}

// -- guidance (src/domain/guidance.ts) -------------------------------------------

/** The real date of day number `dayInCycle` of the viewed financial month (a run-out day from the forecast is one). */
export const cycleDate = (s: AppState, dayInCycle: number): Day => addDays(cycleStartDay(s.month, s.cycleStart), dayInCycle - 1);

/** Ranked next steps for the CURRENT month, minus those dismissed this month. */
export function guidance(s: AppState, names: { emergency: string; season: (key: SeasonKey, year: number) => string }): Guidance[] {
  if (!isViewingCurrentMonth(s)) return [];
  const income = incomeTotal(s);
  const next = nextSeason(s.today);
  const v = cycleView(s);
  const items = buildGuidance({
    today: v.today,
    incomeMinor: income,
    expensesMinor: expenseTotal(s),
    spends: spends(s),
    history: v.history,
    categories: [...s.categoriesById.values()],
    goals: s.goals,
    assets: s.assets,
    currency: s.currency,
    emergencyGoalName: names.emergency,
    payday: s.profile?.payday ?? null,
    plannedSavingMinor: s.profile ? suggestPlan(s.profile, income, s.currency).monthlySavingMinor : 0,
    season: next ? { ...next, goalName: names.season(next.key, next.date.year) } : null,
  });
  return withoutDismissed(items, s.dismissedGuidance, s.month);
}

// -- wealth principles (src/domain/principles.ts) ------------------------------

/** Book principles checked against the CURRENT month's data. */
export function principles(s: AppState): PrincipleResult[] {
  const v = cycleView(s);
  return evaluatePrinciples({
    today: v.today,
    incomeMinor: incomeTotal(s),
    expensesMinor: monthEndForecast(s) ?? expenseTotal(s),
    history: v.history,
    categories: [...s.categoriesById.values()],
    spends: spends(s),
    goals: s.goals,
    debts: s.debts,
    assets: s.assets,
  });
}

/** How the user actually spends (src/domain/persona.ts, D-045). */
function personaRaw(s: AppState): Persona {
  return readPersona({ history: s.history, categories: [...s.categoriesById.values()], currencyCode: s.currency.code, countryCode: s.country, payday: s.profile?.payday ?? null });
}

// -- investing (src/domain/investing.ts) ----------------------------------------

/** Investment readiness from the CURRENT month's data. */
export function readiness(s: AppState) {
  const totals = essentialMonthTotals(cycleView(s).history, [...s.categoriesById.values()], monthOf(cycleView(s).today));
  return investReadiness({
    monthlyEssentialMinor: totals.length >= 2 ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : null,
    liquidMinor: liquidSavings(s.goals, s.assets),
    debts: s.debts,
    incomeMinor: incomeTotal(s),
    expensesMinor: monthEndForecast(s) ?? expenseTotal(s),
    // Complete months only: the open month would always look "unsteady".
    pastMonthTotals: s.trend.filter((t) => !sameMonth(t.month, cycleOf(s.today, s.cycleStart))).map((t) => t.expensesMinor),
    goals: s.goals,
    emergencyNames: Object.values(EMERGENCY_GOAL_NAMES),
  });
}

// -- freedom (src/domain/freedom.ts, D-074) ------------------------------------

/** «أيام حريتك»: the runway in days, the ladder to a year, and the summit. */
export function freedom(s: AppState): Freedom {
  return findFreedom({
    today: s.today,
    history: s.history,
    categories: [...s.categoriesById.values()],
    trend: s.trend,
    goals: s.goals,
    assets: s.assets,
    debts: s.debts,
    plannedSavingMinor: s.profile ? suggestPlan(s.profile, incomeTotal(s), s.currency).monthlySavingMinor : 0,
  });
}

// -- weekly review (src/domain/weeklyReview.ts, D-075) ---------------------------

/** Days of history that count as "recently active" for the weekly review card. */
const REVIEW_ACTIVE_DAYS = 28;

/** Whether this week's review is waiting: current month, some recent records, not done or skipped this week. */
export function weeklyReviewDue(s: AppState): boolean {
  if (!isViewingCurrentMonth(s)) return false;
  const since = dayKey(addDays(s.today, -(REVIEW_ACTIVE_DAYS - 1)));
  if (!s.history.some((e) => dayKey(e.date) >= since)) return false;
  return reviewDue(s.today, s.reviewLog, weekendDays(s.country, s.currency.code));
}

/** The last 7 days against the user's usual week. */
export const weekInReview = (s: AppState): WeekSummary => weekSummary(s.history, s.today);

/** Review v2 (D-081): last week, budgets, savings and one idea, from the same week. */
export const weekReviewExtras = (s: AppState): WeekExtras =>
  weekExtras({ history: s.history, monthExpenses: s.expenses, budgets: s.budgets, goals: s.goals, today: s.today, week: weekInReview(s) });

// -- wealth (src/domain/wealth.ts) -------------------------------------------------

const wealthRaw = (s: AppState): NetWorth => netWorth(s.assets, s.debts, s.accounts.map((a) => a.balanceMinor));

// -- quick bar (home) ------------------------------------------------------------

/** Spent today and over the last 7 days (today included), from the loaded history. */
function recentSpendingRaw(s: AppState): { todayMinor: number; weekMinor: number } {
  // Calendar days, not 24-hour blocks: millisecond stepping moves a day across
  // a daylight-saving transition (D-054).
  const week = new Map(Array.from({ length: 7 }, (_, i) => [dayKey(addDays(s.today, -i)), i]));
  const todayKey = dayKey(s.today);
  let todayMinor = 0;
  let weekMinor = 0;
  for (const e of s.history) {
    const k = dayKey(e.date);
    if (k === todayKey) todayMinor += e.amountMinor;
    if (week.has(k)) weekMinor += e.amountMinor;
  }
  return { todayMinor, weekMinor };
}

/** Spending per day for the last 7 days, oldest first (today last). */
function lastSevenDaysRaw(s: AppState): { day: Day; totalMinor: number; count: number }[] {
  const out = Array.from({ length: 7 }, (_, i) => ({ day: addDays(s.today, i - 6), totalMinor: 0, count: 0 }));
  const index = new Map(out.map((x, i) => [dayKey(x.day), i]));
  for (const e of s.history) {
    const i = index.get(dayKey(e.date));
    if (i != null) {
      out[i].totalMinor += e.amountMinor;
      out[i].count += 1;
    }
  }
  return out;
}

const DEFAULT_SHORTCUTS = ['food', 'transport', 'shopping', 'utilities'];

/** The user's most used everyday categories (fallback: common ones), for one-tap entry. */
/**
 * Every category, the ones this person records most first (D-107). The full
 * expense form and quick-add list categories in the same order, so a hand
 * learns one place for "food" instead of hunting through a fixed list.
 */
export function categoriesByUse(s: AppState): Category[] {
  const uses = new Map<number, number>();
  for (const e of s.history) uses.set(e.categoryId, (uses.get(e.categoryId) ?? 0) + 1);
  return [...s.categories].sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) || a.id - b.id);
}

export function shortcutCategories(s: AppState, n = 4, now: Date = new Date()): Category[] {
  const fixed = fixedCategoryIds(s);
  // D-118: recent uses weigh more, and so do uses at this time of day.
  const used = rankShortcuts(s.history, s.categories.filter((c) => !fixed.has(c.id)), s.today, now.getHours() * 60 + now.getMinutes());
  // D-155: until there is history, the shortcuts are the areas this person's group spends on most.
  const seeds = s.profile?.segment ? [...(s.profile.focusCategory ? [s.profile.focusCategory] : []), ...focusOptions(s.profile.segment)] : DEFAULT_SHORTCUTS;
  const fill = [...new Set<string>([...seeds, ...DEFAULT_SHORTCUTS])].map((k) => s.categories.find((c) => c.key === k)).filter((c): c is Category => !!c && !used.includes(c));
  return [...used, ...fill].slice(0, n);
}

// -- home: where am I (D-061) ---------------------------------------------------

/**
 * Obligation payments due in the next `withinDays` days, soonest first. A due
 * day past the end of a short month falls on its last day; an obligation with
 * no due day or no monthly payment is skipped rather than guessed.
 */
export function upcomingPayments(s: AppState, withinDays = 10): { debt: AppState['debts'][number]; day: Day; inDays: number }[] {
  const out: { debt: AppState['debts'][number]; day: Day; inDays: number }[] = [];
  for (const d of s.debts) {
    if (d.dueDay == null || d.remainingMinor <= 0 || d.monthlyPaymentMinor <= 0) continue;
    for (let k = 0; k <= 1; k++) {
      const m = k === 0 ? { year: s.today.year, month: s.today.month } : s.today.month === 12 ? { year: s.today.year + 1, month: 1 } : { year: s.today.year, month: s.today.month + 1 };
      const day: Day = { ...m, day: Math.min(d.dueDay, daysInMonth(m.year, m.month)) };
      const inDays = Math.round((dayToDate(day).getTime() - dayToDate(s.today).getTime()) / 86400000);
      if (inDays >= 0) {
        if (inDays <= withinDays) out.push({ debt: d, day, inDays });
        break;
      }
    }
  }
  return out.sort((a, b) => a.inDays - b.inDays || a.debt.id - b.debt.id);
}

/**
 * Instalments that fall due before the next payday (within `daysLeft − 1`
 * days, today included) and have no payment recorded in their due month.
 * Without this, "available today" counted money already owed as spendable
 * (FINANCIAL_INTEGRITY F-20). Never more than what is still owed.
 */
export function dueBeforePayday(s: AppState, daysLeft: number): { name: string; day: Day; amountMinor: number }[] {
  return upcomingPayments(s, Math.max(0, daysLeft - 1))
    .filter(({ debt, day }) => !(debt.lastPaidDay && debt.lastPaidDay.year === day.year && debt.lastPaidDay.month === day.month))
    .map(({ debt, day }) => ({ name: debt.name, day, amountMinor: Math.min(debt.monthlyPaymentMinor, debt.remainingMinor) }))
    // D-245: a savings-group share due before payday is spoken for too.
    .concat(jamiyaDue(s.jamiyas, s.today, Math.max(0, daysLeft - 1)).map(({ jamiya, day }) => ({ name: jamiya.name, day, amountMinor: jamiya.shareMinor })));
}

/** Money leaks (تسريبات المال): small repeats priced over a year. Current month only — it reads "the last 30 days". */
export function moneyMachine(s: AppState): MoneyMachine | null {
  if (!isViewingCurrentMonth(s)) return null;
  return findMoney({ history: s.history, today: s.today, billCategoryIds: fixedCategoryIds(s) });
}

// -- looking ahead (src/domain/forecast.ts, D-062) -------------------------------

export interface UpcomingPayment {
  /** 'debt': a recorded instalment with a due day. 'expected': read from the user's own repeats. 'jamiya': a savings-group share (D-245). */
  kind: 'debt' | 'expected' | 'jamiya';
  /** Stable key, e.g. "debt:3" or "rec:12:نتفليكس". */
  key: string;
  /** Debt name or the payment's note ('' → show the category). */
  name: string;
  categoryId: number | null;
  amountMinor: number;
  day: Day;
  inDays: number;
}

/**
 * What is about to be paid in the next `withinDays` days (today included),
 * soonest first: debt instalments not yet paid for their due month, and
 * monthly repeats (bills, subscriptions) predicted from the 3 months before.
 * Current month only.
 */
export function upcoming(s: AppState, withinDays = 10): UpcomingPayment[] {
  if (!isViewingCurrentMonth(s)) return [];
  const out: UpcomingPayment[] = [];
  for (const { debt, day, inDays } of upcomingPayments(s, withinDays)) {
    if (debt.lastPaidDay && debt.lastPaidDay.year === day.year && debt.lastPaidDay.month === day.month) continue;
    out.push({ kind: 'debt', key: `debt:${debt.id}`, name: debt.name, categoryId: null, amountMinor: Math.min(debt.monthlyPaymentMinor, debt.remainingMinor), day, inDays });
  }
  // Instalments recorded as expenses would also repeat: the debt's own schedule wins.
  const debtCat = s.debts.some((d) => d.dueDay != null && d.remainingMinor > 0) ? [...s.categoriesById.values()].find((c) => c.key === 'debt')?.id : undefined;
  const next = s.today.month === 12 ? { year: s.today.year + 1, month: 1 } : { year: s.today.year, month: s.today.month + 1 };
  for (const r of recurring(s)) {
    if (r.categoryId === debtCat) continue;
    const m = r.paidThisMonth ? next : { year: s.today.year, month: s.today.month };
    const day: Day = { ...m, day: Math.min(r.day, daysInMonth(m.year, m.month)) };
    const inDays = Math.round((dayToDate(day).getTime() - dayToDate(s.today).getTime()) / 86400000);
    if (inDays < 0 || inDays > withinDays) continue;
    out.push({ kind: 'expected', key: `rec:${r.categoryId}:${r.label}`, name: r.label, categoryId: r.categoryId, amountMinor: r.amountMinor, day, inDays });
  }
  // D-245: the next share of each savings group («جمعية»).
  for (const { jamiya, day, inDays } of jamiyaDue(s.jamiyas, s.today, withinDays)) {
    out.push({ kind: 'jamiya', key: `jam:${jamiya.id}`, name: jamiya.name, categoryId: null, amountMinor: jamiya.shareMinor, day, inDays });
  }
  return out.sort((a, b) => a.inDays - b.inDays || b.amountMinor - a.amountMinor || a.key.localeCompare(b.key));
}

/**
 * D-103: monthly repeats (rent, bills, subscriptions) that are due now — from
 * the day before their usual day to five days after — and not yet recorded
 * this month. Home offers each as a one-tap entry, so a known bill never has
 * to be typed. Debt instalments have their own flow (wealth); current month only.
 */
function dueToRecordRaw(s: AppState): RecurringPayment[] {
  if (!isViewingCurrentMonth(s)) return [];
  const debtCat = s.debts.some((d) => d.dueDay != null && d.remainingMinor > 0) ? [...s.categoriesById.values()].find((c) => c.key === 'debt')?.id : undefined;
  const last = daysInMonth(s.today.year, s.today.month);
  return recurring(s).filter((r) => {
    if (r.paidThisMonth || r.categoryId === debtCat || !s.categoriesById.has(r.categoryId)) return false;
    const due = Math.min(r.day, last);
    return s.today.day >= due - 1 && s.today.day <= due + 5;
  });
}

/**
 * Budget run-out per category with a limit (current month only). Fixed bills
 * (rent, utilities…) are paid once, so a daily pace means nothing for them:
 * they get no outlook.
 */
function budgetOutlooksRaw(s: AppState): Map<number, BudgetOutlook> {
  const out = new Map<number, BudgetOutlook>();
  if (!isViewingCurrentMonth(s)) return out;
  const fixed = fixedCategoryIds(s);
  for (const x of spends(s)) {
    if (x.limitMinor == null || x.limitMinor === 0 || fixed.has(x.category.id)) continue;
    out.set(x.category.id, budgetOutlook({ spentMinor: x.spentMinor, limitMinor: x.limitMinor, today: paceDay(s.today, s.cycleStart) }));
  }
  return out;
}

/** When a goal is reached at the user's actual pace (null when reached or paused). */
export function goalEtaOf(s: AppState, goal: AppState['goals'][number]): GoalEta | null {
  if (goal.paused || goal.savedMinor >= goal.targetMinor || goal.ageDays == null) return null;
  return goalEta({ targetMinor: goal.targetMinor, savedMinor: goal.savedMinor, recent90Minor: goal.recent90Minor ?? 0, ageDays: goal.ageDays, today: s.today, targetDate: goal.targetDate });
}

/** D-174: time to remind the user to save a copy? (rules in domain/backupReminder.ts) */
export function backupIsDue(s: AppState, now: number): boolean {
  const first = s.events.first.app_opened ? Date.parse(s.events.first.app_opened) : NaN;
  return backupDue({ entries: s.history.length, lastBackupAt: s.lastBackupAt, firstUseAt: Number.isFinite(first) ? first : null, now });
}

// -- local reminders (src/domain/notifyPlan.ts, D-081) ----------------------------

/**
 * What the reminder planner needs to know today. Only meaningful while the
 * current month is loaded (`upcoming` and `incomes` describe the viewed month);
 * callers skip the sync otherwise and keep the schedule they had.
 */
export function notifyFacts(s: AppState, now: Date): NotifyFacts {
  const today = s.today;
  const dueDays = upcoming(s, HORIZON_DAYS + DUE_NOTICE_DAYS).map((x) => x.day);
  const payday = s.profile?.payday ?? 1;
  const at = (year: number, month: number): Day => ({ year, month, day: Math.min(payday, daysInMonth(year, month)) });
  const next = today.month === 12 ? { year: today.year + 1, month: 1 } : { year: today.year, month: today.month + 1 };
  const paydays = [...(s.incomes.length === 0 ? [at(today.year, today.month)] : []), at(next.year, next.month)];
  const weekend = weekendDays(s.country, s.currency.code);
  const opens = reviewOpens(today, weekend);
  const reviewDays = [...(dayKey(opens) === dayKey(today) && reviewDue(today, s.reviewLog, weekend) ? [today] : []), addDays(opens, 7)];
  const loggedToday = s.history.some((e) => dayKey(e.date) === dayKey(today)) || s.restDays.includes(dayKey(today));
  return { today, nowMinutes: now.getHours() * 60 + now.getMinutes(), dueDays, paydays, reviewDays, logMinute: usualLogMinute(s.history, today), loggedToday };
}

// -- D-226: today, the week, setup and quick stats ---------------------------------

/** The week's share of the safe daily amount (domain/weekPlan.ts); null when there is no safe amount. */
/**
 * D-228: the day's four figures, each with one meaning.
 * - allowanceMinor: what today may take, worked out as the day began (today's
 *   own spending not yet taken off) — «حد اليوم».
 * - spentTodayMinor: spent today (refunds lower it).
 * - remainingMinor: allowance − spent today; negative = over today's limit.
 * - monthSpentMinor: spent this month (the cycle) so far, today included.
 * `safeToSpend().perDayMinor` already has today's spending taken off and spread
 * over the days left, so it must never be shown next to «صرفت اليوم» as if it
 * were the day's limit.
 */
export interface TodayAllowance {
  readonly allowanceMinor: number;
  readonly spentTodayMinor: number;
  readonly remainingMinor: number;
  readonly monthSpentMinor: number;
}

function todayAllowanceRaw(s: AppState): TodayAllowance | null {
  const safe = safeToSpend(s);
  if (!safe) return null;
  const todayKey = dayKey(s.today);
  const spentTodayMinor = s.expenses.reduce((a, e) => (dayKey(e.date) === todayKey ? a + e.amountMinor : a), 0);
  const allowanceMinor = safeToSpendEngine({
    availableMinor: safe.availableMinor,
    spentMinor: safe.spentMinor,
    plannedSavingMinor: safe.plannedSavingMinor,
    reservedMinor: safe.reservedMinor,
    daysLeft: safe.daysLeft,
    liquidMinor: hasSpendableAccount(s.accounts) ? spendableBalance(s.accounts) : null,
    spentTodayMinor,
  }).perDayMinor;
  return { allowanceMinor, spentTodayMinor, remainingMinor: allowanceMinor - spentTodayMinor, monthSpentMinor: safe.spentMinor };
}

function weekPlanRaw(s: AppState): WeekPlan | null {
  const a = todayAllowance(s);
  const safe = safeToSpend(s);
  if (!a || !safe) return null;
  return planWeek({ today: s.today, perDayMinor: a.allowanceMinor, cycleDaysLeft: safe.daysLeft, weekend: weekendDays(s.country, s.currency.code), expenses: s.history });
}

export type SetupStepKey = 'income' | 'expense' | 'budget' | 'account';
export interface SetupStep {
  readonly key: SetupStepKey;
  readonly done: boolean;
}

/** «أكمل الإعداد»: the four first steps that make every figure real, in the order they help. */
function setupStepsRaw(s: AppState): SetupStep[] {
  return [
    { key: 'income', done: s.incomes.length > 0 || s.carryOverMinor > 0 },
    { key: 'expense', done: s.history.length > 0 },
    { key: 'budget', done: s.budgets.size > 0 },
    { key: 'account', done: s.accounts.length > 0 },
  ];
}

/** Count, daily average and biggest purchase of the viewed month. */
function monthSpendStatsRaw(s: AppState): SpendStats | null {
  const days = isViewingCurrentMonth(s) ? paceDay(s.today, s.cycleStart).day : cycleLength(s.month, s.cycleStart);
  return spendStats(s.expenses, days);
}

// -- D-227: one computation per state -------------------------------------------------
/*
 * The state is immutable: every change makes a new object (appController.set). So a selector's result can be
 * kept per state object, and every card that asks again in the same render gets it for free. A WeakMap lets an
 * old state and its results be collected together; nothing here can go stale.
 */
function memoState<R>(fn: (s: AppState) => R): (s: AppState) => R {
  const cache = new WeakMap<AppState, R>();
  return (s) => {
    if (cache.has(s)) return cache.get(s) as R;
    const r = fn(s);
    // Shared between cards now, so nobody may change it in place: in development a change throws at once.
    if (__DEV__ && r !== null && typeof r === 'object' && !(r instanceof Map) && !(r instanceof Set)) Object.freeze(r);
    cache.set(s, r);
    return r;
  };
}
export const incomeTotal = memoState(incomeTotalRaw);
export const expenseTotal = memoState(expenseTotalRaw);
export const transactions = memoState(transactionsRaw);
export const totalBudget = memoState(totalBudgetRaw);
export const recurring = memoState(recurringRaw);
export const weekdayHabit = memoState(weekdayHabitRaw);
export const wealth = memoState(wealthRaw);
export const spends = memoState(spendsRaw);
export const safeToSpend = memoState(safeToSpendRaw);
export const monthEndForecast = memoState(monthEndForecastRaw);
export const fixedCategoryIds = memoState(fixedCategoryIdsRaw);
export const persona = memoState(personaRaw);
export const recentSpending = memoState(recentSpendingRaw);
export const lastSevenDays = memoState(lastSevenDaysRaw);
export const dueToRecord = memoState(dueToRecordRaw);
export const budgetOutlooks = memoState(budgetOutlooksRaw);
export const todayAllowance = memoState(todayAllowanceRaw);
export const weekPlan = memoState(weekPlanRaw);
export const setupSteps = memoState(setupStepsRaw);
export const monthSpendStats = memoState(monthSpendStatsRaw);
