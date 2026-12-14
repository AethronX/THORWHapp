import { router } from 'expo-router';
import { isShown } from '../../../domain/homeLayout';
import { useId, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { netBalance } from '../../../domain/accounts';
import { expenseTotal, incomeTotal, isViewingCurrentMonth, monthRemaining, monthSpendStats, safeToSpend, wealth } from '../../../state/selectors';
import { useAppState, useController, useUi } from '../../../ui/AppContext';
import { AnimatedAmount, Icon, Row, runGuarded, T } from '../../../ui/components';
import { haptic } from '../../../ui/feedback';
import { useTourTarget } from '../../../ui/tour';
import type { IconName } from '../../../ui/icons';
import { Fixed, Fonts, IconSize, Radii, richColors, Space, withAlpha } from '../../../ui/theme';
import { pct1 } from '../../../ui/premium';

/** How far the two cards ride up into the green band. */
const OVERLAP = 56;
const CURVE = 36;

/** «66.7%» (D-213); it lives with the shared premium blocks now (D-216). */
export { pct1 };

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
  const needsIncome = !safe && isViewingCurrentMonth(st) && incomeTotal(st) === 0;
  const w = wealth(st);
  const headlineRef = useTourTarget('headline');
  const eyeRef = useTourTarget('eye');
  const hasWorth = st.accounts.length > 0 || st.assets.length > 0 || st.debts.length > 0;
  const headline = hasWorth ? w.netMinor : remaining;
  const inAccounts = netBalance(st.accounts);
  const waiting = st.pendingAuto.length;
  const stats = monthSpendStats(st);
  // D-232: the two cards riding up out of the band, and the small secondary lines, can be turned off.
  const showCards = isShown(st.homeLayout, 'heroCards');
  const compact = st.homeLayout.compact;

  return (
    <View>
      <View style={{ marginHorizontal: -Space.gutter, marginTop: -Space.gutter, paddingHorizontal: Space.gutter, paddingTop: insets.top + Space.md, paddingBottom: (showCards ? OVERLAP : 0) + Space.lg, gap: Space.lg }}>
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
          </View>
          <Pressable testID="home.profile" accessibilityRole="button" accessibilityLabel={s.navMore} hitSlop={8} onPress={() => router.push('/more')} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20, backgroundColor: withAlpha(Fixed.white, 0.1), marginTop: Space.xxs }}>
            <Icon name="person" size={IconSize.md} color={p.onHero} weight="regular" />
          </Pressable>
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

        {/*
          D-223 (master brief): the dashboard leads with net worth — what you own minus what you owe, accounts
          included — then the money in your accounts and what is left of the budget. Someone with nothing
          recorded yet sees what is left this month instead of a zero.
        */}
        <View style={{ alignItems: 'center', gap: Space.xs }} testID="rich.hero">
          <Row gap={Space.xs}>
            <T variant="label" color={p.onHeroMuted}>
              {hasWorth ? s.wealthTitle : s.heroLeft}
            </T>
            <Pressable
              ref={eyeRef}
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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={say(`${hasWorth ? s.wealthTitle : s.heroLeft}: ${money(headline)}`)}
            testID={hasWorth ? 'rich.net' : 'rich.left'}
            onPress={() => router.push(hasWorth ? '/wealth' : '/why')}
            style={{ alignSelf: 'stretch', alignItems: 'center' }}
          >
            <AnimatedAmount minor={headline} variant="display" color={p.onHero} fit style={{ textAlign: 'center', fontFamily: Fonts.bold, fontSize: 34, lineHeight: 44 }} />
          </Pressable>
          {hasWorth && !compact ? (
            // D-224: two whole halves that wrap as units, never mid-phrase.
            <View testID="rich.equation" accessible accessibilityLabel={say(`${s.assetsTitle} ${money(w.assetsMinor)}. ${s.debtsTitle} ${money(w.debtsMinor)}`)} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: Space.md, rowGap: 2 }}>
              <T variant="small" color={p.onHeroMuted} numberOfLines={1}>
                {`${s.assetsTitle} ${money(w.assetsMinor)}`}
              </T>
              <T variant="small" color={p.onHeroMuted} numberOfLines={1}>
                {`${s.debtsTitle} ${money(w.debtsMinor)}`}
              </T>
            </View>
          ) : needsIncome ? (
            <Pressable accessibilityRole="link" onPress={() => router.push('/income')} testID="home.addIncome" style={{ backgroundColor: Fixed.white, borderRadius: Radii.pill, paddingHorizontal: Space.md, paddingVertical: Space.xs }}>
              <T variant="label" color={k.onDaysPill}>
                {s.addIncome}
              </T>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Money in accounts, and what is left of the budget, riding up out of the band. */}
      {showCards && (
      <Row gap={Space.md} style={{ marginTop: -OVERLAP }}>
        {st.accounts.length > 0 ? (
          <MiniCard compact={compact} icon="wallet" label={s.navAccounts} value={money(inAccounts)} sub={s.richAccountsIn(st.accounts.length)} testID="rich.accounts" onPress={() => router.push('/accounts')} a11y={say(`${s.navAccounts}: ${money(inAccounts)}. ${s.richAccountsIn(st.accounts.length)}`)} />
        ) : (
          // D-226: «تقدر تصرف اليوم» has its own card below now, so this one shows the month's spending and its daily average.
          <MiniCard compact={compact} icon="expense" label={s.richSpent} value={money(expenseTotal(st))} sub={stats ? `${s.statsPerDay} ${money(stats.perDayMinor)}` : ' '} testID="rich.monthSpent" onPress={() => router.push('/analytics')} a11y={say(`${s.richSpent}: ${money(expenseTotal(st))}${stats ? `. ${s.statsPerDay} ${money(stats.perDayMinor)}` : ''}`)} />
        )}
        {/*
          D-224: what is left of this month's money (income − spending), named apart from the budget's
          «المتبقي من ميزانيتك» so the two figures never read as one. The tour's «your number» step points here.
        */}
        <View ref={headlineRef} collapsable={false} style={{ flex: 1 }}>
          {hasWorth ? (
            <MiniCard
              compact={compact}
              icon="hourglass"
              label={s.richMonthLeft}
              value={money(remaining)}
              sub={safe ? s.richDaysLeft(safe.daysLeft) : ' '}
              negative={remaining < 0}
              testID="rich.budgetLeft"
              onPress={() => router.push('/why')}
              a11y={say(`${s.richMonthLeft}: ${money(remaining)}${safe ? `. ${s.richDaysLeft(safe.daysLeft)}` : ''}`)}
            />
          ) : (
            // D-226 hierarchy: the headline already says what is left this month, so this card says what came in.
            <MiniCard
              compact={compact}
              icon="download"
              label={s.richIncome}
              value={money(incomeTotal(st))}
              sub={safe ? s.richDaysLeft(safe.daysLeft) : ' '}
              testID="rich.monthIncome"
              onPress={() => router.push('/income')}
              a11y={say(`${s.richIncome}: ${money(incomeTotal(st))}`)}
            />
          )}
        </View>
      </Row>
      )}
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

