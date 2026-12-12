import { router } from 'expo-router';
import { useId, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { cycleEndDay, cycleStartDay } from '../../../core/cycle';
import { netBalance } from '../../../domain/accounts';
import { availableTotal, expenseTotal, incomeTotal, isViewingCurrentMonth, monthRemaining, safeToSpend, totalBudget, wealth } from '../../../state/selectors';
import { useAppState, useController, useUi } from '../../../ui/AppContext';
import { AnimatedAmount, Icon, Row, runGuarded, T } from '../../../ui/components';
import { haptic } from '../../../ui/feedback';
import type { IconName } from '../../../ui/icons';
import { formatDayShort } from '../../../ui/format';
import { Fixed, Fonts, IconSize, Radii, richColors, Space, withAlpha } from '../../../ui/theme';
import { WalletArt } from './WalletArt';

/** How far the two cards ride up into the green band. */
const OVERLAP = 56;
const CURVE = 36;

/** «66.7%»: one decimal, as in the mock-up; LRM keeps the sign after the digits in Arabic. */
export const pct1 = (x: number) => `‎${(Math.floor(Math.max(0, x) * 1000) / 10).toFixed(1)}%‎`;

/**
 * D-213: the owner's detailed home, colour for colour — a deep-green band with a
 * lighter swoosh, the title and tagline, the bell and the cycle's dates; the
 * budget ring, «المتبقي لك» and the wallet; two cards (total wealth, today's
 * allowance) riding up out of the band.
 */
export function RichHero() {
  const st = useAppState();
  const c = useController();
  const { s, p, money, say } = useUi();
  const k = richColors(p.dark);
  const insets = useSafeAreaInsets();
  const safe = safeToSpend(st);
  const remaining = monthRemaining(st);
  const spent = expenseTotal(st);
  const budget = totalBudget(st);
  const base = budget > 0 ? budget : availableTotal(st);
  const used = base > 0 ? spent / base : 0;
  const needsIncome = !safe && isViewingCurrentMonth(st) && incomeTotal(st) === 0;
  const w = wealth(st);
  const total = netBalance(st.accounts) + w.netMinor;
  const range = `${formatDayShort(cycleStartDay(st.month, st.cycleStart), st.locale)} – ${formatDayShort(cycleEndDay(st.month, st.cycleStart), st.locale)}`;
  const waiting = st.pendingAuto.length;

  return (
    <View>
      <View style={{ marginHorizontal: -Space.gutter, marginTop: -Space.gutter, paddingHorizontal: Space.gutter, paddingTop: insets.top + Space.md, paddingBottom: OVERLAP + Space.lg, gap: Space.lg }}>
        <Band top={k.heroTop} bottom={k.heroBottom} swoosh={k.swoosh} />

        {/* Title · dates · bell */}
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View accessibilityRole="header" style={{ gap: 2 }}>
            <Row gap={Space.sm}>
              <Icon name="bars" size={30} color={p.heroAccent} weight="duotone" />
              <T variant="headline" color={p.onHero} style={{ fontFamily: Fonts.bold, fontSize: 28, lineHeight: 38 }}>
                {s.appTitle}
              </T>
            </Row>
            <T variant="small" color={p.onHeroMuted}>
              {s.richTagline}
            </T>
          </View>
          <Row gap={Space.sm} style={{ borderRadius: Radii.pill, borderWidth: 1, borderColor: withAlpha(Fixed.white, 0.28), backgroundColor: withAlpha(Fixed.white, 0.06), paddingHorizontal: Space.md, paddingVertical: Space.xs, marginTop: Space.xs }} testID="rich.range">
            <Icon name="calendar" size={IconSize.sm} color={p.onHero} weight="regular" />
            <T variant="small" color={p.onHero}>
              {range}
            </T>
          </Row>
          <Pressable testID="home.pending" accessibilityRole="button" accessibilityLabel={waiting > 0 ? s.autoHomeRow(waiting) : s.richNotifications} hitSlop={8} onPress={() => router.push('/auto')} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20, backgroundColor: withAlpha(Fixed.white, 0.1), marginTop: Space.xxs }}>
            <Icon name="bell" size={IconSize.md} color={p.onHero} weight="regular" />
            {waiting > 0 && (
              <View style={{ position: 'absolute', top: -2, end: -2, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: p.dangerBar, alignItems: 'center', justifyContent: 'center' }}>
                <T variant="small" color={Fixed.white} style={{ fontSize: 11, lineHeight: 15 }}>
                  {String(waiting)}
                </T>
              </View>
            )}
          </Pressable>
        </Row>

        {/* Wallet · the number · ring */}
        <Row gap={Space.sm} style={{ alignItems: 'center' }} testID="rich.hero">
          <WalletArt size={84} />
          <View style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: Space.xs }}>
            <Row gap={Space.xs}>
              <View style={{ backgroundColor: k.goldPill, borderRadius: Radii.pill, paddingHorizontal: Space.lg, paddingVertical: 3 }}>
                <T variant="label" color={k.onGoldPill}>
                  {s.heroLeft}
                </T>
              </View>
              <Pressable
                testID="dashboard.hideAmounts"
                accessibilityRole="switch"
                accessibilityState={{ checked: st.hideAmounts }}
                accessibilityLabel={s.hideAmounts}
                hitSlop={10}
                onPress={() => {
                  haptic.tick();
                  runGuarded(() => c.setHideAmounts(!st.hideAmounts), s.errGeneric);
                }}
                style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon name={st.hideAmounts ? 'eyeOff' : 'eye'} size={IconSize.sm} weight="regular" color={p.onHeroMuted} />
              </Pressable>
            </Row>
            <View accessible accessibilityLabel={say(`${s.heroLeft}: ${money(remaining)}`)} testID="rich.left" style={{ alignSelf: 'stretch', alignItems: 'center' }}>
              <AnimatedAmount minor={remaining} variant="display" color={p.onHero} fit style={{ textAlign: 'center', fontFamily: Fonts.bold, fontSize: 30, lineHeight: 40 }} />
            </View>
            {safe ? (
              <View testID="rich.days" accessible accessibilityLabel={`${safe.untilPayday ? s.richLastsPayday : s.richLastsMonth} ${s.richDays(safe.daysLeft)}`}>
              <Row gap={Space.xs}>
                <Icon name="calendar" size={IconSize.sm} color={p.onHero} weight="regular" />
                <T variant="small" color={p.onHero} numberOfLines={2} style={{ fontSize: 12, lineHeight: 16, flexShrink: 1 }}>
                  {safe.untilPayday ? s.richLastsPayday : s.richLastsMonth}
                </T>
                <View style={{ backgroundColor: k.daysPill, borderRadius: Radii.pill, paddingHorizontal: Space.sm, paddingVertical: 1 }}>
                  <T variant="label" color={k.onDaysPill} style={{ fontSize: 13, lineHeight: 19 }}>
                    {s.richDays(safe.daysLeft)}
                  </T>
                </View>
              </Row>
              </View>
            ) : needsIncome ? (
              <Pressable accessibilityRole="link" onPress={() => router.push('/income')} testID="home.addIncome" style={{ backgroundColor: Fixed.white, borderRadius: Radii.pill, paddingHorizontal: Space.md, paddingVertical: Space.xs }}>
                <T variant="label" color={k.onDaysPill}>
                  {s.addIncome}
                </T>
              </Pressable>
            ) : null}
          </View>
          <View style={{ width: StyleSheet.hairlineWidth * 2, alignSelf: 'stretch', marginVertical: Space.md, backgroundColor: withAlpha(Fixed.white, 0.3) }} />
          <BudgetRing value={used} text={pct1(Math.min(used, 9.99))} caption={s.richOfBudget} from={k.ringFrom} to={k.ringTo} track={k.ringTrack} />
        </Row>
      </View>

      {/* The two cards riding up out of the band. */}
      <Row gap={Space.md} style={{ marginTop: -OVERLAP }}>
        <MiniCard icon="bars" iconSide="label" label={s.richWealth} value={money(total)} testID="rich.wealth" onPress={() => router.push('/wealth')} a11y={say(`${s.richWealth}: ${money(total)}`)} />
        <MiniCard icon="calendar" iconSide="far" label={s.richTodayShort} value={safe ? money(safe.perDayMinor) : '—'} testID="rich.today" onPress={() => router.push('/why')} a11y={safe ? say(`${s.todayAvailable}: ${money(safe.perDayMinor)}`) : s.richTodayShort} />
      </Row>
    </View>
  );
}

