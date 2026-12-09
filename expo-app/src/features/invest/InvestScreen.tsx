import { router } from 'expo-router';
import { FREE_LIMITS, hasPlus } from '../../domain/plus';
import { useRef, useState } from 'react';
import { LayoutChangeEvent, Pressable, ScrollView, View } from 'react-native';

import { allocation, ReadinessItem } from '../../domain/investing';
import { position, totalsByCurrency } from '../../domain/ledger';
import { isViewingCurrentMonth, readiness } from '../../state/selectors';
import { useAppState, useUi } from '../../ui/AppContext';
import { ActionChip, Button, Card, CurrentMonthOnly, EmptyState, HeroPanel, Icon, LabeledProgress, Row, Screen, StatusChip, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { formatPercent, formatQuantity } from '../../ui/format';
import { IconSize, MIN_TAP, Radii, Space } from '../../ui/theme';

/**
 * Investing (D-041): readiness from the user's own data, what they hold,
 * the cost of waiting on THEIR assumed return, plain-language learning and
 * safety. Never recommends a product or promises a return.
 */
const INVEST_SECTIONS = ['ready', 'ledger', 'learn'] as const;
type InvestSection = (typeof INVEST_SECTIONS)[number];

export default function Invest() {
  const st = useAppState();
  const { s, p } = useUi();
  const r = readiness(st);
  const good = r.items.filter((i) => i.status === 'good').length;
  const scroller = useRef<ScrollView>(null);
  const ys = useRef<Partial<Record<InvestSection, number>>>({});
  const record = (k: InvestSection, e: LayoutChangeEvent) => {
    ys.current[k] = e.nativeEvent.layout.y;
  };
  const jump = (k: InvestSection) => scroller.current?.scrollTo({ y: Math.max(0, (ys.current[k] ?? 0) - Space.md), animated: true });
  if (!isViewingCurrentMonth(st))
    return (
      <Screen testID="invest">
        <CurrentMonthOnly />
      </Screen>
    );

  return (
    <Screen testID="invest" scrollRef={scroller}>
      <HeroPanel>
        <Row gap={Space.xs}>
          <Icon name="chartUp" size={IconSize.lg} color={p.heroAccent} />
          <T variant="label" color={p.heroAccent}>
            {s.investTitle}
          </T>
        </Row>
        <T variant="title" color={p.onHero} testID="invest.ready">
          {r.ready ? s.readyYes : s.readyNo(good, r.items.length)}
        </T>
      </HeroPanel>

      <Card testID="invest.notice">
        <Row gap={Space.sm} style={{ alignItems: 'flex-start' }}>
          <Icon name="info" size={IconSize.md} color={p.textSubtle} />
          <View style={{ flex: 1 }}>
            <T variant="small" muted testID="invest.disclaimer">
              {s.investDisclaimer}
            </T>
          </View>
        </Row>
      </Card>

      {/* D-121: an index at the top jumps to each part instead of scrolling past it. */}
      <View accessibilityRole="toolbar" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Space.xs }}>
        {INVEST_SECTIONS.map((k) => (
          <ActionChip key={k} testID={`invest.jump.${k}`} label={s.investSection[k]} onPress={() => jump(k)} />
        ))}
      </View>

      <View onLayout={(e) => record('ready', e)} style={{ gap: Space.lg }}>
        <Card title={s.readinessTitle} testID="invest.readiness">
          {r.items.map((i) => (
            <ReadinessRow key={i.key} item={i} />
          ))}
        </Card>
      </View>

      <View onLayout={(e) => record('ledger', e)} style={{ gap: Space.lg }}>
        <Ledger />
        <Holdings />
      </View>
      <View onLayout={(e) => record('learn', e)} style={{ gap: Space.lg }}>
        <Concepts />
        <Learn />
      </View>
      {/* D-123: the calculators live on their own page; this card is the way in. */}
      <Card testID="invest.calcLink">
        <Row gap={Space.sm} style={{ alignItems: 'flex-start' }}>
          <Icon name="plan" size={IconSize.md} color={p.primary} />
          <View style={{ flex: 1, gap: Space.xs }}>
            <T variant="label">{s.investCalcTitle}</T>
            <T variant="small" muted>
              {s.investCalcSub}
            </T>
          </View>
        </Row>
        <Button kind="tonal" label={s.investCalcOpen} onPress={() => router.push('/invest-calc')} testID="invest.openCalc" style={{ alignSelf: 'flex-start' }} />
      </Card>

      <Card title={s.safetyTitle} testID="invest.safety">
        {s.safety.map((t, i) => (
          <Row key={i} gap={Space.sm} style={{ alignItems: 'flex-start' }}>
            <Icon name="shield" size={IconSize.md} color={p.primary} />
            <View style={{ flex: 1 }}>
              <T variant="small">{t}</T>
            </View>
          </Row>
        ))}
      </Card>
    </Screen>
  );
}

