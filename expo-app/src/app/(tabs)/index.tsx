import { router } from 'expo-router';
import { useTrack } from '../../ui/useTrack';
import { ReactNode, useId, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { dayToDate } from '../../core/dates';
import { FEED_TOPICS, type FeedTopic, interest } from '../../domain/feed';
import type { Insight } from '../../domain/insights';
import { spendUsage } from '../../domain/models';
import { recordingStreak } from '../../domain/persona';
import { principleScore } from '../../domain/principles';
import { askSuggestions } from '../../state/assistant';
import { type FeedItem, personalFeed } from '../../state/feed';
import {
  expenseTotal,
  guidance,
  health,
  incomeTotal,
  availableTotal,
  monthRemaining,
  insights,
  isViewingCurrentMonth,
  freedom,
  lastSevenDays,
  moneyMachine,
  netCashFlow,
  persona,
  principles,
  readiness,
  recentSpending,
  safeToSpend,
  shortcutCategories,
  spends,
  upcoming,
  type UpcomingPayment,
  wealth,
  weeklyReviewDue,
} from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { WeekBars } from '../../ui/charts';
import { AnimatedAmount, Button, Card, type ChipTone, Icon, IconChip, IconName, LabeledProgress, ProgressBar, READABLE_WIDTH, Row, runGuarded, Screen, ScreenHeader, SectionHeader, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { bidiIsolate, categoryIcon, categoryLabel, formatDayShort, formatMonth } from '../../ui/format';
import { NextStepCard } from '../../ui/Guidance';
import { PressScale } from '../../ui/motion';
import { heroGlowText, useGlassCard } from '../../ui/glass';
import { categoryTone, IconSize, MIN_TAP, Radii, Space, withAlpha } from '../../ui/theme';

/*
 * Home v2 (D-064). One question per band, in the order people ask them:
 *   1. How much can I spend today?          → the hero: ONE large number.
 *   2. What do I want to know?              → a search-style Ask bar.
 *   3. What should I do now?                → the next step (one decision).
 *   4. Log it                               → round one-tap shortcuts.
 *   5. What is coming that matters to me?   → «For you», a swipeable row.
 *   6. Where do I stand overall?            → a grid of short tiles.
 * The previous home stacked thirteen cards of equal weight; six separate
 * "status" cards are now one grid of tiles, each a label, a short value and
 * one tap to its screen.
 */
export default function Dashboard() {
  const st = useAppState();
  const c = useController();
  const { s, p, money } = useUi();
  const current = isViewingCurrentMonth(st);
  // Next step first; alerts below skip whatever the top step already says.
  const [copying, setCopying] = useState(false);
  const steps = guidance(st, { emergency: s.emergencyGoalName, season: s.seasonGoalName });
  const top = steps[0];
  const sameAsTop = (i: Insight) =>
    !!top &&
    ((top.kind === 'addIncome' && i.kind === 'noIncome') ||
      (top.kind === 'overspending' && i.kind === 'negativeCashFlow') ||
      (top.kind === 'overBudget' && i.kind === 'overBudget' && i.categoryId === top.categoryId) ||
      (top.kind === 'goalAtRisk' && i.kind === 'goalAtRisk' && i.goal?.id === top.goal.id));
  const list = insights(st).filter((i) => !sameAsTop(i));
  const budgeted = spends(st).filter((x) => x.limitMinor != null);

  const insightText = (i: Insight): string => {
    const amount = money(i.amountMinor ?? 0);
    const cat = i.categoryId != null ? st.categoriesById.get(i.categoryId) : undefined;
    const catName = cat ? categoryLabel(cat, s) : '';
    switch (i.kind) {
      case 'noIncome':
        return s.insightNoIncome;
      case 'negativeCashFlow':
        return s.insightNegativeCashFlow(amount);
      case 'overBudget':
        return s.insightOverBudget(catName, amount);
      case 'nearBudget':
        return s.insightNearBudget(catName, amount);
      case 'goalAtRisk':
        return s.insightGoalAtRisk(i.goal!.name, money(i.requiredMonthlyMinor ?? 0));
      case 'goalOverdue':
        return s.insightGoalOverdue(i.goal!.name, amount);
    }
  };
  const insightIcon = (i: Insight): [IconName, string] => (i.severity === 'critical' ? ['error', p.negative] : i.severity === 'warning' ? ['warning', p.warning] : ['info', p.primary]);

  return (
    <View style={{ flex: 1 }}>
      <Screen testID="dashboard">
        <HomeTop />
        <MonthCard />
        {/* Logging is the daily job: one tap sits right under the month, not below the fold. */}
        {current && <QuickBar />}
        {current && weeklyReviewDue(st) && <WeeklyReviewCard />}

        {/* One decision before any list: the step comes first, the tools after (D-051). */}
        <NextStepCard items={steps} />

        {/* The next step already says "add income" — keep this card only for its "copy last month" shortcut. */}
        {st.incomes.length === 0 && (st.previousMonthHasIncome || top?.kind !== 'addIncome') && (
          <Section title={s.income}>
            <T testID="dashboard.incomePrompt">{st.previousMonthHasIncome && isViewingCurrentMonth(st) ? s.newMonthIncome : s.noIncomeYet}</T>
            <Row style={{ flexWrap: 'wrap' }}>
              {st.previousMonthHasIncome && (
                <Button
                  kind="tonal"
                  label={s.copyLastMonthIncome}
                  disabled={copying}
                  onPress={async () => {
                    setCopying(true);
                    await runGuarded(c.copyIncomeFromPreviousMonth, s.errGeneric);
                    setCopying(false);
                  }}
                  testID="dashboard.copyIncome"
                />
              )}
              <Button kind="outlined" label={s.addIncome} onPress={() => router.push('/income')} testID="dashboard.addIncome" />
            </Row>
          </Section>
        )}

        <RecentCard />
        {current && <AskBar />}
        {current && <ForYou />}

        {/* Alerts only when there is one: an "all good" card is a card to scroll past. */}
        {list.length > 0 && (
          <Section title={s.insightsTitle} testID="insights">
            {list.slice(0, 4).map((i, idx) => {
              const [icon, color] = insightIcon(i);
              return (
                <Row key={idx} style={{ alignItems: 'flex-start' }}>
                  <Icon name={icon} color={color} />
                  <View style={{ flex: 1 }}>
                    <T testID={`insight.${i.kind}`}>{insightText(i)}</T>
                  </View>
                </Row>
              );
            })}
          </Section>
        )}

        {budgeted.length > 0 && (
          <Section title={s.budgetsTitle} action={<Button size="sm" kind="text" label={s.seeAll} onPress={() => router.push('/budgets')} testID="dashboard.budgets" />}>
            {budgeted.map((x) => (
              <LabeledProgress
                key={x.category.id}
                budget
                value={spendUsage(x) ?? 0}
                label={categoryLabel(x.category, s)}
                trailing={x.spentMinor > x.limitMinor! ? s.overBy(money(x.spentMinor - x.limitMinor!)) : s.budgetUsage(money(x.spentMinor), money(x.limitMinor!))}
              />
            ))}
          </Section>
        )}

        {current && <WeekCard />}

        <Overview noBudgets={budgeted.length === 0} />
      </Screen>
    </View>
  );
}

// -- section ------------------------------------------------------------------

/**
 * One named block below the fold (home plan H3): the heading on the canvas,
 * the content in one standard card. Every block reads the same way, so the
 * eye learns the rhythm once.
 */
function Section({ title, action, testID, children }: { title: string; action?: ReactNode; testID?: string; children: ReactNode }) {
  return (
    <View testID={testID} style={{ gap: Space.md }}>
      <SectionHeader title={title} action={action} />
      <Card>{children}</Card>
    </View>
  );
}

// -- hero ---------------------------------------------------------------------

/**
 * Home header v3 (D-084), after the layout of the best banking apps: no boxed
 * hero. The month's number stands large and centred on a deep-green wallpaper
 * that fades into the canvas, with round actions under it; the month's
 * figures and the latest records follow in plain cards.
 */
function HomeTop() {
  const st = useAppState();
  const c = useController();
  const { s, p, money, say } = useUi();
  const net = netCashFlow(st);
  const safe = safeToSpend(st);
  useTrack('daily_allowance_viewed', !!safe && isViewingCurrentMonth(st));
  const month = formatMonth(st.month, st.locale);
  const current = isViewingCurrentMonth(st);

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
          <T variant="label" color={p.onHeroMuted}>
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
            <AnimatedAmount minor={safe.perDayMinor} variant="hero" color={p.onHero} fit style={[{ textAlign: 'center' }, heroGlowText(p)]} />
            <T variant="small" center color={p.onHeroMuted} testID="summary.todayNote">
              {safe.perDayMinor > 0 ? (safe.untilPayday ? s.safeUntilPayday(safe.daysLeft) : s.safeUntilMonthEnd(safe.daysLeft)) : s.safeZero}
            </T>
          </View>
        ) : (
          <View accessible accessibilityLabel={say(`${s.net}${s.listSep}${month}: ${money(net)}. ${s.netDefinition}`)} testID="summary.net" style={{ alignItems: 'center', gap: Space.xs, alignSelf: 'stretch' }}>
            <AnimatedAmount minor={net} variant="hero" color={p.onHero} fit style={[{ textAlign: 'center' }, heroGlowText(p)]} />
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

      {current && <Actions />}
    </View>
  );
}

/**
 * Height of the wallpaper's melt into the canvas; it lies below every word of
 * the header, and the month card rides up over it (layered, as wallet apps do),
 * so the green costs no extra height and quick logging stays on the first screen.
 */
const FADE = 96;

/** The deep-green wallpaper behind the header: brand green with a soft gold and teal light, fading into the canvas. */
function Wallpaper() {
  const { p } = useUi();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        if (w !== size.w || h !== size.h) setSize({ w, h });
      }}
    >
      {size.w > 0 && (
        <Svg width={size.w} height={size.h}>
          <Defs>
            <LinearGradient id={`base${id}`} x1="0" y1="0" x2="0" y2={size.h} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={p.hero} />
              <Stop offset="1" stopColor={p.hero} />
            </LinearGradient>
            <RadialGradient id={`gold${id}`} cx={size.w * 0.85} cy={size.h * 0.12} r={size.w * 0.7} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={p.brandGold} stopOpacity={p.dark ? 0.22 : 0.32} />
              <Stop offset="1" stopColor={p.brandGold} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={`teal${id}`} cx={size.w * 0.05} cy={size.h * 0.55} r={size.w * 0.75} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#2FA383" stopOpacity={p.dark ? 0.25 : 0.4} />
              <Stop offset="1" stopColor="#2FA383" stopOpacity={0} />
            </RadialGradient>
            <LinearGradient id={`fade${id}`} x1="0" y1={size.h - FADE} x2="0" y2={size.h} gradientUnits="userSpaceOnUse">
              {/* Eased, not linear: a straight blend of green into cream reads as a grey band. */}
              <Stop offset="0" stopColor={p.background} stopOpacity={0} />
              <Stop offset="0.45" stopColor={p.background} stopOpacity={0.3} />
              <Stop offset="0.75" stopColor={p.background} stopOpacity={0.75} />
              <Stop offset="1" stopColor={p.background} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width={size.w} height={size.h} fill={`url(#base${id})`} />
          <Rect width={size.w} height={size.h} fill={`url(#gold${id})`} />
          <Rect width={size.w} height={size.h} fill={`url(#teal${id})`} />
          <Rect width={size.w} height={size.h} fill={`url(#fade${id})`} />
        </Svg>
      )}
    </View>
  );
}

