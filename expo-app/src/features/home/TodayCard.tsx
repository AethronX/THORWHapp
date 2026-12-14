import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { isViewingCurrentMonth, safeToSpend, setupSteps, type SetupStepKey, todayAllowance, weekPlan } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { AnimatedAmount, Icon, ProgressBar, Row, runGuarded, T } from '../../ui/components';
import type { IconName } from '../../ui/icons';
import { formatDayShort } from '../../ui/format';
import { Fonts, IconSize, MIN_TAP, richColors, Space } from '../../ui/theme';
import { RichCard } from './rich/RichSections';

/**
 * D-226: the number people open a money app for — what can be spent today —
 * big, with the week under it (left until the week's end, the week's limit,
 * spent this week). The week ends on the country's weekend (domain/weekPlan.ts).
 * Current month only; without money to live on it asks for income instead of
 * showing a zero.
 *
 * D-228: the big figure is «باقي لك اليوم» = today's limit − spent today
 * (selectors.todayAllowance), with the limit, spent today and spent this month
 * labelled under it. The old big figure was safeToSpend().perDayMinor, which
 * already had today's spending taken off, shown beside «صرفت اليوم».
 */
export function TodayCard() {
  const st = useAppState();
  const { s, p, money, say, rtl } = useUi();
  const k = richColors(p.dark);
  if (!isViewingCurrentMonth(st)) return null;
  const safe = safeToSpend(st);
  const week = weekPlan(st);
  if (!safe || !week) {
    if (st.history.length === 0 && st.incomes.length === 0) return null; // the setup card says it
    return (
      <RichCard title={s.todayTitle} icon="calendar" testID="today.card">
        <Pressable accessibilityRole="link" onPress={() => router.push('/income')} testID="today.addIncome" style={{ minHeight: MIN_TAP, justifyContent: 'center' }}>
          <T variant="body" color={p.primary}>
            {s.todayNoIncome}
          </T>
        </Pressable>
      </RichCard>
    );
  }
  const day = todayAllowance(st);
  if (!day) return null;
  const weekday = s.weekdays[week.endsWeekday];
  const until = `${weekday} ${formatDayShort(week.ends, st.locale)}`;
  const used = week.limitMinor > 0 ? week.spentMinor / week.limitMinor : 0;
  const over = week.spentMinor > week.limitMinor || (week.leftMinor === 0 && week.spentMinor > 0);
  // D-234: «less detail» keeps the one figure that matters today and the week's left; the breakdown stays one tap away (the «how» link).
  const compact = st.homeLayout.compact;
  const dayOver = day.remainingMinor < 0;
  const big = dayOver ? -day.remainingMinor : day.remainingMinor;
  const facts: { key: string; label: string; minor: number }[] = [
    { key: 'limit', label: s.todayLimit, minor: day.allowanceMinor },
    { key: 'spent', label: s.todaySpentLabel, minor: Math.max(0, day.spentTodayMinor) },
    { key: 'month', label: s.monthSpentLabel, minor: day.monthSpentMinor },
  ];
  return (
    <RichCard title={s.todayTitle} icon="calendar" testID="today.card" link={s.todayHow} onLink={() => router.push('/why')} linkID="today.why">
      {/* D-228: every figure carries its own label — left today (big), then the day's limit, spent today and spent this month. */}
      <View accessible accessibilityLabel={say(`${dayOver ? s.todayOverBy : s.todayLeft}: ${money(big)}. ${facts.map((f) => `${f.label}: ${money(f.minor)}`).join(s.listSep)}`)} style={{ gap: Space.xxs }}>
        <T variant="small" color={dayOver ? p.negative : p.onSurfaceMuted} testID="today.amountLabel">
          {dayOver ? s.todayOverBy : s.todayLeft}
        </T>
        <AnimatedAmount minor={big} variant="headline" testID="today.amount" color={dayOver ? p.negative : undefined} style={{ fontFamily: Fonts.bold, fontSize: 26, lineHeight: 36, textAlign: rtl ? 'right' : 'left' }} />
      </View>
      {!compact && (
      <Row gap={Space.xs} style={{ alignItems: 'stretch' }}>
        {facts.map((f) => (
          <View key={f.key} testID={`today.${f.key}`} style={{ flex: 1, minWidth: 0, backgroundColor: k.rowPill, borderRadius: 12, paddingVertical: Space.sm, paddingHorizontal: Space.sm, gap: Space.xxs }}>
            <T variant="small" numberOfLines={2} color={p.onSurfaceMuted} style={{ fontSize: 12, lineHeight: 16 }}>
              {f.label}
            </T>
            <T variant="small" numberOfLines={1} fit style={{ fontFamily: Fonts.bold, fontVariant: ['tabular-nums'] }}>
              {money(f.minor)}
            </T>
          </View>
        ))}
      </Row>
      )}
      <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderColor: p.outline, paddingTop: Space.md, gap: Space.xs }}>
        <Row style={{ justifyContent: 'space-between', gap: Space.md }} testID="today.week">
          <T variant="label" color={p.onSurfaceMuted} style={{ flexShrink: 1 }}>
            {s.weekLeftUntil(until)}
          </T>
          <T variant="label" style={{ fontFamily: Fonts.bold, fontVariant: ['tabular-nums'] }} testID="today.weekLeft">
            {money(week.leftMinor)}
          </T>
        </Row>
        {!compact && <ProgressBar value={Math.min(1, used)} height={6} tone={over ? 'danger' : used >= 0.8 ? 'caution' : 'progress'} label={s.weekSpentOf(money(week.spentMinor), money(week.limitMinor))} />}
        {!compact && (
          <T variant="small" color={over ? p.negative : p.onSurfaceMuted} testID="today.weekSpent">
            {s.weekSpentOf(money(week.spentMinor), money(week.limitMinor))}
            {over ? `\n${s.weekOver}` : ''}
          </T>
        )}
      </View>
    </RichCard>
  );
}