function ReadinessRow({ item }: { item: ReadinessItem }) {
  const { s, p, money } = useUi();
  const months = (m: number) => s.monthsApprox(Math.floor(m * 10) / 10);
  let text: string;
  let action: { label: string; go: () => void } | null = null;
  switch (item.key) {
    case 'emergency':
      text = item.months == null ? s.rEmergencyNoData : item.status === 'good' ? s.rEmergencyGood(months(item.months)) : s.rEmergencyGap(money(item.gapMinor), months(item.months));
      if (item.status !== 'good') action = { label: s.pActGoals, go: () => router.navigate('/goals') };
      break;
    case 'interestDebt':
      text = item.debt ? s.rDebt(item.debt.name, String(item.debt.annualRatePercent)) : s.rDebtGood;
      if (item.debt) action = { label: s.pActWealth, go: () => router.push('/wealth') };
      break;
    case 'surplus':
      text = item.status === 'needsData' ? s.rSurplusNoData : item.status === 'good' ? s.rSurplusGood(money(item.surplusMinor)) : s.rSurplusNo;
      if (item.status === 'needsData') action = { label: s.pActIncome, go: () => router.push('/income') };
      else if (item.status === 'opportunity') action = { label: s.pActBudgets, go: () => router.push('/budgets') };
      break;
    case 'budgetStable':
      text = item.variation == null ? s.rStableNoData : item.status === 'good' ? s.rStableGood(formatPercent(item.variation)) : s.rStableNo(formatPercent(item.variation));
      if (item.status === 'opportunity') action = { label: s.pActBudgets, go: () => router.push('/budgets') };
      break;
    case 'emergencySeparate':
      text = item.status === 'needsData' ? s.rSeparateNoData : item.status === 'good' ? s.rSeparateGood : s.rSeparateNo;
      if (item.status !== 'good') action = { label: s.pActGoals, go: () => router.navigate('/goals') };
      break;
  }
  return (
    <View testID={`invest.r.${item.key}`} style={{ gap: Space.xs, paddingBottom: Space.sm, borderBottomWidth: 1, borderBottomColor: p.outline }}>
      <Row gap={Space.xs}>
        <View style={{ flex: 1 }}>
          <T variant="label">{s.rTitle[item.key]}</T>
        </View>
        <StatusChip status={item.status} testID={`invest.r.${item.key}.status`} />
      </Row>
      {/* D-120: a passed check is the chip alone; only what still needs work explains itself. */}
      {item.status !== 'good' && (
        <T variant="small" muted testID={`invest.r.${item.key}.text`}>
          {text}
        </T>
      )}
      {action && (
        <Button
          kind="text"
          label={action.label}
          onPress={() => {
            haptic.tap();
            action!.go();
          }}
          testID={`invest.r.${item.key}.act`}
          style={{ alignSelf: 'flex-start' }}
        />
      )}
    </View>
  );
}

/**
 * The investments ledger (D-059): per-currency totals of what the user
 * recorded, and one row per holding. Never a market price, never a sum across
 * currencies, and an unpriced holding is "unknown", not zero.
 */
