import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { availableTotal, expenseTotal, incomeTotal, isViewingCurrentMonth, monthRemaining, safeToSpend, totalBudget } from '../../../state/selectors';
import { useAppState, useController, useUi } from '../../../ui/AppContext';
import { AnimatedAmount, Card, Icon, Row, runGuarded, ScreenHeader, T, Wallpaper } from '../../../ui/components';
import { haptic } from '../../../ui/feedback';
import { formatPercent } from '../../../ui/format';
import { Fixed, IconSize, Radii, Space, withAlpha } from '../../../ui/theme';
import { WalletArt } from './WalletArt';

/** How far the day card rides up into the green band. */
const OVERLAP = 44;

/**
 * D-212 (trial, «الرئيسية المفصّلة»): the owner's mock-up — budget ring, the
 * number left this month and a wallet on the green band; a solid card under
 * it with today's allowance and how many days the money lasts.
 */
export function RichHero() {
  const st = useAppState();
  const c = useController();
  const { s, p, money, say } = useUi();
  const safe = safeToSpend(st);
  const remaining = monthRemaining(st);
  const spent = expenseTotal(st);
  const budget = totalBudget(st);
  const base = budget > 0 ? budget : availableTotal(st);
  const used = base > 0 ? Math.max(0, spent / base) : 0;
  const needsIncome = !safe && isViewingCurrentMonth(st) && incomeTotal(st) === 0;

  const pill = (icon: 'eye' | 'eyeOff' | 'sparkle', onPress: () => void, testID: string, label: string, badge?: number) => (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: Radii.pill, backgroundColor: withAlpha(Fixed.white, 0.14) }}
    >
      <Icon name={icon} size={IconSize.sm} weight="regular" color={p.onHero} />
      {badge ? (
        <View style={{ position: 'absolute', top: -4, end: -4, minWidth: 16, height: 16, paddingHorizontal: 4, borderRadius: 8, backgroundColor: p.heroAccent, alignItems: 'center', justifyContent: 'center' }}>
          <T variant="small" color={Fixed.onGold} style={{ fontSize: 10, lineHeight: 14 }}>
            {String(badge)}
          </T>
        </View>
      ) : null}
    </Pressable>
  );

  return (
    <View>
      <View style={{ marginHorizontal: -Space.gutter, marginTop: -Space.gutter, paddingHorizontal: Space.gutter, paddingTop: Space.gutter, paddingBottom: OVERLAP + Space.lg, gap: Space.md }}>
        <Wallpaper />
        <ScreenHeader title={s.appTitle} onHero hijri={false} />
        <T variant="small" color={p.onHeroMuted} style={{ marginTop: -Space.md }}>
          {s.richTagline}
        </T>

        <Row gap={Space.sm} style={{ alignItems: 'center' }} testID="rich.hero">
          <WalletArt size={96} />
          <View style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: Space.xs }}>
            <Row gap={Space.xs}>
              <View style={{ backgroundColor: p.heroAccent, borderRadius: Radii.pill, paddingHorizontal: Space.md, paddingVertical: 2 }}>
                <T variant="label" color={Fixed.onGold}>
                  {s.heroLeft}
                </T>
              </View>
              {pill(st.hideAmounts ? 'eyeOff' : 'eye', () => { haptic.tick(); runGuarded(() => c.setHideAmounts(!st.hideAmounts), s.errGeneric); }, 'dashboard.hideAmounts', s.hideAmounts)}
              {st.pendingAuto.length > 0 && pill('sparkle', () => router.push('/auto'), 'home.pending', s.autoHomeRow(st.pendingAuto.length), st.pendingAuto.length)}
            </Row>
            <View accessible accessibilityLabel={say(`${s.heroLeft}: ${money(remaining)}`)} testID="rich.left" style={{ alignSelf: 'stretch', alignItems: 'center' }}>
              <AnimatedAmount minor={remaining} variant="hero" color={p.onHero} fit style={{ textAlign: 'center', fontSize: 34, lineHeight: 44 }} />
            </View>
            {needsIncome && (
              <Pressable accessibilityRole="link" onPress={() => router.push('/income')} testID="home.addIncome" style={{ backgroundColor: Fixed.white, borderRadius: Radii.pill, paddingHorizontal: Space.md, paddingVertical: Space.xs }}>
                <T variant="label" color={Fixed.onGold}>
                  {s.addIncome}
                </T>
              </Pressable>
            )}
          </View>
          {base > 0 && <BudgetRing value={used} text={formatPercent(Math.min(used, 9.99))} caption={s.richOfBudget} />}
        </Row>
      </View>

      {safe && (
        <Card testID="rich.day" style={{ marginTop: -OVERLAP, paddingVertical: Space.md }}>
          <Row style={{ alignItems: 'stretch' }} gap={0}>
            <DayCell icon="calendar" label={s.todayAvailable} value={money(safe.perDayMinor)} testID="rich.today" a11y={say(`${s.todayAvailable}: ${money(safe.perDayMinor)}`)} />
            <View style={{ width: 1, backgroundColor: p.outline, marginVertical: Space.xs }} />
            <DayCell
              icon="hourglass"
              label={safe.untilPayday ? s.richLastsPayday : s.richLastsMonth}
              value={s.richDays(safe.daysLeft)}
              valueColor={p.primary}
              testID="rich.days"
              a11y={`${safe.untilPayday ? s.richLastsPayday : s.richLastsMonth}: ${s.richDays(safe.daysLeft)}`}
            />
          </Row>
          <Pressable accessibilityRole="link" onPress={() => router.push('/why')} testID="summary.why" hitSlop={8} style={{ alignSelf: 'center' }}>
            <T variant="small" color={p.primary}>
              {s.whyLink}
            </T>
          </Pressable>
        </Card>
      )}
    </View>
  );
}

function DayCell({ icon, label, value, valueColor, testID, a11y }: { icon: 'calendar' | 'hourglass'; label: string; value: string; valueColor?: string; testID: string; a11y: string }) {
  const { p } = useUi();
  return (
    <View accessible accessibilityLabel={a11y} testID={testID} style={{ flex: 1, alignItems: 'center', gap: Space.xxs, paddingHorizontal: Space.xs }}>
      <Row gap={Space.xs}>
        <Icon name={icon} size={IconSize.sm} color={p.onSurfaceMuted} weight="regular" />
        <T variant="small" muted numberOfLines={1}>
          {label}
        </T>
      </Row>
      <T variant="title" color={valueColor} style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </T>
    </View>
  );
}

/** The share of the budget spent, as a gold ring on the green band (text inside; never colour alone). */
function BudgetRing({ value, text, caption }: { value: number; text: string; caption: string }) {
  const { p } = useUi();
  const size = 88;
  const th = 7;
  const r = (size - th) / 2;
  const circ = 2 * Math.PI * r;
  const len = Math.min(1, value) * circ;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${text} ${caption}`} testID="rich.ring" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={withAlpha(Fixed.white, 0.18)} strokeWidth={th} fill="none" />
          {len > 0 && <Circle cx={size / 2} cy={size / 2} r={r} stroke={value > 1 ? p.dangerBar : p.heroAccent} strokeWidth={th} fill="none" strokeDasharray={`${len} ${circ}`} strokeLinecap="round" />}
        </G>
      </Svg>
      <T variant="subtitle" color={p.onHero}>
        {text}
      </T>
      <T variant="small" color={p.onHeroMuted} style={{ fontSize: 11, lineHeight: 15 }}>
        {caption}
      </T>
    </View>
  );
}
