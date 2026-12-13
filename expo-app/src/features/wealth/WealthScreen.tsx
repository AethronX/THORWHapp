import { Amount } from '../../ui/amount';
import { Features } from '../../domain/features';
import { cycleOf } from '../../core/cycle';
import { netWorthChange } from '../../domain/netWorthHistory';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { addMonths, monthKey, monthOf, parseMonthKey } from '../../core/dates';
import { minorPerMajor } from '../../core/currency';
import type { AssetKind, Debt } from '../../domain/models';
import { payoffPlan, suggestedExtra } from '../../domain/wealth';
import { monthEndForecast, safeToSpend, wealth } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Toggle, Button, Card, EmptyState, Icon, IconButton, LabeledProgress, Row, runGuarded, Screen, T, Tag } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { HeroHeader } from '../../ui/heroBand';
import { formatAxis, formatDateNear, formatMonth, formatMonthShort } from '../../ui/format';
import { TrendChart } from '../../ui/lineChart';
import { AmountEditor } from '../../ui/InlineEditor';
import type { IconName } from '../../ui/icons';
import { MetricTile, Panel, RangeTabs, RowBadge, SectionLabel, Ticker, toneColors, WatchRow } from '../../ui/premium';
import { Fin, IconSize, Radii, Space } from '../../ui/theme';

const ASSET_ICONS: Record<AssetKind, IconName> = { cash: 'coins', bank: 'ciBank', investment: 'chartUp', gold: 'ciDiamond', property: 'home', vehicle: 'ciCarProfile', other: 'wallet' };

/**
 * Net worth = recorded assets − remaining recorded obligations. Every number
 * says what it is and where it comes from; estimates are marked.
 */