function Ledger() {
  const st = useAppState();
  const { s, p, moneyIn } = useUi();
  const positions = st.holdings.map((h) => position(h, st.holdingTxs));
  const totals = totalsByCurrency(positions);
  return (
    <Card title={s.ledgerTitle} testID="invest.ledger" action={<Button size="sm" kind="text" icon="add" label={s.ledgerAdd} onPress={() => router.push(!hasPlus(st.plus) && st.holdings.length >= FREE_LIMITS.holdings ? '/plus' : '/holding/new')} testID="invest.ledger.add" />}>
      {positions.length === 0 ? (
        <EmptyState compact icon="chartUp" title={s.ledgerEmpty} testID="invest.ledger.empty" />
      ) : (
        <>
          {totals.map((t) => (
            <View key={t.currency} testID={`invest.ledger.total.${t.currency}`} style={{ backgroundColor: p.surfaceMuted, borderRadius: Radii.md, padding: Space.md, gap: Space.xxs }}>
              <T variant="label">{s.ledgerTotalsIn(t.currency)}</T>
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="small" muted>
                  {s.ledgerTotalCost}
                </T>
                <T variant="label">{moneyIn(t.costMinor, t.currency)}</T>
              </Row>
              {/* Value against the cost of the SAME holdings, never against total cost. */}
              {t.unpriced === 0 ? (
                <Row style={{ justifyContent: 'space-between' }}>
                  <T variant="small" muted>
                    {s.ledgerValue}
                  </T>
                  <T variant="label">{moneyIn(t.valueMinor, t.currency)}</T>
                </Row>
              ) : t.pricedCostMinor > 0 ? (
                <T variant="small" testID={`invest.ledger.compare.${t.currency}`}>
                  {s.ledgerPricedCompare(moneyIn(t.valueMinor, t.currency), moneyIn(t.pricedCostMinor, t.currency))}
                </T>
              ) : null}
              {t.unpriced > 0 && (
                <T variant="small" color={p.warning}>
                  {s.ledgerUnpriced(t.unpriced)}
                </T>
              )}
            </View>
          ))}
          {positions.map((x) => (
            <Pressable
              key={x.holding.id}
              testID={`invest.ledger.row.${x.holding.id}`}
              accessibilityRole="button"
              onPress={() => router.push(`/holding/${x.holding.id}`)}
              style={{ minHeight: MIN_TAP, paddingVertical: Space.xs, borderBottomWidth: 1, borderBottomColor: p.outline }}
            >
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <T variant="label">{x.holding.name}</T>
                  <T variant="small" muted>{`${s.holdingKind[x.holding.kind]} · ${formatQuantity(x.quantityMicro)}`}</T>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T variant="label">{moneyIn(x.valueMinor ?? x.costMinor, x.holding.currency)}</T>
                  {/* Without a price the figure is the COST, and says so. */}
                  {x.valueMinor == null && (
                    <T variant="small" muted>
                      {s.ledgerCostNoPrice}
                    </T>
                  )}
                  {x.unrealizedMinor != null && (
                    <T variant="small" color={x.unrealizedMinor >= 0 ? p.positive : p.negative}>
                      {moneyIn(x.unrealizedMinor, x.holding.currency, true)}
                    </T>
                  )}
                </View>
              </Row>
            </Pressable>
          ))}
        </>
      )}
    </Card>
  );
}

function Holdings() {
  const st = useAppState();
  const { s, money } = useUi();
  const a = allocation(st.assets);
  return (
    <Card title={s.holdingsTitle} testID="invest.holdings" action={<Button kind="text" icon="add" label={s.addAsset} onPress={() => router.push('/asset/new')} testID="invest.addAsset" />}>
      {a.slices.length === 0 ? (
        <EmptyState compact icon="chartUp" title={s.holdingsEmpty} testID="invest.holdings.empty" />
      ) : (
        <>
          <T variant="subtitle" testID="invest.holdings.total">
            {money(a.totalMinor)}
          </T>
          {a.slices.map((x) => (
            <View key={x.kind} testID={`invest.slice.${x.kind}`}>
              <LabeledProgress value={x.share} label={s.assetKind[x.kind]} trailing={`${formatPercent(x.share)} · ${money(x.valueMinor)}`} />
            </View>
          ))}
        </>
      )}
    </Card>
  );
}

function Concepts() {
  const { s, p } = useUi();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Card title={s.conceptsTitle} testID="invest.concepts">
      {s.concepts.map((x) => {
        const expanded = open === x.key;
        return (
          <View key={x.key} style={{ borderBottomWidth: 1, borderBottomColor: p.outline, paddingBottom: Space.sm }}>
            <Pressable
              testID={`concept.${x.key}`}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              onPress={() => setOpen(expanded ? null : x.key)}
              style={{ minHeight: MIN_TAP, justifyContent: 'center' }}
            >
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="label">{x.title}</T>
                <Icon name={expanded ? 'remove' : 'add'} size={IconSize.md} color={p.textSubtle} />
              </Row>
            </Pressable>
            {expanded && (
              <T variant="small" testID={`concept.${x.key}.body`}>
                {x.body}
              </T>
            )}
          </View>
        );
      })}
    </Card>
  );
}

function Learn() {
  const { s, p } = useUi();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Card title={s.learnTitle} testID="invest.learn">
      {s.learn.map((x) => {
        const expanded = open === x.key;
        return (
          <View key={x.key} style={{ borderBottomWidth: 1, borderBottomColor: p.outline, paddingBottom: Space.sm }}>
            <Pressable
              testID={`learn.${x.key}`}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              onPress={() => setOpen(expanded ? null : x.key)}
              style={{ minHeight: MIN_TAP, justifyContent: 'center' }}
            >
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="label">{x.title}</T>
                <Icon name={expanded ? 'remove' : 'add'} size={IconSize.md} color={p.textSubtle} />
              </Row>
            </Pressable>
            {expanded && (
              <View style={{ gap: Space.xs }} testID={`learn.${x.key}.body`}>
                <T variant="small">{x.body}</T>
                <T variant="small" muted>
                  {`${s.learnRisk}: ${s.level[x.risk]} · ${s.learnLiquidity}: ${s.level[x.liquidity]}`}
                </T>
              </View>
            )}
          </View>
        );
      })}
    </Card>
  );
}
