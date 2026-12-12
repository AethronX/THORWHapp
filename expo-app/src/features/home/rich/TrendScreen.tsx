import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { TrendKind } from '../../../domain/series';
import { spends } from '../../../state/selectors';
import { useAppState, useUi } from '../../../ui/AppContext';
import { Icon, Row, Screen, T } from '../../../ui/components';
import { bidiIsolate, categoryIcon, categoryLabel, formatDayShort, formatMonth, formatMonthShort } from '../../../ui/format';
import type { IconName } from '../../../ui/icons';
import { TrendChart } from '../../../ui/lineChart';
import { Fixed, Fonts, IconSize, Radii, richColors, Space } from '../../../ui/theme';
import { pct1 } from './RichHero';
import { RichCard } from './RichSections';
import { kindColors, type TrendData, trendData, type TrendView, valuesFor, viewsFor } from '../../../ui/trendData';

const ICONS: Record<TrendKind, IconName> = { spent: 'expense', income: 'download', saved: 'handCoins' };

/**
 * D-214/D-215: a «ملخص الشهر» tile, opened, laid out like a trading app — the figure
 * big at the top and its change; the chart under it, full width, with no grid (press
 * and drag: the headline follows the finger); the period buttons; a stats table; then
 * the records behind the figure.
 */
