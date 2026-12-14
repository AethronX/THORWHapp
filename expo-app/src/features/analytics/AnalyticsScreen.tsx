import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { cycleOf, cycleStartDay, paceDay } from '../../core/cycle';
import { dayToDate, monthKey, parseMonthKey } from '../../core/dates';
import { healthChange, snapshot } from '../../domain/healthHistory';

import { categoryBreakdown, change, Change, HealthComponentKey } from '../../domain/analytics';
import {
  calendar,
  expenseTotal,
  health,
  incomeTotal,
  cycleDate,
  isViewingCurrentMonth,
  monthEndForecast,
  previousMonthTotals,
  recurring,
  safeToSpend,
  spends,
  unusual,
  weekdayHabit,
} from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { AnimatedAmount, Button, Card, CategoryBadge, EmptyState, Icon, LabeledProgress, Row, Screen, T } from '../../ui/components';
import { Donut, HeatLegend, LegendRow, PairedBars, ScoreRing, SpendCalendar } from '../../ui/charts';
import { HeroHeader } from '../../ui/heroBand';
import { Panel, RangeTabs, SectionLabel, Ticker, toneColors } from '../../ui/premium';
import { TrendChart } from '../../ui/lineChart';
import { labelsFor, referenceFor, trendData, type TrendView, valuesFor, viewsFor } from '../../ui/trendData';
import { Reveal } from '../../ui/motion';
import { InsightsReport } from './InsightsReport';
import { categoryLabel, formatAxis, formatMonth, formatPercent } from '../../ui/format';
import type { Strings } from '../../ui/i18n';
import { Fin, IconSize, Palette, Radii, richColors, Space } from '../../ui/theme';