/** Round actions under the headline: the four things people do most from home. */
function Actions() {
  const { s, p } = useUi();
  const items: { key: string; icon: IconName; label: string; to: string }[] = [
    { key: 'income', icon: 'income', label: s.income, to: '/income' },
    { key: 'budgets', icon: 'wallet', label: s.actBudgets, to: '/budgets' },
    { key: 'goals', icon: 'target', label: s.actGoals, to: '/goals' },
    { key: 'wealth', icon: 'coins', label: s.actWealth, to: '/wealth' },
  ];
  return (
    <Row gap={0} style={{ justifyContent: 'space-around' }} testID="home.actions">
      {items.map((a) => (
        <PressScale
          key={a.key}
          testID={`home.act.${a.key}`}
          accessibilityRole="button"
          accessibilityLabel={a.label}
          onPress={() => {
            haptic.tap();
            router.push(a.to as never);
          }}
          style={{ width: 76, alignItems: 'center', gap: Space.xs }}
        >
          <View style={{ width: MIN_TAP, height: MIN_TAP, borderRadius: MIN_TAP / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: withAlpha('#FFFFFF', 0.16) }}>
            <Icon name={a.icon} size={IconSize.xl} weight="regular" color={p.onHero} />
          </View>
          <T variant="small" center color={p.onHero} numberOfLines={1}>
            {a.label}
          </T>
        </PressScale>
      ))}
    </Row>
  );
}