export default function TrendScreen() {
  const { kind: raw } = useLocalSearchParams<{ kind?: string }>();
  const kind: TrendKind = raw === 'income' || raw === 'saved' ? raw : 'spent';
  const st = useAppState();
  const { s, p, money, say } = useUi();
  const k = richColors(p.dark);
  const c = kindColors(p.dark, kind);
  const d = trendData(st, kind);
  const views = viewsFor(kind);
  const [view, setView] = useState<TrendView>(d.preferred);
  const [active, setActive] = useState<number | null>(null);
  const title = kind === 'spent' ? s.richSpent : kind === 'income' ? s.richIncome : s.richSaved;
  const values = valuesFor(d, view);
  const n = values.length;
  const loc = st.locale;
  // The running month is not finished: its name says so wherever it is compared with whole months.
  const names =
    view === 'months'
      ? d.months.map((m, i) => `${formatMonth(m.month, loc)}${d.current && i === d.months.length - 1 ? ` (${s.trendSoFar})` : ''}`)
      : view === 'weeks'
        ? d.weeks.map((w) => `${formatDayShort(w.start, loc)} – ${formatDayShort(w.end, loc)}`)
        : d.daily.map((x) => formatDayShort(x.day, loc));
  const edges: [string, string] =
    n === 0
      ? ['', '']
      : view === 'months'
        ? [formatMonthShort(d.months[0].month, loc), formatMonthShort(d.months[n - 1].month, loc)]
        : view === 'weeks'
          ? [formatDayShort(d.weeks[0].start, loc), formatDayShort(d.weeks[n - 1].end, loc)]
          : [formatDayShort(d.daily[0].day, loc), formatDayShort(d.daily[n - 1].day, loc)];
  const choose = (v: TrendView) => {
    setView(v);
    setActive(null);
  };
  const avg = n > 0 ? Math.round(values.reduce((a, v) => a + v, 0) / n) : 0;
  const reference = view === 'month' ? (d.lastPace ? { values: d.lastPace, label: s.trendLastPace } : null) : n >= 2 ? { values: values.map(() => avg), label: s.trendAvgLine } : null;

  // Good news is green and bad news red, whichever way the number moved: more spending is bad, more income good.
  const tone = (up: boolean) => ((kind === 'spent' ? !up : up) ? k.inkIncome : k.inkExpense);
  const i = active;
  const headline = i === null ? d.value : values[i];
  const caption = i === null ? formatMonth(st.month, loc) : names[i];
  let change: { text: string; color: string } | null = null;
  if (i === null) {
    if (d.delta) change = { text: `${d.delta.up ? '▲' : '▼'} ${pct1(d.delta.fraction)}  ${d.delta.ofIncome ? s.richOfMonthlyIncome : s.richVsLastShort}`, color: d.delta.ofIncome ? c.ink : tone(d.delta.up) };
  } else if (view === 'month') {
    const day = d.daily[i].spentMinor;
    change = day > 0 ? { text: `${kind === 'spent' ? '+' : '−'} ${money(day)}  ${s.trendThatDay}`, color: kind === 'spent' ? k.inkExpense : k.inkSaved } : { text: s.trendNoSpendDay, color: k.inkIncome };
  } else if (i > 0 && values[i - 1] !== 0) {
    const f = (values[i] - values[i - 1]) / Math.abs(values[i - 1]);
    change = { text: `${f >= 0 ? '▲' : '▼'} ${pct1(Math.abs(f))}  ${view === 'weeks' ? s.trendVsPrevWeek : s.trendVsPrevMonth}`, color: tone(f >= 0) };
  }

  // The stats table: the period's average and extremes, or the month's days.
  const stats: { label: string; value: string; sub?: string; testID: string }[] = [];
  if (view !== 'month' && n > 0) {
    const hi = values.indexOf(Math.max(...values));
    const lo = values.indexOf(Math.min(...values));
    stats.push({ label: view === 'weeks' ? s.trendAvgWeek : s.trendAvgMonth, value: money(avg), testID: 'trend.stat.avg' });
    stats.push({ label: s.trendHigh, value: money(values[hi]), sub: names[hi], testID: 'trend.stat.high' });
    stats.push({ label: s.trendLow, value: money(values[lo]), sub: names[lo], testID: 'trend.stat.low' });
    stats.push({ label: s.trendStart, value: money(values[0]), sub: names[0], testID: 'trend.stat.start' });
  } else if (view === 'month' && n > 0) {
    const per = d.daily.map((x) => x.spentMinor);
    const hi = per.indexOf(Math.max(...per));
    stats.push({ label: s.trendAvgDay, value: money(Math.round(per.reduce((a, v) => a + v, 0) / n)), testID: 'trend.stat.avg' });
    stats.push({ label: s.trendHighDay, value: money(per[hi]), sub: per[hi] > 0 ? names[hi] : undefined, testID: 'trend.stat.high' });
    stats.push({ label: s.trendNoSpendDays, value: s.trendDays(per.filter((v) => v === 0).length), testID: 'trend.stat.free' });
    stats.push({ label: s.trendDaysCount, value: s.trendDays(n), testID: 'trend.stat.days' });
  }
  const periodLabel = (v: TrendView) => (v === 'month' ? s.trendPeriodMonth : v === 'weeks' ? s.trendPeriodWeeks : s.trendPeriodMonths);

  return (
    <Screen testID="trend" title={title}>
      <View style={{ backgroundColor: k.cardTop, borderRadius: 28, borderWidth: 1, borderColor: k.cardBorder, paddingVertical: Space.lg, gap: Space.sm, overflow: 'hidden', shadowColor: Fixed.black, shadowOpacity: p.dark ? 0 : 0.07, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 3 }}>
        {/* The headline: what the finger is on, or now. */}
        <View style={{ paddingHorizontal: Space.lg, gap: 2 }}>
          <Row gap={Space.sm}>
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: c.circle, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={ICONS[kind]} size={IconSize.sm} color={c.ink} weight="duotone" />
            </View>
            <T variant="small" muted numberOfLines={1} testID="trend.caption">
              {caption}
            </T>
          </Row>
          <View accessible accessibilityLabel={say(`${caption}: ${money(headline)}`)} accessibilityLiveRegion="polite" testID="trend.value">
            <T variant="display" numberOfLines={1} fit style={{ fontFamily: Fonts.bold, fontSize: 38, lineHeight: 50, fontVariant: ['tabular-nums'] }}>
              {money(headline)}
            </T>
          </View>
          <View style={{ minHeight: 20 }} testID="trend.delta">
            {change ? (
              <T variant="small" color={change.color} style={{ fontFamily: Fonts.bold, fontVariant: ['tabular-nums'] }}>
                {change.text}
              </T>
            ) : null}
          </View>
        </View>

        {!(view === 'month' && kind === 'saved') ? null : (
          <T variant="small" muted style={{ paddingHorizontal: Space.lg }}>
            {s.trendLeft}
          </T>
        )}
        {n > 0 ? (
          <TrendChart
            testID="trend.chart"
            values={values}
            names={names}
            edges={edges}
            color={c.ink}
            active={active}
            onActive={setActive}
            format={money}
            reference={reference}
            marks={view !== 'month'}
            label={say(`${title}, ${periodLabel(view)}: ${values.map((v, j) => `${names[j]} ${money(v)}`).join(s.listSep)}`)}
          />
        ) : null}
        {view !== 'month' && n < 2 ? (
          <T variant="small" muted center testID="trend.needsHistory" style={{ paddingHorizontal: Space.lg }}>
            {s.trendNeedsHistory}
          </T>
        ) : null}

        {/* The period buttons, evenly spread under the chart. */}
        <Row gap={Space.xs} style={{ paddingHorizontal: Space.md, justifyContent: 'space-around' }} testID="trend.periods">
          {views.map((v) => {
            const on = v === view;
            return (
              <Pressable key={v} testID={`trend.period.${v}`} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => choose(v)} hitSlop={6} style={{ flex: 1, maxWidth: 110, alignItems: 'center', paddingVertical: 7, borderRadius: Radii.pill, backgroundColor: on ? c.tile : k.cardTop }}>
                <T variant="small" color={on ? c.ink : p.onSurfaceMuted} style={{ fontFamily: Fonts.bold }}>
                  {periodLabel(v)}
                </T>
              </Pressable>
            );
          })}
        </Row>
        <T variant="small" muted center style={{ fontSize: 11, lineHeight: 15, paddingHorizontal: Space.lg }}>
          {s.trendHold}
        </T>
      </View>

      {stats.length > 0 && (
        <RichCard title={s.trendStats} icon="bars" testID="trend.stats">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {stats.map((x, j) => (
              <View
                key={x.testID}
                testID={x.testID}
                accessible
                accessibilityLabel={say(`${x.label}: ${x.value}${x.sub ? `، ${x.sub}` : ''}`)}
                style={{ width: '50%', paddingVertical: Space.sm, paddingHorizontal: Space.xs, gap: 2, borderTopWidth: j < 2 ? 0 : StyleSheet.hairlineWidth, borderTopColor: k.cardBorder }}
              >
                <T variant="small" muted numberOfLines={1}>
                  {x.label}
                </T>
                <T variant="label" numberOfLines={1} fit style={{ fontFamily: Fonts.bold, fontVariant: ['tabular-nums'] }}>
                  {x.value}
                </T>
                {x.sub ? (
                  <T variant="small" muted numberOfLines={1} style={{ fontSize: 11, lineHeight: 15 }}>
                    {x.sub}
                  </T>
                ) : null}
              </View>
            ))}
          </View>
        </RichCard>
      )}

      {kind === 'spent' && <SpentList />}
      {kind === 'income' && <IncomeList />}
      {kind === 'saved' && <MonthList history={d.history} />}
    </Screen>
  );
}

