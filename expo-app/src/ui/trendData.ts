import { cycleEndDay, cycleLength, cycleStartDay, paceDay } from '../core/cycle';
import { activeMonths, dailySeries, daysSoFar, monthSeries, type TrendKind, weeklySeries } from '../domain/series';
import type { AppState, Locale } from '../state/appController';
import { expenseTotal, incomeTotal, isViewingCurrentMonth, netCashFlow, previousMonthTotals } from '../state/selectors';
import { formatDayShort, formatMonth, formatMonthShort } from './format';
import { richColors } from './theme';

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

/**
 * D-217: each point's spoken name and the two edge labels under a chart, shared by the trend page and
 * Analytics so one range reads the same wherever it is drawn. `soFar` marks the running month.
 */
export function labelsFor(d: TrendData, view: TrendView, loc: Locale, soFar: string): { names: string[]; edges: [string, string] } {
  const names =
    view === 'months'
      ? d.months.map((m, i) => `${formatMonth(m.month, loc)}${d.current && i === d.months.length - 1 ? ` (${soFar})` : ''}`)
      : view === 'weeks'
        ? d.weeks.map((w) => `${formatDayShort(w.start, loc)} – ${formatDayShort(w.end, loc)}`)
        : d.daily.map((x) => formatDayShort(x.day, loc));
  const n = names.length;
  const edges: [string, string] =
    n === 0
      ? ['', '']
      : view === 'months'
        ? [formatMonthShort(d.months[0].month, loc), formatMonthShort(d.months[n - 1].month, loc)]
        : view === 'weeks'
          ? [formatDayShort(d.weeks[0].start, loc), formatDayShort(d.weeks[n - 1].end, loc)]
          : [formatDayShort(d.daily[0].day, loc), formatDayShort(d.daily[n - 1].day, loc)];
  return { names, edges };
}

/** The dashed line under a range: last month's pace for the month, the average for weeks and months. */
export function referenceFor(d: TrendData, view: TrendView, values: readonly number[], labels: { pace: string; avg: string }): { values: number[]; label: string } | null {
  if (view === 'month') return d.lastPace ? { values: d.lastPace, label: labels.pace } : null;
  if (values.length < 2) return null;
  const avg = Math.round(values.reduce((a, v) => a + v, 0) / values.length);
  return { values: values.map(() => avg), label: labels.avg };
}