const SHORT_MONTHS: Record<'ar' | 'en', string[]> = {
  ar: ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

function gradeText(g: string, s: Strings) {
  return g === 'excellent' ? s.gradeExcellent : g === 'good' ? s.gradeGood : g === 'fair' ? s.gradeFair : s.gradeNeedsWork;
}

function gradeColor(g: string, p: Palette) {
  return g === 'excellent' || g === 'good' ? p.positive : g === 'fair' ? p.warning : p.negative;
}

const COMPONENT_LABEL: Record<HealthComponentKey, keyof Strings> = {
  savings: 'compSavings',
  budgets: 'compBudgets',
  cushion: 'compCushion',
  tracking: 'compTracking',
};
const COMPONENT_TIP: Record<HealthComponentKey, keyof Strings> = {
  savings: 'tipSavings',
  budgets: 'tipBudgets',
  cushion: 'tipCushion',
  tracking: 'tipTracking',
};

export default function Analytics() {
  const st = useAppState();
  const c = useController();
  const { s, p, money, say } = useUi();
  const [showHow, setShowHow] = useState(false);
  // D-217: the spending trend, with the same time ranges as the trend page.
  const td = trendData(st, 'spent');
  const [view, setView] = useState<TrendView>(td.preferred);
  const [active, setActive] = useState<number | null>(null);
  // D-201: remember this month's score (current month only) so next month can say why it moved.
  const h = health(st);
  const nowKey = monthKey(cycleOf(st.today, st.cycleStart));
  const snap = isViewingCurrentMonth(st) ? snapshot(nowKey, h) : null;
  const snapKey = snap ? JSON.stringify(snap) : '';
  useEffect(() => {
    if (snapKey) c.noteHealth(JSON.parse(snapKey)).catch(() => undefined);
  }, [c, snapKey]);
  const hChange = snap ? healthChange(st.healthHistory, snap) : null;
  const [all, setAll] = useState(false);
  const income = incomeTotal(st);
  const spent = expenseTotal(st);
  const activeMonths = st.trend.filter((m) => m.incomeMinor > 0 || m.expensesMinor > 0);
  const hasAny = income > 0 || spent > 0 || activeMonths.length > 0;

  if (!hasAny) {
    return (
      <Screen testID="analytics">
        <HeroHeader title={s.navAnalytics} overlap={false} />
        <EmptyState icon="analytics" title={s.analyticsEmpty} />
      </Screen>
    );
  }

  const safe = safeToSpend(st);
  const forecast = monthEndForecast(st);
  const prev = previousMonthTotals(st);
  // Current month: compare spending with the same days of last month.
  const prevSpent = st.previousSamePeriodExpensesMinor ?? prev?.expensesMinor ?? 0;
  const slices = categoryBreakdown(spends(st));
  // D-093: colour by rank; the "rest" slice is a quiet neutral. D-218: the same five ring colours as the home donut.
  const ringColors = richColors(p.dark).donut;
  const sliceColor = (id: number | null) => {
    if (id == null) return p.dataOther;
    const i = slices.findIndex((x) => x.categoryId === id);
    return ringColors[Math.min(Math.max(i, 0), ringColors.length - 1)];
  };
  const sliceLabel = (id: number | null) => {
    if (id == null) return s.otherSlice;
    const c = st.categoriesById.get(id);
    return c ? categoryLabel(c, s) : s.otherSlice;
  };
  const strings = s as unknown as Record<string, string>;
  const rec = recurring(st);
  const big = unusual(st);
  const habit = weekdayHabit(st);
  const days = calendar(st);
  const current = isViewingCurrentMonth(st);
  const dayIn = paceDay(st.today, st.cycleStart).day;
  const lastDay = current ? dayIn : days.length;
  const noSpendDays = days.slice(0, lastDay).filter((v) => v === 0).length;
  const catName = (id: number) => {
    const c = st.categoriesById.get(id);
    return c ? categoryLabel(c, s) : s.otherSlice;
  };

  const changeText = (c: Change) =>
    c.pct == null ? (c.deltaMinor === 0 ? s.changeSame : s.changeNew) : Math.abs(c.pct) < 0.02 ? s.changeSame : c.pct > 1 ? s.changeOverDouble : c.pct > 0 ? s.changeUp(formatPercent(c.pct)) : s.changeDown(formatPercent(-c.pct));
  const month = formatMonth(st.month, st.locale);
  const over = income > 0 && forecast != null && forecast > income;
  const trendValues = valuesFor(td, view);
  const { names: trendNames, edges: trendEdges } = labelsFor(td, view, st.locale, s.trendSoFar);
  const trendRef = referenceFor(td, view, trendValues, { pace: s.trendLastPace, avg: s.trendAvgLine });
  const trendAt = active ?? trendValues.length - 1;
  const periodLabel = (v: TrendView) => (v === 'month' ? s.trendPeriodMonth : v === 'weeks' ? s.trendPeriodWeeks : s.trendPeriodMonths);
  const chooseView = (v: TrendView) => {
    setView(v);
    setActive(null);
  };

  return (
    <Screen testID="analytics">
      <HeroHeader title={s.navAnalytics} />

      {/*
        One question per band (D-053, D-064): how the month stands (one large
        number), where the money went, how healthy the picture is, the patterns
        behind it, and the last six months.
      */}
      <Panel testID="analytics.month">
        {/* D-216: the figure as a trading app shows it; the pills under it carry the change. */}
        <View accessible accessibilityLabel={say(`${s.spentIn(month)}: ${money(spent)}`)}>
          <Ticker caption={s.spentIn(month)} minor={spent} icon="expense" tone="bad" />
        </View>
        {/* Against last month (the same days of it, while the month is open). */}
        {prev && (prev.incomeMinor > 0 || prev.expensesMinor > 0) && (
          // D-235: the «same days of last month» note is read out, not printed under the figures.
          <View testID="analytics.compare" accessible accessibilityLabel={st.previousSamePeriodExpensesMinor != null ? s.samePeriodNote(dayIn) : s.vsLastShort} style={{ gap: Space.xs }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: Space.lg, rowGap: Space.xs }}>
              {(
                [
                  ['expense', s.expenses, change(spent, prevSpent), false],
                  ['income', s.income, change(income, prev.incomeMinor), true],
                ] as const
              ).map(([key, label, c, upIsGood]) => {
                const same = c.pct == null ? c.deltaMinor === 0 : Math.abs(c.pct) < 0.02;
                const good = same || c.deltaMinor > 0 === upIsGood;
                // Green when it is good news, red when not, grey when the same. D-217: the colour is on the words only — no pill.
                const fg = toneColors(p.dark, same ? 'neutral' : good ? 'good' : 'bad', p.onSurfaceMuted).ink;
                return (
                  <Row key={key} gap={Space.xs}>
                    <Icon name={same ? 'remove' : c.deltaMinor > 0 ? 'trendUp' : 'trendDown'} size={IconSize.sm} weight="regular" color={fg} />
                    <T variant="label" color={fg}>{`${label}: ${changeText(c)}`}</T>
                  </Row>
                );
              })}
            </View>
          </View>
        )}
        {/*
          D-100: the daily allowance lives inside the month card (one card fewer);
          the home hero shows the same number large, so here it is a quiet row
          that carries the formula one tap away (transparency builds trust).
        */}
        {safe && (
          <View testID="analytics.safe" style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.outline, paddingTop: Space.md }}>
            <Row style={{ alignItems: 'flex-start' }}>
              <Icon name="wallet" size={IconSize.lg} color={p.onSurfaceMuted} />
              <View style={{ flex: 1, gap: Space.xxs }}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <T variant="small" muted>
                    {s.safeTitle}
                  </T>
                  <AnimatedAmount minor={safe.perDayMinor} variant="amount" color={safe.perDayMinor > 0 ? p.onSurface : p.negative} testID="analytics.safe.amount" />
                </Row>
                {/* D-235: the days-left line only speaks when something is wrong; «how» is an icon, its text opens on a tap. */}
                {safe.perDayMinor <= 0 && (
                  <T variant="small" color={p.negative}>
                    {s.safeZero}
                  </T>
                )}
                <Pressable
                  testID="analytics.safe.how"
                  accessibilityRole="button"
                  accessibilityLabel={s.safeHow}
                  accessibilityState={{ expanded: showHow }}
                  onPress={() => setShowHow(!showHow)}
                  hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
                  style={{ alignSelf: 'flex-start' }}
                >
                  <Icon name="info" size={IconSize.md} color={p.onSurfaceMuted} />
                </Pressable>
                {showHow && (
                  <T variant="small" muted testID="analytics.safe.until">
                    {safe.untilPayday ? s.safeUntilPayday(safe.daysLeft) : s.safeUntilMonthEnd(safe.daysLeft)}
                  </T>
                )}
                {showHow && (
                  <T variant="small" muted testID="analytics.safe.explain">
                    {s.safeExplain(money(safe.availableMinor), money(safe.spentMinor), money(safe.plannedSavingMinor), String(Math.max(1, safe.daysLeft)))}
                  </T>
                )}
              </View>
            </Row>
          </View>
        )}
        {/* D-235: the month-end forecast speaks only when the pace overshoots income; Budgets carries the plain figure. */}
        {forecast != null && over && (
          <Row testID="analytics.forecast" style={{ alignItems: 'flex-start', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.outline, paddingTop: Space.md }}>
            <Icon name="warning" size={IconSize.lg} color={p.warning} />
            <View style={{ flex: 1, gap: Space.xxs }}>
              <T>{s.projectionBody(money(forecast))}</T>
              <T variant="small" color={p.warning} testID="analytics.paceWarning">
                {s.insightPaceOverIncome(money(forecast - income))}
              </T>
            </View>
          </Row>
        )}
      </Panel>

      <InsightsReport st={st} />

      {/* D-217: the spending trend as an investment app draws it — a time range, a value axis, a legend. */}
      {trendValues.length > 0 && (
        <>
          <SectionLabel title={s.anTrend} action={s.trendPage} onAction={() => router.push({ pathname: '/trend', params: { kind: 'spent' } })} actionID="analytics.trend.open" />
          <Panel testID="analytics.spendTrend" pad={0} style={{ paddingVertical: Fin.pad }}>
            <View style={{ paddingHorizontal: Fin.pad }} accessible accessibilityLabel={say(`${trendNames[trendAt]}: ${money(trendValues[trendAt])}`)} accessibilityLiveRegion="polite" testID="analytics.trend.value">
              <T variant="small" muted numberOfLines={1}>
                {trendNames[trendAt]}
              </T>
              <T variant="title" style={{ fontVariant: ['tabular-nums'] }}>
                {money(trendValues[trendAt])}
              </T>
            </View>
            <TrendChart
              testID="analytics.trend.chart"
              values={trendValues}
              names={trendNames}
              edges={trendEdges}
              color={p.primary}
              active={active}
              onActive={setActive}
              format={money}
              reference={trendRef}
              marks={view !== 'month'}
              height={190}
              axis={(v) => formatAxis(v, st.currency)}
              label={say(`${s.anTrend}, ${periodLabel(view)}: ${trendValues.map((v, j) => `${trendNames[j]} ${money(v)}`).join(s.listSep)}`)}
            />
            {/* The legend: what the solid line and the dashed one are. */}
            <Row gap={Space.lg} style={{ paddingHorizontal: Fin.pad, flexWrap: 'wrap' }} testID="analytics.trend.legend">
              <Row gap={Space.xs}>
                <View style={{ width: 14, height: 3, borderRadius: 2, backgroundColor: p.primary }} />
                <T variant="small">{s.expenses}</T>
              </Row>
              {trendRef && (
                <Row gap={Space.xs}>
                  <Row gap={2}>
                    {[0, 1, 2].map((j) => (
                      <View key={j} style={{ width: 4, height: 2, backgroundColor: p.onSurfaceMuted }} />
                    ))}
                  </Row>
                  <T variant="small" muted>
                    {trendRef.label}
                  </T>
                </Row>
              )}
            </Row>
            {view !== 'month' && trendValues.length < 2 ? (
              <T variant="small" muted center style={{ paddingHorizontal: Fin.pad }}>
                {s.trendNeedsHistory}
              </T>
            ) : null}
            <View style={{ paddingHorizontal: Fin.pad }}>
              <RangeTabs value={view} options={viewsFor('spent').map((v) => [v, periodLabel(v)] as const)} onChange={chooseView} testID="analytics.range" />
            </View>
          </Panel>
        </>
      )}

      {/* Where the money went: the first thing people look for here, so it comes first. */}
      {slices.length > 0 && (
        <>
          <SectionLabel title={s.byCategory} />
          <Card testID="analytics.categories">
            <View style={{ alignItems: 'center' }}>
              <Donut
                testID="analytics.donut"
                size={216}
                slices={slices.map((x) => ({ value: x.amountMinor, color: sliceColor(x.categoryId) }))}
                caption={s.expenses}
                amount={money(spent)}
                label={slices.map((x) => `${sliceLabel(x.categoryId)} ${formatPercent(x.share)}`).join(s.listSep)}
              />
            </View>
            {slices.map((x) => (
              <LegendRow key={String(x.categoryId)} color={sliceColor(x.categoryId)} label={`${sliceLabel(x.categoryId)} · ${formatPercent(x.share)}`} value={money(x.amountMinor)} share={x.share} />
            ))}
            {current && (
              <T variant="small" muted>
                {s.dailyAverage(money(Math.round(spent / Math.max(1, dayIn))))}
              </T>
            )}
          </Card>
        </>
      )}

      {/* Summary first; the score, patterns and trend wait one tap away (D-133). */}
      <Button kind="text" label={all ? s.analyticsLess : s.analyticsMore} onPress={() => setAll((v) => !v)} testID="analytics.more" style={{ alignSelf: 'center' }} />
      {all && (
        <>
      <SectionLabel title={s.secHealth} testID="analytics.sec.health" />

      {/* The score explains itself and ends in one step. */}
      <Card testID="analytics.health">
        {h.score == null || h.grade == null ? (
          <T testID="analytics.health.noData">{s.healthNoData}</T>
        ) : (
          <Row gap={Space.lg} style={{ alignItems: 'center' }}>
            <ScoreRing score={h.score} color={gradeColor(h.grade, p)} size={96} label={`${s.healthTitle}: ${s.healthOutOf(h.score)}${s.listSep}${gradeText(h.grade, s)}`} />
            <View style={{ flex: 1, gap: Space.xs }}>
              <T variant="title" color={gradeColor(h.grade, p)} testID="analytics.grade">
                {gradeText(h.grade, s)}
              </T>
              <T variant="small" muted>
                {s.healthOutOf(h.score)}
              </T>
              {hChange && (
                <T variant="small" muted testID="analytics.health.change">
                  {s.healthSince(hChange.delta, formatMonth(parseMonthKey(hChange.fromMonth), st.locale))}
                  {hChange.driver && hChange.delta !== 0 ? `${s.listSep}${s.healthWhy(strings[COMPONENT_LABEL[hChange.driver.key]] as string, hChange.driver.delta)}` : ''}
                </T>
              )}
            </View>
          </Row>
        )}
        {h.components.map((c) =>
          c.measured ? (
            <LabeledProgress key={c.key} value={c.points / c.max} label={strings[COMPONENT_LABEL[c.key]] as string} trailing={`${c.points}/${c.max}`} />
          ) : (
            <View key={c.key} testID={`analytics.health.missing.${c.key}`}>
              <T variant="label">{strings[COMPONENT_LABEL[c.key]] as string}</T>
              <T variant="small" muted>{s.healthPartMissing}</T>
            </View>
          ),
        )}
        <Row style={{ alignItems: 'flex-start', backgroundColor: p.accentContainer, borderRadius: Radii.md, padding: Space.md }}>
          <Icon name="tip" color={p.accentText} />
          <View style={{ flex: 1 }}>
            <T color={p.accentText} testID="analytics.tip">
              {strings[COMPONENT_TIP[h.focus]] as string}
            </T>
          </View>
        </Row>
        <T variant="small" muted>
          {h.components.some((c) => !c.measured) ? `${s.healthNote} ${s.healthMissingNote}` : s.healthNote}
        </T>
      </Card>

      {(big || rec.length > 0 || days.some((v) => v > 0)) && <SectionLabel title={s.secPatterns} testID="analytics.sec.patterns" />}

      {/* Unusual expense — a nudge, not a judgement. */}
      {big && (
        <Card testID="analytics.unusual" style={{ backgroundColor: p.accentContainer, borderColor: p.accentContainer }}>
          <Row style={{ alignItems: 'flex-start' }}>
            <Icon name="sparkle" color={p.accentText} />
            <View style={{ flex: 1, gap: Space.xs }}>
              <T variant="label" color={p.accentText}>
                {s.unusualTitle}
              </T>
              <T>{s.unusualBody(money(big.expense.amountMinor), catName(big.expense.categoryId), money(big.typicalMinor))}</T>
            </View>
          </Row>
        </Card>
      )}

      {/* Recurring payments (subscriptions, bills) found on the device. */}
      {rec.length > 0 && (
        <Reveal index={3}>
          <Card title={s.recurringTitle} testID="analytics.recurring">
            <T variant="label" color={p.primary} testID="analytics.recurring.total">
              {s.recurringTotal(money(rec.reduce((a, r) => a + r.amountMinor, 0)))}
            </T>
            {rec.slice(0, 6).map((r, i) => (
              <Row key={i} style={{ justifyContent: 'space-between' }}>
                <Row style={{ flex: 1 }}>
                  <CategoryBadge category={st.categoriesById.get(r.categoryId)} />
                  <View style={{ flex: 1 }}>
                    <T numberOfLines={1}>{r.label || catName(r.categoryId)}</T>
                    <T variant="small" color={r.paidThisMonth ? p.positive : p.onSurfaceMuted}>
                      {r.paidThisMonth ? s.recurringPaid : s.recurringDue(r.day)}
                    </T>
                  </View>
                </Row>
                <T variant="label">{money(r.amountMinor)}</T>
              </Row>
            ))}
            <T variant="small" muted>
              {s.recurringNote}
            </T>
          </Card>
        </Reveal>
      )}

      {/* Spending calendar + weekday habit. */}
      {days.some((v) => v > 0) && (
        <Reveal index={4}>
          <Card title={s.calendarTitle} testID="analytics.calendar">
            <SpendCalendar
              testID="analytics.heatmap"
              totals={days}
              firstWeekday={dayToDate(cycleStartDay(st.month, st.cycleStart)).getDay()}
              todayDay={current ? dayIn : null}
              weekdayLabels={s.weekdaysShort}
              label={days
                .slice(0, lastDay)
                .map((v, i) => (v > 0 ? s.calendarDay(cycleDate(st, i + 1).day, money(v)) : null))
                .filter(Boolean)
                .join(s.listSep)}
            />
            <HeatLegend less={s.calendarLess} more={s.calendarMore} />
            <T variant="small" muted testID="analytics.noSpend">
              {s.calendarNoSpend(noSpendDays)}
            </T>
            {habit && (
              <Row style={{ alignItems: 'flex-start' }}>
                <Icon name="calendar" size={IconSize.md} color={p.onSurfaceMuted} />
                <View style={{ flex: 1 }}>
                  <T variant="small" testID="analytics.weekday">
                    {s.weekdayInsight(s.weekdays[habit.weekday], formatPercent(habit.share))}
                  </T>
                </View>
              </Row>
            )}
          </Card>
        </Reveal>
      )}

      {/* Six-month trend: shown once two months have numbers, so a new user sees no row of empty bars (D-122). */}
      {activeMonths.length >= 2 && (
        <>
        <SectionLabel title={s.trendTitle} />
        <Card testID="analytics.trend">
          <PairedBars
            testID="analytics.bars"
            data={st.trend.map((m, i) => ({
              label: SHORT_MONTHS[st.locale][m.month.month - 1],
              a: m.incomeMinor,
              b: m.expensesMinor,
              highlight: i === st.trend.length - 1,
            }))}
            colorA={p.primary}
            colorB={p.onSurfaceMuted}
            label={st.trend.map((m) => `${SHORT_MONTHS[st.locale][m.month.month - 1]}: ${s.income} ${money(m.incomeMinor)}${s.listSep}${s.expenses} ${money(m.expensesMinor)}`).join('؛ ')}
          />
          <Row style={{ justifyContent: 'center' }} gap={Space.lg}>
            <Row gap={Space.xs}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: p.primary }} />
              <T variant="small">{s.income}</T>
            </Row>
            <Row gap={Space.xs}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: p.onSurfaceMuted }} />
              <T variant="small">{s.expenses}</T>
            </Row>
          </Row>
          <T variant="small" muted>
            {s.avgSpending(money(Math.round(activeMonths.reduce((a, m) => a + m.expensesMinor, 0) / activeMonths.length)))}
          </T>
        </Card>
        </>
      )}
        </>
      )}
    </Screen>
  );
}