/** The month in plain figures: spent, what is left, and the bar between them. */
function MonthCard() {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  const net = netCashFlow(st);
  const safe = safeToSpend(st);
  const income = incomeTotal(st);
  const spent = expenseTotal(st);
  const available = availableTotal(st);
  const remaining = monthRemaining(st);
  const carried = st.carryOverMinor;
  const month = formatMonth(st.month, st.locale);
  const used = available > 0 ? Math.max(0, Math.min(1, spent / available)) : 0;

  const column = (label: string, value: string, testID: string, a11y: string, sub?: string, end = false) => (
    <View accessible accessibilityLabel={a11y} testID={testID} style={{ flex: 1, alignItems: end ? 'flex-end' : 'flex-start', gap: Space.xxs }}>
      <T variant="small" muted>
        {label}
      </T>
      <T variant="amount">{value}</T>
      {sub ? (
        <T variant="small" muted testID={`${testID}.sub`}>
          {sub}
        </T>
      ) : null}
    </View>
  );

  return (
    <Card testID="home.month">
      <Row style={{ alignItems: 'flex-start' }} gap={Space.md}>
        {column(s.monthSpent, money(spent), 'summary.expenses', say(`${s.monthSpent}: ${money(spent)}`))}
        {safe
          ? column(
              s.monthLeft,
              money(remaining),
              'summary.net',
              say(`${s.monthLeft}${s.listSep}${month}: ${money(remaining)}. ${carried > 0 ? `${s.income}: ${money(income)}${s.listSep}${s.carriedOver}: ${money(carried)}` : `${s.netDefinition} ${s.income}: ${money(income)}`}`),
              carried > 0 ? (income > 0 ? `${s.income}: ${money(income)}\n${s.carriedShort}: ${money(carried)}` : `${s.carriedShort}: ${money(carried)}`) : `${s.income}: ${money(income)}`,
              true,
            )
          : column(s.income, money(income), 'summary.income', say(`${s.income}: ${money(income)}`), undefined, true)}
      </Row>
      {available > 0 && <ProgressBar value={used} tone={net < 0 ? 'danger' : 'progress'} testID="summary.bar" />}
      {/* Honest about the data: only what the user recorded. */}
      <Row gap={Space.xs} style={{ alignItems: 'flex-start' }}>
        <Icon name="info" size={IconSize.xs} color={p.textSubtle} weight="regular" />
        <View style={{ flex: 1 }}>
          <T variant="small" color={p.textSubtle} testID="summary.dataNote">
            {s.dataNote}
          </T>
        </View>
      </Row>
    </Card>
  );
}

