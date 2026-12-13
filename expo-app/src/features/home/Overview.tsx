import { Features } from '../../domain/features';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { expenseTotal, health, incomeTotal, isViewingCurrentMonth, moneyMachine, readiness, upcoming, type UpcomingPayment, wealth } from '../../state/selectors';
import { useAppState, useUi } from '../../ui/AppContext';
import { Card, type ChipTone, Icon, IconChip, IconName, SectionHeader, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { categoryLabel } from '../../ui/format';
import { PressScale } from '../../ui/motion';
import { IconSize, Space } from '../../ui/theme';

type TileRoute = '/analytics' | '/money' | '/goals' | '/wealth' | '/invest' | '/budgets';

interface TileSpec {
  testID: string;
  icon: IconName;
  /** One of the four icon-chip tones (home plan H1). */
  tone: ChipTone;
  title: string;
  value: string;
  sub?: string;
  valueColor?: string;
  /** Spoken label when the tile shows less than it knows (e.g. every payment due, not only the first). */
  a11y?: string;
  to: TileRoute;
}

/**
 * «Your money at a glance»: what used to be six separate cards (health, money
 * leaks, at a glance, tools…) as one grid of short tiles. Each tile is a
 * label, one short value and one tap to its screen; the detail lives there.
 */
export function Overview({ noBudgets }: { noBudgets: boolean }) {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  const current = isViewingCurrentMonth(st);
  const tiles: TileSpec[] = [];

  // D-201: no tile while there is too little data to judge (a missing number is never shown as a bad one).
  const h = incomeTotal(st) > 0 || expenseTotal(st) > 0 ? health(st) : null;
  if (h && h.score != null && h.grade != null) {
    const good = h.grade === 'excellent' || h.grade === 'good';
    const tone: ChipTone = good ? 'positive' : 'warning';
    const grade = { excellent: s.gradeExcellent, good: s.gradeGood, fair: s.gradeFair, needsWork: s.gradeNeedsWork }[h.grade];
    tiles.push({ testID: 'dashboard.smart', icon: 'health', tone, title: s.healthTitle, value: grade, sub: s.healthOutOf(h.score), to: '/analytics' });
  }

  if (current) {
    // Recorded instalments and repeats predicted from the user's own months (D-062).
    const due = upcoming(st);
    const dueName = (x: UpcomingPayment) => {
      const c = x.categoryId != null ? st.categoriesById.get(x.categoryId) : undefined;
      return x.name.trim() || (c ? categoryLabel(c, s) : '');
    };
    const dueLine = (x: UpcomingPayment) => {
      const line = s.glanceDueItem(dueName(x), money(x.amountMinor), x.inDays);
      return x.kind === 'expected' ? s.glanceExpected(line) : line;
    };
    const dueValue = s.tileUpcoming(due.length);
    tiles.push({
      testID: 'home.glance.due',
      icon: 'calendar',
      tone: due.length ? 'brand' : 'neutral',
      title: s.tileDue,
      value: dueValue,
      sub: due.length ? dueLine(due[0]) : undefined,
      a11y: say(`${s.tileDue}: ${dueValue}${due.length ? s.listSep + due.map(dueLine).join(s.listSep) : ''}`),
      to: '/wealth',
    });

    const em = readiness(st).items.find((i) => i.key === 'emergency');
    const months = em && em.key === 'emergency' ? em.months : null;
    tiles.push({
      testID: 'home.glance.emergency',
      icon: 'shield',
      tone: months == null ? 'neutral' : months < 3 ? 'warning' : 'positive',
      title: s.glanceEmergency,
      value: months == null ? s.tileNeedsData : s.monthsApprox(Math.floor(months * 10) / 10),
      sub: months == null ? s.glanceEmergencyNoData : s.tileTarget3,
      valueColor: months != null && months < 3 ? p.warning : undefined,
      to: '/goals',
    });

    const m = moneyMachine(st);
    const leaks = m && m.annualMinor > 0 ? m.annualMinor : 0;
    tiles.push({
      testID: 'home.money',
      icon: 'handCoins',
      tone: leaks > 0 ? 'brand' : 'neutral',
      title: s.moneyTitle,
      value: leaks > 0 ? s.tileLeaks(money(leaks)) : s.tileNeedsData,
      sub: leaks > 0 ? undefined : s.moneyEntryNone,
      a11y: leaks > 0 ? say(`${s.moneyTitle}: ${s.moneyEntry(money(leaks))}`) : undefined,
      to: '/money',
    });

    const hasWealth = st.assets.length > 0 || st.debts.length > 0 || st.accounts.length > 0;
    tiles.push({
      testID: 'home.wealth',
      icon: 'coins',
      tone: hasWealth ? 'brand' : 'neutral',
      // "(recorded)": only what the user entered, never a bank figure.
      title: hasWealth ? s.glanceNet : s.wealthTitle,
      value: hasWealth ? money(wealth(st).netMinor) : s.tileAddWealth,
      to: '/wealth',
    });

    if (Features.investing) {
      const rd = readiness(st);
      tiles.push({
        testID: 'home.invest',
        icon: 'chartUp',
        tone: 'brand',
        title: s.tileInvest,
        value: s.tileOf(rd.items.filter((i) => i.status === 'good').length, rd.items.length),
        to: '/invest',
      });
    }



    if (noBudgets) {
      tiles.push({ testID: 'dashboard.budgets', icon: 'hourglass', tone: 'brand', title: s.budgetsTitle, value: s.setBudgets, to: '/budgets' });
    }
  }

  if (!tiles.length) return null;
  return (
    <View testID="home.overview" style={{ gap: Space.md }}>
      <SectionHeader title={s.homeOverview} />
      {/* D-096: one grouped list (as iOS Settings and Health do), not a grid of boxes: same content, half the height, one container. */}
      <Card style={{ paddingVertical: Space.xs, gap: 0 }}>
        {tiles.map((t, i) => (
          <Tile key={t.testID} {...t} first={i === 0} />
        ))}
      </Card>
    </View>
  );
}

function Tile({ testID, icon, tone, title, value, sub, valueColor, a11y, to, first }: TileSpec & { first: boolean }) {
  const { s, p, say } = useUi();
  return (
    <PressScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? say(`${title}: ${value}${sub ? s.listSep + sub : ''}`)}
      onPress={() => {
        haptic.tap();
        router.push(to);
      }}
      scaleTo={0.98}
      style={{ flexDirection: 'row', alignItems: 'center', gap: Space.md, minHeight: 64, paddingVertical: Space.sm, borderTopWidth: first ? 0 : StyleSheet.hairlineWidth, borderTopColor: p.outline }}
    >
      <IconChip icon={icon} tone={tone} testID={`${testID}.chip`} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T variant="label" numberOfLines={1}>
          {title}
        </T>
        {sub ? (
          <T variant="small" color={p.textSubtle} numberOfLines={2}>
            {sub}
          </T>
        ) : null}
      </View>
      <T variant="label" color={valueColor ?? p.onSurface} testID={`${testID}.text`} numberOfLines={1} style={{ flexShrink: 1, textAlign: 'right' }}>
        {value}
      </T>
      <Icon name="forward" size={IconSize.sm} color={p.textSubtle} weight="regular" />
    </PressScale>
  );
}