/** The green band: a vertical brand gradient, a lighter swoosh across the top corner, rounded bottom. */
function Band({ top, bottom, swoosh }: { top: string; bottom: string; swoosh: string }) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { backgroundColor: bottom, borderBottomLeftRadius: CURVE, borderBottomRightRadius: CURVE, overflow: 'hidden' }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width !== size.w || height !== size.h) setSize({ w: width, h: height });
      }}
    >
      {size.w > 0 && (
        <Svg width={size.w} height={size.h}>
          <Defs>
            <LinearGradient id={`b${id}`} x1="0" y1="0" x2="0" y2={size.h} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={top} />
              <Stop offset="1" stopColor={bottom} />
            </LinearGradient>
            <LinearGradient id={`s${id}`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={swoosh} stopOpacity={0.9} />
              <Stop offset="1" stopColor={swoosh} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={size.w} height={size.h} fill={`url(#b${id})`} />
          <Path d={`M${size.w * 0.45} 0 C ${size.w * 0.7} ${size.h * 0.12}, ${size.w * 0.85} ${size.h * 0.05}, ${size.w} ${size.h * 0.32} L ${size.w} 0 Z`} fill={`url(#s${id})`} />
          <Path d={`M0 ${size.h * 0.18} C ${size.w * 0.25} ${size.h * 0.05}, ${size.w * 0.3} ${size.h * 0.5}, 0 ${size.h * 0.62} Z`} fill={swoosh} opacity={0.25} />
        </Svg>
      )}
    </View>
  );
}

