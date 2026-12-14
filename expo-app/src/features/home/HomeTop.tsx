import { router } from 'expo-router';
import { hasSpendableAccount, spendableBalance } from '../../domain/accounts';
import { useTrack } from '../../ui/useTrack';
import { Wallpaper } from '../../ui/heroBand';
import { Pressable, View } from 'react-native';
import { incomeTotal, isViewingCurrentMonth, monthRemaining, safeToSpend } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { AnimatedAmount, Icon, Row, runGuarded, ScreenHeader, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { TONE } from '../../ui/brandTone';
import { useTourTarget } from '../../ui/tour';
import { formatMonth } from '../../ui/format';
import { IconSize, Radii, Space, withAlpha, Fixed } from '../../ui/theme';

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
  // D-233/D-239: the big number is the money available to spend (cash + bank, as in the rich home); with no such account it is the month's remainder.
  const hasAccounts = hasSpendableAccount(st.accounts);
  const remaining = hasAccounts ? spendableBalance(st.accounts) : monthRemaining(st);
  const needsIncome = !safe && isViewingCurrentMonth(st) && incomeTotal(st) === 0;
  useTrack('daily_allowance_viewed', !!safe && isViewingCurrentMonth(st));
  const month = formatMonth(st.month, st.locale);
  const headlineRef = useTourTarget('headline');
  const eyeRef = useTourTarget('eye');

  // Privacy in public: mask every amount with one tap.
  const eye = (
    <Pressable
      ref={eyeRef}
      testID="dashboard.hideAmounts"
      accessibilityRole="switch"
      accessibilityState={{ checked: st.hideAmounts }}
      accessibilityLabel={s.hideAmounts}
      hitSlop={8}
      onPress={() => {
        haptic.tick();
        runGuarded(() => c.setHideAmounts(!st.hideAmounts), s.errGeneric);
      }}
      style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: Radii.pill, backgroundColor: withAlpha(Fixed.white, 0.14) }}
    >
      <Icon name={st.hideAmounts ? 'eyeOff' : 'eye'} size={IconSize.sm} weight="regular" color={p.onHero} />
    </Pressable>
  );

  // D-207: bank messages waiting for a tap — a quiet badge beside the eye, nothing at all when none wait.
  const waiting = st.pendingAuto.length;
  const pendingBadge =
    waiting > 0 ? (
      <Pressable
        testID="home.pending"
        accessibilityRole="button"
        accessibilityLabel={s.autoHomeRow(waiting)}
        hitSlop={8}
        onPress={() => router.push('/auto')}
        style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: Radii.pill, backgroundColor: withAlpha(Fixed.white, 0.14) }}
      >
        <Icon name="sparkle" size={IconSize.sm} weight="regular" color={p.onHero} />
        <View style={{ position: 'absolute', top: -4, end: -4, minWidth: 16, height: 16, paddingHorizontal: 4, borderRadius: 8, backgroundColor: p.heroAccent, alignItems: 'center', justifyContent: 'center' }}>
          <T variant="small" color={Fixed.onGold} style={{ fontSize: 10, lineHeight: 14 }}>{String(waiting)}</T>
        </View>
      </Pressable>
    ) : null;

  return (
    <View style={{ marginHorizontal: -Space.gutter, marginTop: -Space.gutter, marginBottom: 0, paddingHorizontal: Space.gutter, paddingTop: Space.gutter, paddingBottom: Space.lg, gap: Space.sm }}>
      <Wallpaper />
      <ScreenHeader
        title={s.appTitle}
        onHero
        hijri={false}
        action={
          // D-223: «ملفك» left the bar; its door is the person at the top of home, as in most money apps.
          <Pressable testID="home.profile" accessibilityRole="button" accessibilityLabel={s.navMore} hitSlop={8} onPress={() => router.push('/more')} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: Radii.pill, backgroundColor: withAlpha(Fixed.white, 0.14) }}>
            <Icon name="person" size={IconSize.md} weight="regular" color={p.onHero} />
          </Pressable>
        }
      />

      {/*
       * The headline answers the question people open the app with — "how
       * much can I spend today?" (D-051) — and it is the only large number on
       * the screen (D-064). Past months and a month with no income keep the
       * month's net flow as the headline, since a daily figure means nothing there.
       */}
      <View ref={headlineRef} collapsable={false} style={{ alignItems: 'center', gap: Space.xs }}>
        <Row gap={Space.sm}>
          <T variant="small" color={p.heroAccent}>
            {hasAccounts ? s.heroSpendable : s.heroLeft}
          </T>
          {eye}
          {pendingBadge}
        </Row>
        {safe ? (
          <View
            accessible
            accessibilityLabel={say(`${s.net}${s.listSep}${month}: ${money(remaining)}. ${s.todayAvailable}: ${money(safe.perDayMinor)}${s.listSep}${safe.untilPayday ? s.safeUntilPayday(safe.daysLeft) : s.safeUntilMonthEnd(safe.daysLeft)}`)}
            testID="summary.today"
            style={{ alignItems: 'center', gap: Space.xxs, alignSelf: 'stretch' }}
          >
            <AnimatedAmount minor={remaining} variant="hero" color={p.onHero} fit style={HEADLINE} />
            {/* The day's figure lives in the Today card (D-236); the hero only speaks when nothing is left to spend. */}
            {safe.perDayMinor <= 0 && (
              <T variant="small" center color={p.onHeroMuted} testID="summary.todayNote">
                {s.safeZero}
              </T>
            )}
          </View>
        ) : (
          <View accessible accessibilityLabel={say(`${s.net}${s.listSep}${month}: ${money(remaining)}. ${s.heroSumDef}`)} testID="summary.net" style={{ alignItems: 'center', gap: Space.xs, alignSelf: 'stretch' }}>
            <AnimatedAmount minor={remaining} variant="hero" color={p.onHero} fit style={HEADLINE} />
            <T variant="small" center color={p.onHeroMuted} testID={needsIncome ? 'home.incomeHint' : 'summary.definition'}>
              {needsIncome ? s.homeIncomeHint : s.heroSumDef}
            </T>
          </View>
        )}
        {/* F-21: the headline is checkable; «ملخصك» holds the rest of the month (D-116). */}
        <Row gap={Space.sm} style={{ justifyContent: 'center', marginTop: Space.xs }}>
          {needsIncome && <HeroLink label={s.addIncome} to="/income" testID="home.addIncome" strong />}
          {safe && !hasAccounts && <HeroLink label={s.whyLink} to="/why" testID="summary.why" />}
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
      style={{ flexDirection: 'row', alignItems: 'center', gap: Space.xs, borderRadius: Radii.pill, backgroundColor: strong ? Fixed.white : withAlpha(Fixed.white, 0.14), paddingHorizontal: Space.md, paddingVertical: strong ? Space.sm : Space.xs, minHeight: 32 }}
    >
      {strong && <Icon name="add" weight="regular" size={IconSize.xs} color={HERO_INK} />}
      <T variant={strong ? 'label' : 'small'} color={strong ? HERO_INK : p.onHero}>
        {label}
      </T>
      {!strong && <Icon name="forward" weight="regular" size={IconSize.xs} color={p.onHero} />}
    </Pressable>
  );
}

/** Ink on the white pill: the deep green of the wallpaper, readable in light and dark. */
const HERO_INK = TONE.deep;

/** D-087: the one number people open the app for, set larger than any other figure (shrinks to fit). */
const HEADLINE = { textAlign: 'center', fontSize: 40, lineHeight: 50, letterSpacing: -0.8 } as const;
