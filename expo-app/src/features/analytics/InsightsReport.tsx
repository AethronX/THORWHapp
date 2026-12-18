/**
 * D-225 Insights report: income against spending (with the savings rate), each category against
 * last month, and how the budgets did. Every figure comes from recorded rows via domain/monthReport —
 * no estimates and no claim the numbers do not support.
 */
import { StyleSheet, View } from 'react-native';

import { paceDay } from '../../core/cycle';
import { budgetPerformance, categoryComparison, incomeVsSpending, type BudgetState } from '../../domain/monthReport';
import type { AppState } from '../../state/appState';
import { expenseTotal, incomeTotal, isViewingCurrentMonth, monthSpendStats, spends } from '../../state/selectors';
import { useUi } from '../../ui/AppContext';
import { ProgressBar, Row, T } from '../../ui/components';
import { categoryIcon, categoryLabel, formatPercent } from '../../ui/format';
import { Panel, RowBadge, SectionLabel, type Tone, toneColors } from '../../ui/premium';
import { Space } from '../../ui/theme';

const TONE: Record<BudgetState, Tone> = { over: 'bad', near: 'gold', within: 'good' };
const BAR = { over: 'danger', near: 'caution', within: 'progress' } as const;
/** Show the biggest movers only; the full list lives in the category screens. */
const TOP = 4;

export function InsightsReport({ st }: { st: AppState }) {
  const { s, p, money } = useUi();
  const flow = incomeVsSpending(incomeTotal(st), expenseTotal(st));
  const throughDay = isViewingCurrentMonth(st) ? paceDay(st.today, st.cycleStart).day : null;
  const cats = categoryComparison(st.history, st.month, st.cycleStart, throughDay).filter((c) => c.deltaMinor !== 0).slice(0, TOP);
  const perf = budgetPerformance(spends(st));
  const stats = monthSpendStats(st);
  const name = (id: number) => {
    const c = st.categoriesById.get(id);
    return c ? categoryLabel(c, s) : s.otherSlice;
  };
  const sep = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.outline, paddingTop: Space.md };

  return (
    <>
      <SectionLabel title={s.anReport} testID="analytics.sec.report" />
      <Panel testID="analytics.flow">
        <T variant="label">{s.anIncomeVsSpent}</T>
        {(
          [
            ['income', s.income, flow.incomeMinor, 'good'],
            ['spent', s.expenses, flow.spentMinor, 'bad'],
            ['diff', s.anDiff, flow.savedMinor, flow.savedMinor < 0 ? 'bad' : 'neutral'],
          ] as const
        ).map(([k, label, minor, tone], i) => (
          <Row key={k} testID={`analytics.flow.${k}`} style={[{ justifyContent: 'space-between' }, i === 2 ? sep : null]}>
            <T muted={i < 2}>{label}</T>
            <T variant="label" color={toneColors(p.dark, tone, p.onSurface).ink}>
              {money(minor)}
            </T>
          </Row>
        ))}
        <T variant="small" muted testID="analytics.flow.explain">
          {flow.rate == null ? s.anNoIncomeRate : flow.savedMinor < 0 ? s.anOverspent(money(-flow.savedMinor)) : s.anKeptRate(formatPercent(flow.rate))}
        </T>
      </Panel>

      {/* D-242: the three quick figures as a Bento group — two equal tiles, then the biggest expense
          full width with its category. One glance, same tile treatment; long amounts shrink, never cut. */}
      {stats && (
        <View testID="analytics.stats" style={{ gap: Space.sm }}>
          <Row gap={Space.sm}>
            {(
              [
                ['count', s.statsCount, String(stats.count)],
                ['perDay', s.statsPerDay, money(stats.perDayMinor)],
              ] as const
            ).map(([k, label, value]) => (
              <Panel key={k} testID={`analytics.stats.${k}`} style={{ flex: 1 }}>
                <T variant="small" muted numberOfLines={1}>
                  {label}
                </T>
                <T variant="title" numberOfLines={1} fit>
                  {value}
                </T>
              </Panel>
            ))}
          </Row>
          <Panel testID="analytics.stats.biggest">
            <Row style={{ justifyContent: 'space-between', gap: Space.md }}>
              <View style={{ flex: 1, gap: Space.xxs }}>
                <T variant="small" muted>
                  {s.statsBiggest}
                </T>
                {stats.biggest ? (
                  <T variant="small" muted numberOfLines={1}>
                    {name(stats.biggest.categoryId)}
                  </T>
                ) : null}
              </View>
              <T variant="title" numberOfLines={1} fit>
                {stats.biggest ? money(stats.biggest.amountMinor) : '—'}
              </T>
            </Row>
          </Panel>
        </View>
      )}

      {cats.length > 0 && (
        <Panel testID="analytics.catCompare">
          <T variant="label">{s.anCatCompare}</T>
          {cats.map((c, i) => {
            const cat = st.categoriesById.get(c.categoryId);
            const up = c.deltaMinor > 0;
            const ink = toneColors(p.dark, up ? 'bad' : 'good', p.onSurfaceMuted).ink;
            return (
              <Row key={c.categoryId} testID={`analytics.catCompare.${c.categoryId}`} style={[{ alignItems: 'center' }, i > 0 ? sep : null]}>
                <RowBadge icon={cat ? categoryIcon(cat) : 'expense'} />
                <View style={{ flex: 1, gap: Space.xxs }}>
                  <T numberOfLines={1}>{name(c.categoryId)}</T>
                  <T variant="small" muted>
                    {s.anCatBefore(money(c.beforeMinor))}
                  </T>
                </View>
                <View style={{ alignItems: 'flex-end', gap: Space.xxs }}>
                  <T variant="label">{money(c.nowMinor)}</T>
                  <T variant="small" color={ink}>{money(c.deltaMinor, true)}</T>
                </View>
              </Row>
            );
          })}
          <T variant="small" muted testID="analytics.catCompare.note">
            {throughDay != null ? s.anCatSameDays(throughDay) : s.anCatWholeMonth}
          </T>
        </Panel>
      )}

      {perf && (
        <Panel testID="analytics.budgetPerf">
          <T variant="label">{s.anBudgetPerf}</T>
          <T variant="small" muted testID="analytics.budgetPerf.counts">
            {s.anBudgetCounts(perf.within, perf.near, perf.over)}
          </T>
          {perf.items.slice(0, TOP).map((it) => (
            <View key={it.categoryId} testID={`analytics.budgetPerf.${it.categoryId}`} style={{ gap: Space.xs }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T numberOfLines={1} style={{ flex: 1 }}>
                  {name(it.categoryId)}
                </T>
                <T variant="small" color={toneColors(p.dark, TONE[it.state], p.onSurfaceMuted).ink}>
                  {s.anBudgetUsed(money(it.spentMinor), money(it.limitMinor))}
                </T>
              </Row>
              <ProgressBar value={it.used} tone={BAR[it.state]} height={6} label={`${name(it.categoryId)}: ${s.anBudgetUsed(money(it.spentMinor), money(it.limitMinor))}`} />
            </View>
          ))}
        </Panel>
      )}
    </>
  );
}