/** A soft white-to-mint card with a label, an icon, one figure and one quiet line under it (D-224: always two lines, so the pair stays level). */
function MiniCard({ compact = false, icon, label, value, sub, negative, testID, onPress, a11y }: { compact?: boolean; icon: IconName; label: string; value: string; sub: string; negative?: boolean; testID: string; onPress: () => void; a11y: string }) {
  const { p } = useUi();
  const k = richColors(p.dark);
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} testID={testID} onPress={onPress} style={{ flex: 1, alignSelf: 'stretch', borderRadius: 22, borderWidth: 1, borderColor: k.cardBorder, overflow: 'hidden', shadowColor: Fixed.black, shadowOpacity: p.dark ? 0 : 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3, backgroundColor: k.cardTop }}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id={`m${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={k.cardTop} />
            <Stop offset="1" stopColor={k.cardBottom} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill={`url(#m${id})`} />
      </Svg>
      <View style={{ paddingHorizontal: Space.md, paddingVertical: Space.md, gap: 2, alignItems: 'center' }}>
        <Row gap={Space.xs}>
          <Icon name={icon} size={IconSize.sm} color={p.primary} weight="duotone" />
          <T variant="small" color={p.onSurfaceMuted} numberOfLines={1}>
            {label}
          </T>
        </Row>
        <T variant="subtitle" numberOfLines={1} fit color={negative ? p.negative : undefined} style={{ fontFamily: Fonts.bold, fontVariant: ['tabular-nums'] }}>
          {value}
        </T>
        {!compact && (
          <T variant="small" muted numberOfLines={1}>
            {sub}
          </T>
        )}
      </View>
    </Pressable>
  );
}