export default function Wealth() {
  const st = useAppState();
  const c = useController();
  const { s, p, money, say } = useUi();
  const w = wealth(st);
  const change = netWorthChange(st.netWorthHistory, monthKey(cycleOf(st.today, st.cycleStart)), w.netMinor);
  const sinceLabel = change ? formatMonth(parseMonthKey(change.fromMonth), st.locale) : '';
  const good = toneColors(p.dark, 'good', p.onSurfaceMuted);
  const bad = toneColors(p.dark, 'bad', p.onSurfaceMuted);
  const allHist = [...st.netWorthHistory].sort((a, b) => a.m.localeCompare(b.m));
  // D-218: pick how far back to look — only the months actually stored, never back-filled.
  const [span, setSpan] = useState<'3' | '6' | '12' | 'all'>('all');
  const hist = span === 'all' ? allHist : allHist.slice(-Number(span));
  const ranges = ([['3', s.wealthRange3], ['6', s.wealthRange6], ['12', s.wealthRange12], ['all', s.wealthRangeAll]] as const).filter(([k]) => k === 'all' || allHist.length > Number(k));
  const [active, setActive] = useState<number | null>(null);
  const safe = safeToSpend(st);
  const forecast = monthEndForecast(st);

  return (
    <Screen testID="wealth">
      {/* Summary. D-216: the net figure big on a card, its change in a pill, what you own and owe as two tiles. */}
      <HeroHeader title={s.navWealth} month={false} />
      <Panel kind="hero">
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View accessible accessibilityLabel={say(`${s.wealthTitle}: ${money(w.netMinor)}. ${s.wealthDefinition}`)} testID="wealth.net" style={{ flex: 1 }}>
            {/* D-218: a negative net worth is a fact, not an error — the figure keeps its normal colour; the equation below explains it. */}
            <Ticker caption={s.wealthTitle} minor={w.netMinor} icon="scales" tone="neutral" />
          </View>
          <Pressable
            testID="wealth.hideAmounts"
            accessibilityRole="button"
            accessibilityLabel={st.hideAmounts ? s.showAmounts : s.hideAmounts}
            onPress={() => runGuarded(() => c.setHideAmounts(!st.hideAmounts), s.errGeneric)}
            hitSlop={8}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon name={st.hideAmounts ? 'eyeOff' : 'eye'} size={IconSize.xl} weight="regular" color={p.onSurfaceMuted} />
          </Pressable>
        </Row>
        {change && (
          <T variant="small" muted={change.deltaMinor === 0} color={change.deltaMinor === 0 ? undefined : change.deltaMinor > 0 ? good.ink : bad.ink} testID="wealth.change">
            {change.deltaMinor === 0 ? s.nwSame(sinceLabel) : change.deltaMinor > 0 ? s.nwUp(money(change.deltaMinor), sinceLabel) : s.nwDown(money(-change.deltaMinor), sinceLabel)}
          </T>
        )}
        {/* D-218: the history sits in the hero, with its period choice, as a portfolio screen shows its curve. */}
        {allHist.length >= 2 && (
          <>
            <View testID="wealth.history" style={{ marginHorizontal: -Fin.heroPad }}>
              <TrendChart
                testID="wealth.chart"
                values={hist.map((h) => h.minor)}
                names={hist.map((h) => `${formatMonth(parseMonthKey(h.m), st.locale)}: ${money(h.minor)}`)}
                edges={[formatMonthShort(parseMonthKey(hist[0].m), st.locale), formatMonthShort(parseMonthKey(hist[hist.length - 1].m), st.locale)]}
                color={hist[hist.length - 1].minor >= hist[0].minor ? good.ink : bad.ink}
                active={active}
                onActive={setActive}
                format={money}
                label={say(`${s.wealthHistory}: ${hist.map((h) => `${formatMonth(parseMonthKey(h.m), st.locale)} ${money(h.minor)}`).join(s.listSep)}`)}
                axis={(v) => formatAxis(v, st.currency)}
                height={180}
              />
            </View>
            {ranges.length > 1 && <RangeTabs value={span} options={ranges} onChange={setSpan} testID="wealth.range" />}
          </>
        )}
        {/* D-218: what you own − what you owe = net worth; this is what makes a negative figure make sense. */}
        <Row testID="wealth.equation" style={{ alignItems: 'stretch', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.outline, paddingTop: Space.md }}>
          <View style={{ flex: 1, gap: 2, alignItems: 'center' }}>
            <T variant="small" muted>
              {s.assetsTitle}
            </T>
            <Amount text={money(w.assetsMinor)} size="small" testID="wealth.assets" />
            {w.accountsInMinor > 0 && (
              <T variant="small" muted center testID="wealth.inAccounts">
                {s.wealthInAccounts(money(w.accountsInMinor))}
              </T>
            )}
          </View>
          <View style={{ width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: p.outline }} />
          <View style={{ flex: 1, gap: 2, alignItems: 'center' }}>
            <T variant="small" muted>
              {s.debtsTitle}
            </T>
            <Amount text={money(w.debtsMinor)} size="small" color={w.debtsMinor > 0 ? bad.ink : undefined} testID="wealth.debts" />
            {w.accountsOwedMinor > 0 && (
              <T variant="small" muted center testID="wealth.owedAccounts">
                {s.wealthOwedAccounts(money(w.accountsOwedMinor))}
              </T>
            )}
          </View>
        </Row>
        {w.assetsMinor > 0 && w.debtsMinor > 0 && (
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', height: 6, gap: 2, borderRadius: Radii.pill, overflow: 'hidden' }}>
            <View style={{ flex: w.assetsMinor, backgroundColor: p.primary }} />
            <View style={{ flex: w.debtsMinor, backgroundColor: p.outline }} />
          </View>
        )}
        {w.estimatedMinor > 0 && (
          <T variant="small" muted testID="wealth.estimated">
            {s.estimatedPart(money(w.estimatedMinor))}
          </T>
        )}
      </Panel>

      {allHist.length < 2 && (
        <Panel testID="wealth.history">
          <T variant="small" muted>
            {s.wealthHistoryEmpty}
          </T>
        </Panel>
      )}

      {(safe || forecast != null) && (
        <>
          <SectionLabel title={s.wealthOutlook} />
          <Row gap={Space.sm} style={{ flexWrap: 'wrap', alignItems: 'stretch' }} testID="wealth.outlook">
            {safe && <MetricTile label={s.safeTitle} value={money(safe.perDayMinor)} sub={safe.untilPayday ? s.safeUntilPayday(safe.daysLeft) : s.safeUntilMonthEnd(safe.daysLeft)} tone={safe.perDayMinor > 0 ? 'neutral' : 'bad'} />}
            {forecast != null && <MetricTile label={s.budForecast} value={money(forecast)} sub={s.budForecastSub} />}
          </Row>
        </>
      )}

      {Features.investing && <Button kind="tonal" icon="chartUp" label={s.investTitle} onPress={() => router.push('/invest')} testID="wealth.invest" style={{ alignSelf: 'flex-start' }} />}

      {/* Assets */}
      <Card title={s.assetsTitle} action={<Button kind="text" icon="add" label={s.addAsset} onPress={() => router.push('/asset/new')} testID="wealth.addAsset" />}>
        {st.assets.length === 0 ? (
          <EmptyState compact icon="coins" title={s.noAssets} testID="wealth.noAssets" />
        ) : (
          st.assets.map((a, i) => (
            <WatchRow
              key={a.id}
              testID={`asset.row.${a.id}`}
              divider={i > 0}
              label={`${a.name}${s.listSep}${s.assetKind[a.kind]}${s.listSep}${money(a.valueMinor)}${a.isEstimate ? `${s.listSep}${s.estimateTag}` : ''}`}
              hint={s.edit}
              onPress={() => router.push(`/asset/${a.id}`)}
              badge={<RowBadge icon={ASSET_ICONS[a.kind]} />}
              title={a.name}
              sub={`${s.assetKind[a.kind]} · ${s.valueAsOf(formatDateNear(a.updatedDay, st.locale, st.today))}`}
              value={money(a.valueMinor)}
              under={a.isEstimate ? <Tag label={s.estimateTag} /> : undefined}
            />
          ))
        )}
      </Card>

      {/* Obligations */}
      <Card title={s.debtsTitle} action={<Button kind="text" icon="add" label={s.addDebt} onPress={() => router.push('/debt/new')} testID="wealth.addDebt" />}>
        {st.debts.length === 0 ? <EmptyState compact icon="handCoins" title={s.noDebts} testID="wealth.noDebts" /> : st.debts.map((d) => <DebtItem key={d.id} debt={d} />)}
      </Card>
    </Screen>
  );
}