const STEP: Record<SetupStepKey, { icon: IconName; go: () => void }> = {
  income: { icon: 'download', go: () => router.push('/income') },
  expense: { icon: 'expense', go: () => router.push('/quick-add') },
  budget: { icon: 'bars', go: () => router.push('/budgets') },
  account: { icon: 'wallet', go: () => router.push('/accounts') },
};

/** D-226: «أكمل الإعداد · 2 من 4» — the first steps that make every figure real; gone once all are done. */
export function SetupCard() {
  const st = useAppState();
  const c = useController();
  const { s, p } = useUi();
  const steps = setupSteps(st);
  const done = steps.filter((x) => x.done).length;
  if (done === steps.length || st.dismissedGuidance.setup) return null;
  const next = steps.find((x) => !x.done) ?? steps[0];
  const label: Record<SetupStepKey, string> = { income: s.setupIncome, expense: s.setupExpense, budget: s.setupBudget, account: s.setupAccount };
  return (
    <RichCard title={`${s.setupCardTitle} · ${s.setupCount(done, steps.length)}`} icon="check" testID="setup.card" link={s.setupHide} onLink={() => void runGuarded(() => c.dismissGuidance('setup'), s.errGeneric)} linkID="setup.hide">
      {/* D-226 hierarchy: a thin bar and only the next step, so setup never outweighs the figures above it. */}
      <ProgressBar value={done / steps.length} height={6} label={s.setupCount(done, steps.length)} />
      <Pressable
        testID={`setup.${next.key}`}
        accessibilityRole="button"
        accessibilityLabel={`${s.setupNextStep}: ${label[next.key]}`}
        onPress={STEP[next.key].go}
        style={{ flexDirection: 'row', alignItems: 'center', gap: Space.sm, minHeight: MIN_TAP }}
      >
        <Icon name={STEP[next.key].icon} size={IconSize.sm} color={p.primary} weight="duotone" />
        <View style={{ flex: 1 }}>
          <T variant="small" color={p.onSurfaceMuted}>
            {s.setupNextStep}
          </T>
          <T variant="body" color={p.primary}>
            {label[next.key]}
          </T>
        </View>
        <Icon name="forward" size={IconSize.xs} color={p.primary} weight="regular" />
      </Pressable>
    </RichCard>
  );
}