/** The latest records of the month, newest first: a tap opens one. */
function RecentCard() {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  const recent = [...st.expenses].sort((a, b) => (dayKeyOf(b.date) === dayKeyOf(a.date) ? b.id - a.id : dayKeyOf(b.date) < dayKeyOf(a.date) ? -1 : 1)).slice(0, 4);
  if (recent.length === 0) return null;
  return (
    <View style={{ gap: Space.md }} testID="home.recent">
      <SectionHeader title={s.recentTitle} action={<Button size="sm" kind="text" label={s.seeAll} onPress={() => router.push('/expenses')} testID="home.recent.all" />} />
      <Card style={{ paddingVertical: Space.sm, gap: 0 }}>
        {recent.map((e, i) => {
          const cat = st.categoriesById.get(e.categoryId);
          const tone = cat ? categoryTone(p, cat.key, cat.iconCode) : null;
          const title = e.note.trim() || (cat ? categoryLabel(cat, s) : '');
          const when = formatDayShort(e.date, st.locale);
          return (
            <Pressable
              key={e.id}
              testID={`home.recent.${e.id}`}
              accessibilityRole="button"
              accessibilityLabel={say(`${title}${s.listSep}${money(e.amountMinor)}${s.listSep}${when}`)}
              onPress={() => router.push({ pathname: '/expense/[id]', params: { id: String(e.id) } })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: Space.md, minHeight: 60, borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth, borderTopColor: p.outline }}
            >
              <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: tone ? tone.bg : p.surfaceMuted }}>
                <Icon name={cat ? categoryIcon(cat) : 'expense'} size={IconSize.lg} color={tone ? tone.fg : p.onSurfaceMuted} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T numberOfLines={1}>{bidiIsolate(title)}</T>
                <T variant="small" muted numberOfLines={1}>
                  {cat && e.note.trim() ? `${categoryLabel(cat, s)} · ${when}` : when}
                </T>
              </View>
              <T variant="amount" color={p.expense}>
                {money(e.amountMinor)}
              </T>
            </Pressable>
          );
        })}
      </Card>
    </View>
  );
}

const dayKeyOf = (d: { year: number; month: number; day: number }) => d.year * 10000 + d.month * 100 + d.day;

// -- ask ----------------------------------------------------------------------