function DebtItem({ debt }: { debt: Debt }) {
  const st = useAppState();
  const c = useController();
  const { s, p, money } = useUi();
  const [paying, setPaying] = useState(false);
  const [alsoExpense, setAlsoExpense] = useState(true);
  const unit = minorPerMajor(st.currency);
  const extra = suggestedExtra(debt.monthlyPaymentMinor, unit);
  const plan = payoffPlan(debt, extra);
  const done = debt.remainingMinor === 0;
  const meta = [
    debt.monthlyPaymentMinor > 0 ? s.debtMonthly(money(debt.monthlyPaymentMinor)) : null,
    debt.dueDay ? s.debtDue(debt.dueDay) : null,
    debt.annualRatePercent > 0 ? s.debtRate(String(debt.annualRatePercent)) : s.debtNoRate,
  ]
    .filter(Boolean)
    .join(' · ');
  const when = (months: number) => formatMonth(addMonths(monthOf(st.today), months), st.locale);

  return (
    <View testID={`debt.item.${debt.id}`} style={{ gap: Space.sm, paddingVertical: Space.sm, borderBottomWidth: 1, borderBottomColor: p.outline }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <T variant="subtitle">{debt.name}</T>
          <T variant="small" muted>
            {meta}
          </T>
        </View>
        <IconButton icon="edit" label={s.edit} onPress={() => router.push(`/debt/${debt.id}`)} testID={`debt.edit.${debt.id}`} />
      </Row>
      <LabeledProgress
        value={debt.originalMinor > 0 ? debt.paidMinor / debt.originalMinor : 0}
        label={done ? s.debtPaidOff : s.debtRemaining(money(debt.remainingMinor), money(debt.originalMinor))}
      />
      {!done &&
        (plan == null ? (
          <T variant="small" muted>
            {s.noPaymentPlan}
          </T>
        ) : (
          <View style={{ backgroundColor: p.surfaceMuted, borderRadius: Radii.md, padding: Space.md, gap: Space.xs }}>
            <T variant="small" testID={`debt.plan.${debt.id}`} color={plan.base.paysOff ? p.onSurface : p.negative}>
              {!plan.base.paysOff
                ? s.payoffNever
                : plan.base.totalInterestMinor > 0
                  ? s.payoffBase(s.monthsCount(plan.base.months), when(plan.base.months), money(plan.base.totalInterestMinor))
                  : s.payoffBaseNoInterest(s.monthsCount(plan.base.months), when(plan.base.months))}
            </T>
            {plan.base.paysOff && plan.withExtra?.paysOff && plan.withExtra.months < plan.base.months && (
              <T variant="small" color={p.positive} testID={`debt.extra.${debt.id}`}>
                {plan.base.totalInterestMinor > plan.withExtra.totalInterestMinor
                  ? s.payoffExtra(money(plan.extraMinor), s.monthsCount(plan.base.months - plan.withExtra.months), money(plan.base.totalInterestMinor - plan.withExtra.totalInterestMinor))
                  : s.payoffExtraNoInterest(money(plan.extraMinor), s.monthsCount(plan.base.months - plan.withExtra.months))}
              </T>
            )}
          </View>
        ))}
      {!done &&
        (paying ? (
          <View style={{ gap: Space.sm }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <T variant="small">{s.alsoExpense}</T>
              </View>
              <Toggle testID={`debt.alsoExpense.${debt.id}`} value={alsoExpense} onValueChange={setAlsoExpense} accessibilityLabel={s.alsoExpense} />
            </Row>
            <AmountEditor
              testID="payment"
              title={s.recordPayment}
              initialMinor={debt.monthlyPaymentMinor > 0 ? Math.min(debt.monthlyPaymentMinor, debt.remainingMinor) : undefined}
              validate={(minor) => (minor > debt.remainingMinor ? s.errPaymentTooMuch : null)}
              onCancel={() => setPaying(false)}
              onSave={async (minor) => {
                if (await runGuarded(() => c.addDebtPayment({ debtId: debt.id, amountMinor: minor!, alsoExpense, note: debt.name }), s.errGeneric)) {
                  haptic.success();
                  setPaying(false);
                }
              }}
            />
          </View>
        ) : (
          <Button kind="tonal" icon="handCoins" label={s.recordPayment} onPress={() => setPaying(true)} testID={`debt.pay.${debt.id}`} style={{ alignSelf: 'flex-start' }} />
        ))}
    </View>
  );
}
