import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { isViewingCurrentMonth, recentSpending, safeToSpend, setupSteps, type SetupStepKey, weekPlan } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { AnimatedAmount, Icon, ProgressBar, Row, runGuarded, T } from '../../ui/components';
import type { IconName } from '../../ui/icons';
import { formatDayShort } from '../../ui/format';
import { Fonts, IconSize, MIN_TAP, Space } from '../../ui/theme';
import { RichCard } from './rich/RichSections';

/**
 * D-226: the number people open a money app for — what can be spent today —
 * big, with the week under it (left until the week's end, the week's limit,
 * spent this week). The week ends on the country's weekend (domain/weekPlan.ts).
 * Current month only; without money to live on it asks for income instead of
 * showing a zero.
 */
export function TodayCard() {
  const st = useAppState();
  const { s, p, money, say, rtl } = useUi();
  if (!isViewingCurrentMonth(st)) return null;
  const safe = safeToSpend(st);
  const week = weekPlan(st);
  const r = recentSpending(st);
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
  const weekday = s.weekdays[week.endsWeekday];
  const until = `${weekday} ${formatDayShort(week.ends, st.locale)}`;
  const used = week.limitMinor > 0 ? week.spentMinor / week.limitMinor : 0;
  const over = week.leftMinor === 0 && week.spentMinor > 0;
  return (
    <RichCard title={s.todayTitle} icon="calendar" testID="today.card" link={s.todayHow} onLink={() => router.push('/why')} linkID="today.why">
      <View accessible accessibilityLabel={say(`${s.todayTitle}: ${money(safe.perDayMinor)}. ${r.todayMinor > 0 ? s.todaySpent(money(r.todayMinor)) : s.todayNothing}`)} style={{ gap: Space.xxs }}>
        <AnimatedAmount minor={safe.perDayMinor} variant="display" fit testID="today.amount" style={{ fontFamily: Fonts.bold, textAlign: rtl ? 'right' : 'left' }} />
        <T variant="small" color={p.onSurfaceMuted}>
          {r.todayMinor > 0 ? s.todaySpent(money(r.todayMinor)) : s.todayNothing}
        </T>
      </View>
      <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderColor: p.outline, paddingTop: Space.md, gap: Space.sm }}>
        <Row style={{ justifyContent: 'space-between' }} testID="today.week">
          <T variant="label" color={p.onSurfaceMuted} style={{ flexShrink: 1 }}>
            {s.weekLeftUntil(until)}
          </T>
          <T variant="subtitle" style={{ fontFamily: Fonts.bold }} testID="today.weekLeft">
            {money(week.leftMinor)}
          </T>
        </Row>
        <ProgressBar value={used} tone={over ? 'danger' : used >= 0.8 ? 'caution' : 'progress'} label={`${s.weekSpent}: ${money(week.spentMinor)} / ${money(week.limitMinor)}`} />
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="small" color={p.onSurfaceMuted} testID="today.weekSpent">
            {`${s.weekSpent} ${money(week.spentMinor)}`}
          </T>
          <T variant="small" color={p.onSurfaceMuted} testID="today.weekLimit">
            {`${s.weekLimit} ${money(week.limitMinor)}`}
          </T>
        </Row>
        {over && (
          <T variant="small" color={p.negative}>
            {s.weekOver}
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
  const label: Record<SetupStepKey, string> = { income: s.setupIncome, expense: s.setupExpense, budget: s.setupBudget, account: s.setupAccount };
  return (
    <RichCard title={`${s.setupCardTitle} · ${s.setupCount(done, steps.length)}`} icon="check" testID="setup.card" link={s.setupHide} onLink={() => void runGuarded(() => c.dismissGuidance('setup'), s.errGeneric)} linkID="setup.hide">
      <ProgressBar value={done / steps.length} label={s.setupCount(done, steps.length)} />
      <View style={{ gap: Space.xxs }}>
        {steps.map((x) => (
          <Pressable
            key={x.key}
            testID={`setup.${x.key}`}
            accessibilityRole="button"
            accessibilityState={{ checked: x.done, disabled: x.done }}
            accessibilityLabel={label[x.key]}
            disabled={x.done}
            onPress={STEP[x.key].go}
            style={{ flexDirection: 'row', alignItems: 'center', gap: Space.sm, minHeight: MIN_TAP }}
          >
            <Icon name={x.done ? 'check' : STEP[x.key].icon} size={IconSize.sm} color={x.done ? p.positive : p.primary} weight={x.done ? 'regular' : 'duotone'} />
            <T variant="body" color={x.done ? p.onSurfaceMuted : p.onSurface} style={{ flex: 1, textDecorationLine: x.done ? 'line-through' : 'none' }}>
              {label[x.key]}
            </T>
            {!x.done && <Icon name="forward" size={IconSize.xs} color={p.primary} weight="regular" />}
          </Pressable>
        ))}
      </View>
    </RichCard>
  );
}