/** A soft white-to-mint card with a label, an icon and one figure. */
function MiniCard({ icon, iconSide, label, value, testID, onPress, a11y }: { icon: IconName; iconSide: 'label' | 'far'; label: string; value: string; testID: string; onPress: () => void; a11y: string }) {
  const { p } = useUi();
  const k = richColors(p.dark);
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} testID={testID} onPress={onPress} style={{ flex: 1, borderRadius: 22, borderWidth: 1, borderColor: k.cardBorder, overflow: 'hidden', shadowColor: Fixed.black, shadowOpacity: p.dark ? 0 : 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3, backgroundColor: k.cardTop }}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id={`m${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={k.cardTop} />
            <Stop offset="1" stopColor={k.cardBottom} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill={`url(#m${id})`} />
      </Svg>
      <Row gap={Space.sm} style={{ paddingHorizontal: Space.md, paddingVertical: Space.md, alignItems: 'center' }}>
        <View style={{ flex: 1, gap: 2, alignItems: 'center' }}>
          <Row gap={Space.xs}>
            {iconSide === 'label' && <Icon name={icon} size={IconSize.md} color={p.primary} weight="duotone" />}
            <T variant="small" color={p.onSurface}>
              {label}
            </T>
          </Row>
          <T variant="subtitle" numberOfLines={1} fit style={{ fontFamily: Fonts.bold, fontVariant: ['tabular-nums'] }}>
            {value}
          </T>
        </View>
        {iconSide === 'far' && <Icon name={icon} size={26} color={p.primary} weight="regular" />}
      </Row>
    </Pressable>
  );
}

/** The share of the budget spent: a light-to-deep green ring with a wallet and the percentage inside. */
function BudgetRing({ value, text, caption, from, to, track }: { value: number; text: string; caption: string; from: string; to: string; track: string }) {
  const { p } = useUi();
  const size = 100;
  const th = 9;
  const r = (size - th) / 2;
  const circ = 2 * Math.PI * r;
  const len = Math.min(1, Math.max(0, value)) * circ;
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${text} ${caption}`} testID="rich.ring" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id={`r${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={from} />
            <Stop offset="1" stopColor={to} />
          </LinearGradient>
        </Defs>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={th} fill="none" />
          {len > 0 && <Circle cx={size / 2} cy={size / 2} r={r} stroke={value > 1 ? p.dangerBar : `url(#r${id})`} strokeWidth={th} fill="none" strokeDasharray={`${len} ${circ}`} strokeLinecap="round" />}
        </G>
      </Svg>
      <Icon name="wallet" size={22} color={from} weight="duotone" />
      <T variant="subtitle" color={p.onHero} style={{ fontFamily: Fonts.bold, fontSize: 17, lineHeight: 22 }}>
        {text}
      </T>
      <T variant="small" color={p.onHeroMuted} style={{ fontSize: 11, lineHeight: 15 }}>
        {caption}
      </T>
    </View>
  );
}
