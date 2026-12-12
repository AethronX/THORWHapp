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
import { kindColors, trendData, type TrendView, valuesFor } from './trendData';

const ICONS: Record<TrendKind, IconName> = { spent: 'expense', income: 'download', saved: 'handCoins' };

/**
 * D-214: a «ملخص الشهر» tile, opened — the chart big at the top (drag to read any
 * point), three plain numbers under it, then the records behind the figure.
 */
export default function TrendScreen() {
  const { kind: raw } = useLocalSearchParams<{ kind?: string }>();
  const kind: TrendKind = raw === 'income' || raw === 'saved' ? raw : 'spent';
  const st = useAppState();
  const { s, p, money, say } = useUi();
  const k = richColors(p.dark);
  const c = kindColors(p.dark, kind);
  const d = trendData(st, kind);
  const [view, setView] = useState<TrendView>(d.preferred);
  const [picked, setPicked] = useState<number | null>(null);
  const title = kind === 'spent' ? s.richSpent : kind === 'income' ? s.richIncome : s.richSaved;
  const months = view === 'months';
  const values = valuesFor(d, view);
  const labels = months ? d.months.map((m) => formatMonthShort(m.month, st.locale)) : d.daily.map((x) => String(x.day.day));
  // The running month is not finished: its name says so wherever it is compared with whole months.
  const monthName = (i: number) => `${formatMonth(d.months[i].month, st.locale)}${d.current && i === d.months.length - 1 ? ` (${s.trendSoFar})` : ''}`;
  const names = months ? d.months.map((_m, i) => monthName(i)) : d.daily.map((x) => formatDayShort(x.day, st.locale));
  const selected = Math.min(picked ?? values.length - 1, values.length - 1);
  const choose = (v: TrendView) => {
    setView(v);
    setPicked(null);
  };

  // Three plain numbers under the chart: the months' average and extremes, or the month's days.
  const stats: { label: string; value: string; sub?: string; testID: string }[] = [];
  if (months && values.length > 0) {
    const hi = values.indexOf(Math.max(...values));
    const lo = values.indexOf(Math.min(...values));
    stats.push({ label: s.trendAvgMonth, value: money(Math.round(values.reduce((a, v) => a + v, 0) / values.length)), testID: 'trend.stat.avg' });
    stats.push({ label: s.trendHigh, value: money(values[hi]), sub: names[hi], testID: 'trend.stat.high' });
    stats.push({ label: s.trendLow, value: money(values[lo]), sub: names[lo], testID: 'trend.stat.low' });
  } else if (!months && d.daily.length > 0) {
    const per = d.daily.map((x) => x.spentMinor);
    const hi = per.indexOf(Math.max(...per));
    stats.push({ label: s.trendAvgDay, value: money(Math.round(per.reduce((a, v) => a + v, 0) / per.length)), testID: 'trend.stat.avg' });
    stats.push({ label: s.trendHighDay, value: money(per[hi]), sub: per[hi] > 0 ? names[hi] : undefined, testID: 'trend.stat.high' });
    stats.push({ label: s.trendNoSpendDays, value: s.trendDays(per.filter((v) => v === 0).length), testID: 'trend.stat.free' });
  }

  return (
    <Screen testID="trend" title={title}>
      {/* The chart card: the figure, its change, the period, and the curve. */}
      <View style={{ backgroundColor: k.cardTop, borderRadius: 28, borderWidth: 1, borderColor: k.cardBorder, padding: Space.lg, gap: Space.md, shadowColor: Fixed.black, shadowOpacity: p.dark ? 0 : 0.07, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 3 }}>
        <Row gap={Space.sm}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.circle, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={ICONS[kind]} size={IconSize.md} color={c.ink} weight="duotone" />
          </View>
          {/* The page header already names the figure; the card names the month it is for. */}
          <T variant="label" muted>
            {formatMonth(st.month, st.locale)}
          </T>
        </Row>
        <View accessible accessibilityLabel={say(`${title}: ${money(d.value)}`)} testID="trend.value">
          <T variant="display" numberOfLines={1} fit style={{ fontFamily: Fonts.bold, fontSize: 34, lineHeight: 44, fontVariant: ['tabular-nums'] }}>
            {money(d.value)}
          </T>
        </View>
        {d.delta ? (
          <Row gap={Space.xs} style={{ alignSelf: 'flex-start', backgroundColor: c.tile, borderRadius: Radii.pill, paddingHorizontal: Space.md, paddingVertical: 4 }} testID="trend.delta">
            <Icon name={d.delta.up ? 'arrowUp' : 'arrowDown'} size={13} color={c.ink} weight="regular" />
            <T variant="small" color={c.ink} style={{ fontFamily: Fonts.bold }}>
              {pct1(d.delta.fraction)}
            </T>
            <T variant="small" color={c.ink}>
              {d.delta.ofIncome ? s.richOfMonthlyIncome : s.richVsLastShort}
            </T>
          </Row>
        ) : null}
        {kind !== 'income' && (
          <Row gap={0} style={{ backgroundColor: k.rowPill, borderRadius: Radii.pill, padding: 3 }} testID="trend.view">
            {(['months', 'month'] as const).map((v) => {
              const on = v === view;
              return (
                <Pressable key={v} testID={`trend.view.${v}`} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => choose(v)} style={{ flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: Radii.pill, backgroundColor: on ? c.tile : k.rowPill }}>
                  <T variant="small" color={on ? c.ink : p.onSurfaceMuted} style={{ fontFamily: on ? Fonts.bold : undefined }}>
                    {v === 'months' ? s.trendMonths : s.trendThisMonth}
                  </T>
                </Pressable>
              );
            })}
          </Row>
        )}
        {!months && kind === 'saved' ? (
          <T variant="small" muted>
            {s.trendLeft}
          </T>
        ) : null}
        {values.length > 0 ? (
          <TrendChart
            testID="trend.chart"
            values={values}
            labels={labels}
            names={names}
            color={c.ink}
            selected={selected}
            onSelect={setPicked}
            format={money}
            label={say(`${title}, ${months ? s.trendMonths : s.trendThisMonth}: ${values.map((v, i) => `${names[i]} ${money(v)}`).join(s.listSep)}`)}
          />
        ) : null}
        {months && values.length < 2 ? (
          <T variant="small" muted center testID="trend.needsHistory">
            {s.trendNeedsHistory}
          </T>
        ) : null}
      </View>

      {stats.length > 0 && (
        <Row gap={Space.sm} style={{ alignItems: 'stretch' }}>
          {stats.map((x) => (
            <View key={x.testID} testID={x.testID} accessible accessibilityLabel={say(`${x.label}: ${x.value}${x.sub ? `، ${x.sub}` : ''}`)} style={{ flex: 1, minWidth: 0, backgroundColor: k.cardTop, borderRadius: 18, borderWidth: 1, borderColor: k.cardBorder, padding: Space.md, gap: 2 }}>
              <T variant="small" muted numberOfLines={1}>
                {x.label}
              </T>
              <T variant="label" numberOfLines={1} fit style={{ fontFamily: Fonts.bold, fontVariant: ['tabular-nums'] }}>
                {x.value}
              </T>
              {x.sub ? (
                <T variant="small" muted numberOfLines={2} style={{ fontSize: 11, lineHeight: 15 }}>
                  {x.sub}
                </T>
              ) : null}
            </View>
          ))}
        </Row>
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

function MonthList({ history }: { history: ReturnType<typeof trendData>['history'] }) {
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
