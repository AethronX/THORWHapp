import { router } from 'expo-router';
import { useTrack } from '../../ui/useTrack';
import { FADE, Wallpaper } from '../../ui/heroBand';
import { Pressable, View } from 'react-native';
import { isViewingCurrentMonth, netCashFlow, safeToSpend } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { AnimatedAmount, Icon, Row, runGuarded, ScreenHeader, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { formatMonth } from '../../ui/format';
import { heroGlowText } from '../../ui/glass';
import { IconSize, Radii, Space, withAlpha } from '../../ui/theme';

/**
 * Home header v3 (D-084), after the layout of the best banking apps: no boxed
 * hero. The month's number stands large and centred on a deep-green wallpaper
 * that fades into the canvas, with round actions under it; the month's
 * figures and the latest records follow in plain cards.
 */
export function HomeTop() {
  const st = useAppState();
  const c = useController();
  const { s, p, money, say } = useUi();
  const net = netCashFlow(st);
  const safe = safeToSpend(st);
  useTrack('daily_allowance_viewed', !!safe && isViewingCurrentMonth(st));
  const month = formatMonth(st.month, st.locale);

  // Privacy in public: mask every amount with one tap.
  const eye = (
    <Pressable
      testID="dashboard.hideAmounts"
      accessibilityRole="switch"
      accessibilityState={{ checked: st.hideAmounts }}
      accessibilityLabel={s.hideAmounts}
      hitSlop={8}
      onPress={() => {
        haptic.tick();
        runGuarded(() => c.setHideAmounts(!st.hideAmounts), s.errGeneric);
      }}
      style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: Radii.pill, backgroundColor: withAlpha('#FFFFFF', 0.14) }}
    >
      <Icon name={st.hideAmounts ? 'eyeOff' : 'eye'} size={IconSize.md} weight="regular" color={p.onHero} />
    </Pressable>
  );

  return (
    <View style={{ marginHorizontal: -Space.gutter, marginTop: -Space.gutter, marginBottom: -FADE + Space.sm, paddingHorizontal: Space.gutter, paddingTop: Space.gutter, paddingBottom: FADE, gap: Space.lg }}>
      <Wallpaper />
      <ScreenHeader title={s.appTitle} onHero />

      {/*
       * The headline answers the question people open the app with — "how
       * much can I spend today?" (D-051) — and it is the only large number on
       * the screen (D-064). Past months and a month with no income keep the
       * month's net flow as the headline, since a daily figure means nothing there.
       */}
      <View style={{ alignItems: 'center', gap: Space.sm }}>
        <Row gap={Space.sm}>
          <T variant="label" color={p.heroAccent}>
            {safe ? s.todayAvailable : `${s.net} · ${month}`}
          </T>
          {eye}
        </Row>
        {safe ? (
          <View
            accessible
            accessibilityLabel={say(`${s.todayAvailable}: ${money(safe.perDayMinor)}${s.listSep}${safe.untilPayday ? s.safeUntilPayday(safe.daysLeft) : s.safeUntilMonthEnd(safe.daysLeft)}`)}
            testID="summary.today"
            style={{ alignItems: 'center', gap: Space.xs, alignSelf: 'stretch' }}
          >
            <AnimatedAmount minor={safe.perDayMinor} variant="hero" color={p.onHero} fit style={[HEADLINE, heroGlowText(p)]} />
            <T variant="small" center color={p.onHeroMuted} testID="summary.todayNote">
              {safe.perDayMinor > 0 ? (safe.untilPayday ? s.safeUntilPayday(safe.daysLeft) : s.safeUntilMonthEnd(safe.daysLeft)) : s.safeZero}
            </T>
          </View>
        ) : (
          <View accessible accessibilityLabel={say(`${s.net}${s.listSep}${month}: ${money(net)}. ${s.netDefinition}`)} testID="summary.net" style={{ alignItems: 'center', gap: Space.xs, alignSelf: 'stretch' }}>
            <AnimatedAmount minor={net} variant="hero" color={p.onHero} fit style={[HEADLINE, heroGlowText(p)]} />
            <T variant="small" center color={p.onHeroMuted} testID="summary.definition">
              {s.netDefinition}
            </T>
          </View>
        )}
        {/* F-21: the headline is checkable — one tap shows every line behind it. */}
        {safe && (
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push('/why')}
            hitSlop={Space.sm}
            testID="summary.why"
            style={{ flexDirection: 'row', alignItems: 'center', gap: Space.xs, borderRadius: Radii.pill, backgroundColor: withAlpha('#FFFFFF', 0.14), paddingHorizontal: Space.md, paddingVertical: Space.xs }}
          >
            <T variant="label" color={p.onHero}>
              {s.whyLink}
            </T>
            <Icon name="forward" weight="regular" size={IconSize.xs} color={p.onHero} />
          </Pressable>
        )}
      </View>

    </View>
  );
}

/** D-087: the one number people open the app for, set larger than any other figure (shrinks to fit). */
const HEADLINE = { textAlign: 'center', fontSize: 44, lineHeight: 58, letterSpacing: -0.8 } as const;