/** Ask Tharwati as a search bar, with a question from the user's own records as the placeholder. */
function AskBar() {
  const glass = useGlassCard();
  const st = useAppState();
  const { s, p, say } = useUi();
  const example = askSuggestions(st).find((x) => x.kind === 'spentOn');
  const q = example?.kind === 'spentOn' ? s.askQSpentOn(example.label) : s.askQToday;
  // On screen the label (the user's own text, in either script) is isolated, so it
  // cannot reorder the sentence around it (I8). Screen readers get the plain text.
  const shown = example?.kind === 'spentOn' ? s.askQSpentOn(bidiIsolate(example.label)) : s.askQToday;
  return (
    <PressScale
      testID="home.ask"
      accessibilityRole="button"
      accessibilityLabel={say(`${s.askTitle}: ${s.askEntry(q)}`)}
      onPress={() => {
        haptic.tap();
        router.push('/ask');
      }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: Space.md,
        minHeight: 56,
        paddingHorizontal: Space.md,
        borderRadius: Radii.pill,
        // A glass pill over the aurora (D-072), not one more white card (home plan H3).
        ...glass,
      }}
    >
      <Icon name="sparkle" size={IconSize.lg} color={p.primary} />
      <View style={{ flex: 1 }}>
        <T variant="label" color={p.primary}>
          {s.askTitle}
        </T>
        <T variant="small" color={p.textSubtle} numberOfLines={1}>
          {s.askEntry(shown)}
        </T>
      </View>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: p.primary, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="search" size={IconSize.md} weight="regular" color={p.onPrimary} />
      </View>
    </PressScale>
  );
}

// -- weekly review (D-075) -------------------------------------------------------

/** Shown from the start of the weekend until this week's review is done or put off. */
function WeeklyReviewCard() {
  const glass = useGlassCard();
  const st = useAppState();
  const c = useController();
  const { s, p } = useUi();
  return (
    <View testID="home.review" style={{ borderRadius: Radii.lg, padding: Space.lg, gap: Space.md, ...glass }}>
      <Row gap={Space.md} style={{ alignItems: 'flex-start' }}>
        <IconChip icon="calendar" tone="brand" />
        <View style={{ flex: 1, gap: Space.xxs }}>
          <T variant="subtitle">{s.reviewReady}</T>
          <T variant="small" muted>
            {s.reviewReadyBody}
          </T>
          {st.reviewLog.streak > 0 && (
            <Row gap={Space.xs}>
              <Icon name="sparkle" size={IconSize.xs} color={p.primary} />
              <T variant="small" color={p.primary} testID="home.review.streak">
                {s.reviewStreak(st.reviewLog.streak)}
              </T>
            </Row>
          )}
        </View>
      </Row>
      <Row gap={Space.sm} style={{ flexWrap: 'wrap' }}>
        <Button
          size="sm"
          label={s.reviewStart}
          onPress={() => {
            haptic.tap();
            router.push('/review');
          }}
          testID="home.review.start"
        />
        <Button size="sm" kind="text" label={s.notNow} onPress={() => runGuarded(() => c.skipWeeklyReview(), s.errGeneric)} testID="home.review.skip" />
      </Row>
    </View>
  );
}

// -- quick log ----------------------------------------------------------------

/** One-tap logging: the most used categories as round shortcuts in a swipeable row, with today / last 7 days. */
function QuickBar() {
  const st = useAppState();
  const { s, p, money } = useUi();
  const r = recentSpending(st);
  const streak = recordingStreak(st.history, st.today);
  const cats = shortcutCategories(st);
  return (
    <View testID="quickBar" style={{ gap: Space.md }}>
      <SectionHeader
        title={s.quickBarTitle}
        sub={
          /*
           * A running streak reads as something worth keeping; two zeros read
           * as failure. So while a streak is running it leads, and an empty
           * day says so in words instead of showing 0.000 (D-051).
           */
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Space.md, rowGap: Space.xxs }}>
            {streak >= 2 ? (
              <Row gap={Space.xs}>
                <Icon name="sparkle" size={IconSize.xs} color={p.primary} />
                <T variant="small" color={p.primary} testID="quickBar.streak">
                  {s.streakDays(streak)}
                </T>
              </Row>
            ) : null}
            {r.todayMinor > 0 ? (
              <T variant="small" muted testID="quickBar.today">{`${s.todayLabel} ${money(r.todayMinor)}`}</T>
            ) : (
              <T variant="small" muted testID="quickBar.today">
                {s.nothingToday}
              </T>
            )}
            {r.weekMinor > 0 && <T variant="small" muted testID="quickBar.week">{`${s.last7Label} ${money(r.weekMinor)}`}</T>}
          </View>
        }
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -Space.gutter }} contentContainerStyle={{ paddingHorizontal: Space.gutter, gap: Space.md }}>
        {[...cats, null].map((c) => {
          const tone = c ? categoryTone(p, c.key, c.iconCode) : null;
          return (
            <PressScale
              key={c?.id ?? 'more'}
              testID={`quickBar.${c?.id ?? 'more'}`}
              accessibilityRole="button"
              accessibilityLabel={c ? `${s.addExpense}: ${categoryLabel(c, s)}` : s.addExpense}
              onPress={() => router.push(c ? { pathname: '/quick-add', params: { cat: String(c.id) } } : '/quick-add')}
              style={{ width: 86, alignItems: 'center', gap: Space.xs }}
            >
              {/* A thin ring in the category's colour around a tinted disc. */}
              <View
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 32,
                  padding: 3,
                  borderWidth: 2,
                  borderColor: tone ? tone.fg : p.borderStrong,
                  borderStyle: tone ? 'solid' : 'dashed',
                }}
              >
                <View style={{ flex: 1, borderRadius: 29, backgroundColor: tone ? tone.bg : p.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={c ? categoryIcon(c) : 'add'} size={IconSize.xl} color={tone ? tone.fg : p.primary} />
                </View>
              </View>
              <T variant="small" center numberOfLines={2}>
                {c ? categoryLabel(c, s) : s.moreCategories}
              </T>
            </PressScale>
          );
        })}
      </ScrollView>
    </View>
  );
}