/** One record row: an icon circle, a name with a detail under it, the amount on the far side. */
function ListRow({ icon, name, detail, amount, color, share, testID }: { icon: IconName; name: string; detail?: string; amount: string; color?: string; share?: { value: number; color: string }; testID: string }) {
  const { p } = useUi();
  const k = richColors(p.dark);
  return (
    <View testID={testID} style={{ flexDirection: 'row', alignItems: 'center', gap: Space.md, minHeight: 60 }}>
      <View style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: k.iconMint }}>
        <Icon name={icon} size={IconSize.md} color={k.onIconMint} weight="duotone" />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <T numberOfLines={1} style={{ fontFamily: Fonts.bold }}>
          {bidiIsolate(name)}
        </T>
        {share ? (
          <View style={{ height: 5, borderRadius: 3, backgroundColor: k.rowPill, overflow: 'hidden' }}>
            <View style={{ width: `${Math.max(2, Math.round(share.value * 100))}%`, height: 5, borderRadius: 3, backgroundColor: share.color }} />
          </View>
        ) : null}
        {detail ? (
          <T variant="small" muted numberOfLines={2}>
            {detail}
          </T>
        ) : null}
      </View>
      <T variant="amount" color={color} style={{ fontFamily: Fonts.bold }}>
        {amount}
      </T>
    </View>
  );
}

const Divided = ({ children }: { children: React.ReactNode[] }) => {
  const { p } = useUi();
  const k = richColors(p.dark);
  return <View>{children.map((ch, i) => <View key={i} style={{ borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth, borderTopColor: k.cardBorder }}>{ch}</View>)}</View>;
};

function SpentList() {
  const st = useAppState();
  const { s, p, money } = useUi();
  const c = kindColors(p.dark, 'spent');
  const list = spends(st).filter((x) => x.spentMinor > 0);
  const total = list.reduce((a, x) => a + x.spentMinor, 0);
  if (total === 0) return null;
  return (
    <RichCard title={s.trendByCategory} icon="pie" testID="trend.list" link={s.trendAll} onLink={() => router.push('/expenses')} linkID="trend.list.all">
      <Divided>
        {list.map((x) => (
          <ListRow key={x.category.id} testID={`trend.cat.${x.category.id}`} icon={categoryIcon(x.category)} name={categoryLabel(x.category, s)} detail={pct1(x.spentMinor / total)} amount={money(x.spentMinor)} share={{ value: x.spentMinor / total, color: c.ink }} />
        ))}
      </Divided>
    </RichCard>
  );
}

function IncomeList() {
  const st = useAppState();
  const { s, money } = useUi();
  return (
    <RichCard title={s.trendSources} icon="download" testID="trend.list" link={s.trendEditIncome} onLink={() => router.push('/income')} linkID="trend.list.all">
      {st.incomes.length === 0 ? (
        <T muted>{s.trendNoIncome}</T>
      ) : (
        <Divided>
          {st.incomes.map((x) => (
            <ListRow key={x.id} testID={`trend.income.${x.id}`} icon="download" name={x.label.trim() || s.income} amount={money(x.amountMinor)} />
          ))}
        </Divided>
      )}
    </RichCard>
  );
}

function MonthList({ history }: { history: TrendData['history'] }) {
  const st = useAppState();
  const { s, p, money } = useUi();
  const k = richColors(p.dark);
  const c = kindColors(p.dark, 'saved');
  if (history.length === 0) return null;
  return (
    <RichCard title={s.trendByMonth} icon="bars" testID="trend.list">
      <Divided>
        {[...history].reverse().map((m) => {
          const net = m.incomeMinor - m.expensesMinor;
          return (
            <ListRow
              key={`${m.month.year}-${m.month.month}`}
              testID={`trend.month.${m.month.year}-${m.month.month}`}
              icon="calendar"
              name={formatMonth(m.month, st.locale)}
              detail={`${s.richIncome} ${money(m.incomeMinor)} · ${s.richSpent} ${money(m.expensesMinor)}`}
              amount={money(net)}
              color={net >= 0 ? c.ink : k.inkExpense}
            />
          );
        })}
      </Divided>
    </RichCard>
  );
}
