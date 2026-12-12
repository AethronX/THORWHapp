import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { availableTotal, expenseTotal, incomeTotal, monthEndForecast, netCashFlow, previousMonthTotals, spends } from '../../../state/selectors';
import { useAppState, useUi } from '../../../ui/AppContext';
import { Donut } from '../../../ui/charts';
import { Button, Card, Icon, Row, SectionHeader, T } from '../../../ui/components';
import type { IconName } from '../../../ui/icons';
import { categoryIcon, categoryLabel, formatPercent } from '../../../ui/format';
import { IconSize, Space } from '../../../ui/theme';

/**
 * D-212 (trial): «ملخص الشهر» — spent, income and what was kept, each on an
 * opaque tile with its own meaning colour (D-210) and words under the number.
 * A comparison shows only when last month has real numbers.
 */
export function RichSummary() {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  const income = incomeTotal(st);
  const spent = expenseTotal(st);
  const net = netCashFlow(st);
  const prev = previousMonthTotals(st);
  // The third tile is what should be left at the month's end (a forecast), not the headline repeated.
  const spendAtEnd = monthEndForecast(st);
  const forecast = spendAtEnd === null ? null : availableTotal(st) - spendAtEnd;
  if (income === 0 && spent === 0) return null;
  const change = (now: number, before: number | undefined) => (before && before > 0 && now > 0 ? s.richVsLast(formatPercent(Math.abs(now - before) / before), now >= before) : undefined);

  const tile = (icon: IconName, ink: string, box: string, label: string, value: number, sub: string | undefined, testID: string) => (
    <View accessible accessibilityLabel={say(`${label}: ${money(value)}${sub ? `. ${sub}` : ''}`)} testID={testID} style={{ flex: 1, alignItems: 'center', gap: Space.xs, paddingHorizontal: Space.xxs }}>
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: box, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={IconSize.md} color={ink} />
      </View>
      <T variant="small" muted center numberOfLines={1}>
        {label}
      </T>
      <T variant="amount" center numberOfLines={1} fit>
        {money(value)}
      </T>
      {sub ? (
        <T variant="small" center color={ink} style={{ fontSize: 12, lineHeight: 17 }}>
          {sub}
        </T>
      ) : null}
    </View>
  );

  return (
    <View style={{ gap: Space.md }} testID="rich.summary">
      <SectionHeader title={s.richSummary} action={<Button size="sm" kind="text" label={s.richDetails} onPress={() => router.push('/summary')} testID="rich.summary.more" />} />
      <Card>
        <Row style={{ alignItems: 'flex-start' }} gap={0}>
          {tile('expense', p.negative, p.negativeContainer, s.richSpent, spent, income > 0 ? s.richOfIncome(formatPercent(spent / income)) : undefined, 'rich.spent')}
          <View style={{ width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: p.outline }} />
          {tile('income', p.positive, p.positiveContainer, s.richIncome, income, change(income, prev?.incomeMinor), 'rich.income')}
          <View style={{ width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: p.outline }} />
          {forecast !== null
            ? tile('ciPiggyBank', p.savings, p.savingsContainer, s.richForecast, Math.max(0, forecast), income > 0 && forecast > 0 ? s.richOfIncome(formatPercent(forecast / income)) : undefined, 'rich.saved')
            : tile('ciPiggyBank', p.savings, p.savingsContainer, s.richSaved, Math.max(0, net), income > 0 && net > 0 ? s.richOfIncome(formatPercent(net / income)) : undefined, 'rich.saved')}
        </Row>
      </Card>
    </View>
  );
}

/** «فئات الإنفاق»: a donut of the top three categories plus the rest, with names and shares beside it. */
export function RichCategories() {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  const list = spends(st).filter((x) => x.spentMinor > 0);
  const total = list.reduce((a, x) => a + x.spentMinor, 0);
  if (total === 0) return null;
  const top = list.slice(0, 3);
  const rest = total - top.reduce((a, x) => a + x.spentMinor, 0);
  const rows = [
    ...top.map((x, i) => ({ key: String(x.category.id), color: p.data[i], icon: categoryIcon(x.category), label: categoryLabel(x.category, s), value: x.spentMinor })),
    ...(rest > 0 ? [{ key: 'other', color: p.dataOther, icon: 'catOther' as IconName, label: s.otherSlice, value: rest }] : []),
  ];
  return (
    <View style={{ gap: Space.md }} testID="rich.categories">
      <SectionHeader title={s.richCategories} action={<Button size="sm" kind="text" label={s.richDetails} onPress={() => router.push('/analytics')} testID="rich.categories.more" />} />
      <Card>
        <Row gap={Space.md} style={{ alignItems: 'center' }}>
          <View style={{ flex: 1, minWidth: 0, gap: 0 }}>
            {rows.map((r, i) => (
              <Row key={r.key} gap={Space.sm} testID={`rich.cat.${r.key}`} style={{ minHeight: 40, borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth, borderTopColor: p.outline }}>
                {/* The colour key and the icon together: colour is never the only cue. */}
                <View style={{ width: 4, height: 22, borderRadius: 2, backgroundColor: r.color }} />
                <Icon name={r.icon} size={IconSize.sm} color={p.onSurfaceMuted} />
                <T variant="small" numberOfLines={1} style={{ flex: 1 }}>
                  {r.label}
                </T>
                <T variant="label">{formatPercent(r.value / total)}</T>
              </Row>
            ))}
          </View>
          <Donut
            size={132}
            thickness={18}
            slices={rows.map((r) => ({ value: r.value, color: r.color }))}
            centerTop={money(total)}
            centerBottom={s.richTotal}
            label={say(`${s.richCategories}: ${rows.map((r) => `${r.label} ${formatPercent(r.value / total)}`).join(s.listSep)}`)}
            testID="rich.donut"
          />
        </Row>
      </Card>
    </View>
  );
}