// -- for you ------------------------------------------------------------------

const FEED_ICON: Record<FeedTopic, IconName> = { bills: 'calendar', budgets: 'hourglass', goals: 'target', spending: 'trendUp', saving: 'handCoins' };

/**
 * «For you» (D-063): the few looks-ahead that matter most to THIS person now,
 * as a swipeable row of cards. Ranked by urgency × money at stake × what they
 * open, learned on the device (domain/feed.ts). Each card says why it is
 * shown; "less like this" teaches it, except on urgent cards, which learning
 * never hides.
 */
function ForYou() {
  const glass = useGlassCard();
  const st = useAppState();
  const c = useController();
  const { s, p, money, say, rtl } = useUi();
  const { width } = useWindowDimensions();
  const feed = personalFeed(st);
  if (!feed.length) return null;
  const full = Math.min(width, READABLE_WIDTH) - 2 * Space.gutter;
  // One card fills the row; several peek past the edge, which says "swipe".
  const cardWidth = feed.length === 1 ? full : Math.min(280, Math.round(full * 0.8));
  const cat = (id: number | null) => {
    const x = id != null ? st.categoriesById.get(id) : undefined;
    return x ? categoryLabel(x, s) : '';
  };
  const text = (it: FeedItem): string => {
    switch (it.kind) {
      case 'due': {
        const line = s.glanceDueItem(it.pay.name.trim() || cat(it.pay.categoryId), money(it.pay.amountMinor), it.pay.inDays);
        return it.pay.kind === 'expected' ? s.glanceExpected(line) : line;
      }
      case 'runout':
        return s.feedRunout(cat(it.categoryId), formatDayShort({ year: st.today.year, month: st.today.month, day: it.day }, st.locale));
      case 'eta':
        return it.onTime ? s.feedEta(it.name, formatMonth(it.month, st.locale)) : s.feedEtaLate(it.name, formatMonth(it.month, st.locale));
      case 'forecast':
        return it.forecastMinor > it.incomeMinor ? s.feedForecastOver(money(it.forecastMinor - it.incomeMinor)) : s.feedForecastLeft(money(it.incomeMinor - it.forecastMinor));
      case 'leak':
        return s.feedLeak(it.label, money(it.annualMinor));
    }
  };
  const go = (it: FeedItem) => {
    switch (it.kind) {
      case 'due':
        return it.pay.kind === 'debt' ? router.push('/wealth') : router.navigate('/expenses');
      case 'runout':
        // The list, not the editor: the row shows the run-out line; one more tap edits.
        return router.push('/budgets');
      case 'eta':
        return router.navigate('/goals');
      case 'forecast':
        return router.navigate('/analytics');
      case 'leak':
        return router.push('/money');
    }
  };
  // Shown back to the user: what the feed believes they care about.
  const learned = FEED_TOPICS.map((t) => ({ t, w: interest(st.feedPrefs, t) }))
    .filter((x) => x.w >= 1.2)
    .sort((a, b) => b.w - a.w)
    .slice(0, 2);
  const reset = Object.keys(st.feedPrefs.topics).length > 0 || Object.keys(st.feedPrefs.hidden).length > 0;
  return (
    <View testID="home.foryou" style={{ gap: Space.md }}>
      <SectionHeader
        title={s.feedTitle}
        sub={
          <T variant="small" muted>
            {s.feedSub}
          </T>
        }
        action={
          reset ? (
            <Pressable testID="home.foryou.reset" accessibilityRole="button" hitSlop={Space.sm} onPress={() => runGuarded(() => c.feedReset(), s.errGeneric)} style={{ paddingVertical: Space.xxs }}>
              <T variant="label" color={p.primary}>
                {s.feedReset}
              </T>
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -Space.gutter }} contentContainerStyle={{ paddingHorizontal: Space.gutter, paddingBottom: Space.xs, gap: Space.md }}>
        {feed.map((r, i) => {
          const line = text(r.item);
          const tone = r.urgent ? p.warning : p.primary;
          // One card look for every item (home plan H3); urgency is a short edge mark and the chip's tone, not a full fill.
          return (
            <View
              key={r.item.id}
              style={{
                width: cardWidth,
                borderRadius: Radii.lg,
                ...glass,
              }}
            >
              {r.urgent && (
                <View
                  testID={`home.foryou.${i}.urgent`}
                  // Physical side, not `start`: react-native-web maps logical sides physically inside an RTL view.
                  style={{ position: 'absolute', top: Space.lg, bottom: Space.lg, width: 3, borderRadius: 2, backgroundColor: p.warning, ...(rtl ? { right: 0 } : { left: 0 }) }}
                />
              )}
              <PressScale
                outerStyle={{ flex: 1 }}
                style={{ flex: 1, padding: Space.lg, gap: Space.md, minHeight: 168 }}
                testID={`home.foryou.${i}`}
                accessibilityRole="button"
                accessibilityLabel={say(`${line}. ${s.feedWhy[r.reason]}`)}
                onPress={() => {
                  haptic.tap();
                  runGuarded(() => c.feedLearn(r.item.topic, 'open'), s.errGeneric);
                  go(r.item);
                }}
              >
                <IconChip icon={FEED_ICON[r.item.topic]} tone={r.urgent ? 'warning' : 'brand'} />
                <View style={{ flex: 1 }}>
                  <T variant="subtitle" testID={`home.foryou.${i}.text`}>
                    {line}
                  </T>
                </View>
                <Row gap={Space.xs}>
                  <Icon name={r.reason === 'interest' ? 'sparkle' : r.reason === 'soon' ? 'calendar' : r.reason === 'big' ? 'coins' : 'trendUp'} size={IconSize.xs} weight="regular" color={tone} />
                  <View style={{ flex: 1 }}>
                    <T variant="small" color={r.urgent ? p.warning : p.textSubtle} testID={`home.foryou.${i}.why`}>
                      {s.feedWhy[r.reason]}
                    </T>
                  </View>
                </Row>
              </PressScale>
              {!r.urgent && (
                <Pressable
                  testID={`home.foryou.${i}.less`}
                  accessibilityRole="button"
                  accessibilityLabel={s.feedLessLabel(line)}
                  onPress={() => {
                    haptic.tick();
                    runGuarded(() => c.feedLearn(r.item.topic, 'less', r.item.id), s.errGeneric);
                  }}
                  // Physical side, not `end`: react-native-web maps `end` to the right even inside an RTL view.
                  style={{ position: 'absolute', top: Space.xs, ...(rtl ? { left: Space.xs } : { right: Space.xs }), width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center', borderRadius: Radii.pill }}
                >
                  <Icon name="eyeOff" size={IconSize.md} weight="regular" color={p.textSubtle} />
                </Pressable>
              )}
            </View>
          );
        })}
      </ScrollView>
      {learned.length > 0 && (
        <Row gap={Space.xs}>
          <Icon name="sparkle" size={IconSize.xs} color={p.primary} />
          <View style={{ flex: 1 }}>
            <T variant="small" muted testID="home.foryou.learned">
              {s.feedLearned(learned.map((x) => s.feedTopic[x.t]).join(s.listSep))}
            </T>
          </View>
        </Row>
      )}
    </View>
  );
}

// -- week ---------------------------------------------------------------------

/** Last 7 days as tappable bars; the selected day's total and entries are spelled out. */
function WeekCard() {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  const days = lastSevenDays(st);
  const [sel, setSel] = useState(6);
  const name = (i: number) => (i === 6 ? s.weekToday : s.weekdays[dayToDate(days[i].day).getDay()]);
  const detail = (i: number) => s.weekDetail(name(i), money(days[i].totalMinor), days[i].count);
  return (
    <Section title={s.weekTitle} testID="home.week">
      <WeekBars
        testID="week.bars"
        barHeight={56}
        days={days}
        selected={sel}
        onSelect={(i) => {
          haptic.tick();
          setSel(i);
        }}
        dayLabel={(i) => (i === 6 ? s.weekToday : s.weekdaysShort[dayToDate(days[i].day).getDay()])}
        dayName={(i) => say(detail(i))}
      />
      {/* The selected day in words, right under the bars: no extra box (home plan H5). */}
      <View style={{ gap: Space.xxs }}>
        <T variant="label" testID="week.detail">
          {detail(sel)}
        </T>
        <T variant="small" color={p.textSubtle}>
          {s.weekHint}
        </T>
      </View>
    </Section>
  );
}

// -- overview grid --------------------------------------------------------------

type TileRoute = '/analytics' | '/money' | '/goals' | '/wealth' | '/persona' | '/principles' | '/invest' | '/budgets' | '/freedom';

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
function Overview({ noBudgets }: { noBudgets: boolean }) {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  const current = isViewingCurrentMonth(st);
  const tiles: TileSpec[] = [];

  if (current) {
    // The north star (D-074): days of freedom, first in the grid.
    const r = freedom(st).runway;
    tiles.push({
      testID: 'home.freedom',
      icon: 'freedom',
      tone: r.status === 'ok' && r.reached ? 'positive' : r.status === 'ok' ? 'brand' : 'neutral',
      title: s.freedomTitle,
      value: r.status === 'ok' ? s.freedomDays(r.days) : s.tileNeedsData,
      sub: r.status === 'ok' ? (r.reached ? s.freedomLevel[r.reached] : s.freedomFirst) : undefined,
      to: '/freedom',
    });
  }

  if (incomeTotal(st) > 0 || expenseTotal(st) > 0) {
    const h = health(st);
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

    const hasWealth = st.assets.length > 0 || st.debts.length > 0;
    tiles.push({
      testID: 'home.wealth',
      icon: 'coins',
      tone: hasWealth ? 'brand' : 'neutral',
      // "(recorded)": only what the user entered, never a bank figure.
      title: hasWealth ? s.glanceNet : s.wealthTitle,
      value: hasWealth ? money(wealth(st).netMinor) : s.tileAddWealth,
      to: '/wealth',
    });

    const rd = readiness(st);
    tiles.push({
      testID: 'home.invest',
      icon: 'chartUp',
      tone: 'brand',
      title: s.tileInvest,
      value: s.tileOf(rd.items.filter((i) => i.status === 'good').length, rd.items.length),
      to: '/invest',
    });

    const score = principleScore(principles(st));
    tiles.push({
      testID: 'home.principles',
      icon: 'book',
      tone: score.judged === 0 ? 'neutral' : 'brand',
      title: s.principlesTitle,
      value: score.judged === 0 ? s.tileDiscover : s.tileOf(score.good, score.judged),
      to: '/principles',
    });

    const per = persona(st);
    tiles.push({
      testID: 'home.persona',
      icon: 'sparkle',
      tone: per.status === 'needsData' ? 'neutral' : 'brand',
      title: s.personaTitle,
      value: per.status === 'needsData' ? s.tileNeedsData : s.personaName[per.key],
      to: '/persona',
    });

    if (noBudgets) {
      tiles.push({ testID: 'dashboard.budgets', icon: 'hourglass', tone: 'brand', title: s.budgetsTitle, value: s.setBudgets, to: '/budgets' });
    }
  }

  if (!tiles.length) return null;
  return (
    <View testID="home.overview" style={{ gap: Space.md }}>
      <SectionHeader title={s.homeOverview} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Space.md }}>
        {tiles.map((t) => (
          <Tile key={t.testID} {...t} />
        ))}
      </View>
    </View>
  );
}

function Tile({ testID, icon, tone, title, value, sub, valueColor, a11y, to }: TileSpec) {
  const glass = useGlassCard();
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
      // Two per row; an odd last tile takes the whole row instead of leaving a hole.
      outerStyle={{ flexBasis: '46%', flexGrow: 1 }}
      style={{
        flexGrow: 1,
        minHeight: 140,
        padding: Space.lg,
        gap: Space.xs,
        borderRadius: Radii.lg,
        ...glass,
      }}
    >
      <View style={{ marginBottom: Space.xs }}>
        <IconChip icon={icon} tone={tone} testID={`${testID}.chip`} />
      </View>
      <T variant="small" muted numberOfLines={1}>
        {title}
      </T>
      <T variant="amount" color={valueColor} testID={`${testID}.text`}>
        {value}
      </T>
      {sub ? (
        <T variant="small" color={p.textSubtle} numberOfLines={2}>
          {sub}
        </T>
      ) : null}
    </PressScale>
  );
}
