import { cycleEndDay, cycleLength, cycleStartDay, paceDay } from '../../../core/cycle';
import { activeMonths, dailySeries, daysSoFar, monthSeries, type TrendKind, weeklySeries } from '../../../domain/series';
import type { AppState } from '../../../state/appController';
import { expenseTotal, incomeTotal, isViewingCurrentMonth, netCashFlow, previousMonthTotals } from '../../../state/selectors';
import { richColors } from '../../../ui/theme';

/** The period buttons under the chart, as in a trading app (D-215). */
export type TrendView = 'month' | 'weeks' | 'months';

/** Which periods each figure has: income is recorded per month, so it has months only; weeks are spending only. */
export const viewsFor = (kind: TrendKind): TrendView[] => (kind === 'income' ? ['months'] : kind === 'saved' ? ['month', 'months'] : ['month', 'weeks', 'months']);

/**
 * D-214/D-215: everything a «ملخص الشهر» tile and its trend page show, from one
 * place, so the small curve on the tile and the big chart on the page never disagree.
 */
export function trendData(st: AppState, kind: TrendKind) {
  const income = incomeTotal(st);
  const spent = expenseTotal(st);
  const months = monthSeries(st.trend, kind);
  const start = cycleStartDay(st.month, st.cycleStart);
  const length = cycleLength(st.month, st.cycleStart);
  const current = isViewingCurrentMonth(st);
  const days = current ? daysSoFar(start, st.today, length) : length;
  const daily = kind === 'income' ? [] : dailySeries(st.expenses, start, days, kind, income);
  // Thirteen weeks ending today (or on the viewed month's last day), from the loaded history.
  const weeks = kind === 'spent' ? weeklySeries(st.history, current ? st.today : cycleEndDay(st.month, st.cycleStart), 13) : [];
  // Months tell the story once there are two of them; before that, the month day by day.
  const preferred: TrendView = months.length >= 2 || kind === 'income' ? 'months' : 'month';
  const value = kind === 'spent' ? spent : kind === 'income' ? income : netCashFlow(st);
  const prev = previousMonthTotals(st);
  // A month still running is compared with the same share of last month, not all of it.
  const share = current ? Math.min(1, paceDay(st.today, st.cycleStart).day / length) : 1;
  const before = !prev ? undefined : kind === 'spent' ? Math.round(prev.expensesMinor * share) : kind === 'income' ? prev.incomeMinor : undefined;
  const delta: { up: boolean; fraction: number; ofIncome: boolean } | undefined =
    kind === 'saved'
      ? income > 0 && value > 0
        ? { up: true, fraction: value / income, ofIncome: true }
        : undefined
      : before && before > 0 && value > 0 && Math.abs(value - before) / before >= 0.0005
        ? { up: value >= before, fraction: Math.abs(value - before) / before, ofIncome: false }
        : undefined;
  // Last month's spending, spread evenly over this cycle's days: the pace line under the month's curve.
  const lastPace = kind === 'spent' && prev && prev.expensesMinor > 0 ? daily.map((_d, i) => Math.round((prev.expensesMinor * (i + 1)) / length)) : null;
  return { kind, value, delta, months, weeks, history: activeMonths(st.trend), daily, preferred, current, lastPace };
}

export type TrendData = ReturnType<typeof trendData>;

export const valuesFor = (d: TrendData, view: TrendView) => (view === 'months' ? d.months.map((m) => m.value) : view === 'weeks' ? d.weeks.map((w) => w.value) : d.daily.map((x) => x.value));

/** The tile, ink and circle colours of one kind (the owner's mock-up, D-213). */
export function kindColors(isDark: boolean, kind: TrendKind) {
  const k = richColors(isDark);
  return kind === 'spent'
    ? { tile: k.tileExpense, ink: k.inkExpense, circle: k.circleExpense }
    : kind === 'income'
      ? { tile: k.tileIncome, ink: k.inkIncome, circle: k.circleIncome }
      : { tile: k.tileSaved, ink: k.inkSaved, circle: k.circleSaved };
}
