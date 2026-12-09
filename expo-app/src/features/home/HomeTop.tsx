import { router } from 'expo-router';
import { useTrack } from '../../ui/useTrack';
import { Wallpaper } from '../../ui/heroBand';
import { Pressable, View } from 'react-native';
import { expenseTotal, incomeTotal, isViewingCurrentMonth, monthRemaining, safeToSpend } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { AnimatedAmount, Icon, Row, runGuarded, ScreenHeader, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { formatMonth } from '../../ui/format';
import { heroGlowText } from '../../ui/glass';
import { IconSize, Radii, Space, withAlpha } from '../../ui/theme';

/**
 * Home header v3 (D-084), after the layout of the best banking apps: no boxed
 * hero. The day's number stands large and centred on a deep-green wallpaper;
 * since D-116 nothing overlaps its edge — logging and the latest records
 * follow on the plain canvas, and the month's figures live in «ملخصك».
 */
export function HomeTop() {
  const st = useAppState();
  const c = useController();
  const { s, p, money, say } = useUi();
  const safe = safeToSpend(st);
  const remaining = monthRemaining(st);
  // D-146: the headline says what it is made of, so its value can be checked at a glance.
  const income = incomeTotal(st);
  const carried = st.carryOverMinor;
  const spentNow = expenseTotal(st);
  const breakdown = `${s.income} ${money(income)}${carried > 0 ? ` · ${s.carriedShort} ${money(carried)}` : ''} · ${s.monthSpent} ${money(spentNow)}`;
  // No income yet this month: the day's figure cannot exist, so the one thing to do is say so and offer it.
  const needsIncome = !safe && isViewingCurrentMonth(st) && incomeTotal(st) === 0;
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
    <View style={{ marginHorizontal: -Space.gutter, marginTop: -Space.gutter, marginBottom: 0, paddingHorizontal: Space.gutter, paddingTop: Space.gutter, paddingBottom: Space.xl, gap: Space.lg }}>
      <Wallpaper />
      <ScreenHeader title={s.appTitle} onHero hijri={false} />

      {/*
       * The headline answers the question people open the app with — "how
       * much can I spend today?" (D-051) — and it is the only large number on
       * the screen (D-064). Past months and a month with no income keep the
       * month's net flow as the headline, since a daily figure means nothing there.
       */}
      <View style={{ alignItems: 'center', gap: Space.sm }}>
        <Row gap={Space.sm}>
          <T variant="label" color={p.heroAccent}>
            {s.heroLeft}
          </T>
          {eye}
        </Row>
        {safe ? (
          <View
            accessible
            accessibilityLabel={say(`${s.net}${s.listSep}${month}: ${money(remaining)}. ${s.todayAvailable}: ${money(safe.perDayMinor)}${s.listSep}${safe.untilPayday ? s.safeUntilPayday(safe.daysLeft) : s.safeUntilMonthEnd(safe.daysLeft)}`)}
            testID="summary.today"
            style={{ alignItems: 'center', gap: Space.xs, alignSelf: 'stretch' }}
          >
            <AnimatedAmount minor={remaining} variant="hero" color={p.onHero} fit style={[HEADLINE, heroGlowText(p)]} />
            <T variant="small" center color={p.onHeroMuted} testID="summary.breakdown">
              {breakdown}
            </T>
            <T variant="small" center color={p.onHeroMuted} testID="summary.todayNote">
              {safe.perDayMinor > 0 ? `${s.todayAvailable}: ${money(safe.perDayMinor)} · ${safe.untilPayday ? s.safeUntilPayday(safe.daysLeft) : s.safeUntilMonthEnd(safe.daysLeft)}` : s.safeZero}
            </T>
          </View>
        ) : (
          <View accessible accessibilityLabel={say(`${s.net}${s.listSep}${month}: ${money(remaining)}. ${breakdown}`)} testID="summary.net" style={{ alignItems: 'center', gap: Space.xs, alignSelf: 'stretch' }}>
            <AnimatedAmount minor={remaining} variant="hero" color={p.onHero} fit style={[HEADLINE, heroGlowText(p)]} />
            <T variant="small" center color={p.onHeroMuted} testID={needsIncome ? 'home.incomeHint' : 'summary.definition'}>
              {needsIncome ? s.homeIncomeHint : breakdown}
            </T>
          </View>
        )}
        {/* F-21: the headline is checkable; «ملخصك» holds the rest of the month (D-116). */}
        <Row gap={Space.sm} style={{ justifyContent: 'center' }}>
          {needsIncome && <HeroLink label={s.addIncome} to="/income" testID="home.addIncome" strong />}
          {safe && <HeroLink label={s.whyLink} to="/why" testID="summary.why" />}
          <HeroLink label={s.summaryTitle} to="/summary" testID="home.summary" />
        </Row>
      </View>

    </View>
  );
}

/** A small pill link on the green header. */
function HeroLink({ label, to, testID, strong = false }: { label: string; to: '/why' | '/summary' | '/income'; testID: string; strong?: boolean }) {
  const { p } = useUi();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push(to)}
      hitSlop={Space.sm}
      testID={testID}
      style={{ flexDirection: 'row', alignItems: 'center', gap: Space.xs, borderRadius: Radii.pill, backgroundColor: strong ? '#FFFFFF' : withAlpha('#FFFFFF', 0.14), paddingHorizontal: Space.md, paddingVertical: strong ? Space.sm : Space.xs }}
    >
      {strong && <Icon name="add" weight="regular" size={IconSize.xs} color={HERO_INK} />}
      <T variant="label" color={strong ? HERO_INK : p.onHero}>
        {label}
      </T>
      {!strong && <Icon name="forward" weight="regular" size={IconSize.xs} color={p.onHero} />}
    </Pressable>
  );
}

/** Ink on the white pill: the deep green of the wallpaper, readable in light and dark. */
const HERO_INK = '#0F4D3A';

/** D-087: the one number people open the app for, set larger than any other figure (shrinks to fit). */
const HEADLINE = { textAlign: 'center', fontSize: 44, lineHeight: 58, letterSpacing: -0.8 } as const;
