import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HeroHeader } from '../../ui/heroBand';

import { compareDays, monthsUntil } from '../../core/dates';
import { goalPace, goalProgress, requiredMonthlySaving } from '../../domain/financeEngine';
import { isGoalReached, SavingsGoal } from '../../domain/models';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { AnimatedAmount, Button, Card, EmptyState, Icon, IconButton, ProgressBar, Row, runGuarded, Screen, T } from '../../ui/components';
import { ProgressRing } from '../../ui/charts';
import { formatDate, formatPercent } from '../../ui/format';
import { AmountEditor } from '../../ui/InlineEditor';
import { Elevation, IconSize, Radii, Space } from '../../ui/theme';

/**
 * "Closest to done" is only said about a goal that really is near the end: the
 * goal-gradient effect is about the finish line being in sight, and the badge
 * on a goal at 0 % would be true but useless.
 */
const NEAR_DONE = 0.5;

export default function Goals() {
  const st = useAppState();
  const { s } = useUi();
  /*
   * Closest to done first (D-052). People push hardest near the finish line
   * (the goal-gradient effect), so the goal with the least left to put in is
   * the one worth seeing first; reached and paused goals sink to the bottom
   * because neither asks anything of the user today.
   */
  const rank = (g: SavingsGoal) => (isGoalReached(g) ? 2 : g.paused ? 1 : 0);
  const left = (g: SavingsGoal) => Math.max(0, g.targetMinor - g.savedMinor);
  const ordered = [...st.goals].sort((a, b) => rank(a) - rank(b) || left(a) - left(b) || a.id - b.id);
  return (
    <View style={{ flex: 1 }}>
      <Screen testID="goals">
        <HeroHeader title={s.navGoals} month={false} overlap={false} />
        {st.goals.length > 0 && <GoalsSummary />}
        <Row style={{ flexWrap: 'wrap' }} gap={Space.sm}>
          <Button size="sm" icon="add" label={s.addGoal} onPress={() => router.push('/goal/new')} testID="goals.add" />
          {/* D-120: net worth stays one tap away in «ملفك»; two actions fit one line. */}
          <Button size="sm" kind="text" icon="plan" label={s.openPlan} onPress={() => router.push('/plan')} testID="goals.plan" />
        </Row>
        {st.goals.length === 0 ? (
          <EmptyState icon="goals" title={s.goalsEmpty} body={s.goalsEmptyBody} />
        ) : (
          ordered.map((g, i) => <GoalCard key={g.id} goal={g} nearest={i === 0 && ordered.length > 1 && !isGoalReached(g) && !g.paused && goalProgress(g.savedMinor, g.targetMinor) >= NEAR_DONE} />)
        )}
      </Screen>
    </View>
  );
}

/** All goals in one number (D-064): what is already put aside, against what all of them need. */
function GoalsSummary() {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  const saved = st.goals.reduce((a, g) => a + g.savedMinor, 0);
  const target = st.goals.reduce((a, g) => a + g.targetMinor, 0);
  const share = target > 0 ? Math.min(1, saved / target) : 0;
  return (
    <View
      accessible
      testID="goals.summary"
      accessibilityLabel={say(`${s.goalsSaved}: ${money(saved)} ${s.goalsOf(money(target))}${s.listSep}${formatPercent(share)}${s.listSep}${s.goalsCount(st.goals.length)}`)}
      style={{ backgroundColor: p.surface, borderRadius: Radii.xl, borderWidth: StyleSheet.hairlineWidth, borderColor: p.outline, padding: Space.xl, gap: Space.md, ...(p.dark ? null : Elevation.raised) }}
    >
      <View>
        <T variant="label" muted>
          {s.goalsSaved}
        </T>
        <AnimatedAmount minor={saved} variant="hero" fit />
        <T variant="small" muted>{`${s.goalsOf(money(target))} · ${s.goalsCount(st.goals.length)}`}</T>
      </View>
      <ProgressBar value={share} height={10} />
    </View>
  );
}

function GoalCard({ goal, nearest = false }: { goal: SavingsGoal; nearest?: boolean }) {
  const st = useAppState();
  const c = useController();
  const { s, p, money } = useUi();
  const [mode, setMode] = useState<'add' | 'withdraw' | null>(null);
  const reached = isGoalReached(goal);
  const overdue = !reached && compareDays(goal.targetDate, st.today) < 0;
  const months = monthsUntil(st.today, goal.targetDate);
  const required = requiredMonthlySaving({ targetMinor: goal.targetMinor, savedMinor: goal.savedMinor, months });
  const progress = goalProgress(goal.savedMinor, goal.targetMinor);
  const pace = goal.ageDays == null ? null : goalPace({ requiredMonthlyMinor: required, recent90Minor: goal.recent90Minor ?? 0, ageDays: goal.ageDays });
  const status = reached ? s.goalReached : overdue ? s.goalOverdue : s.monthsLeft(months);
  const active = !reached && !overdue && !goal.paused;

  return (
    <Card testID={`goal.card.${goal.id}`}>
      {/* The ring says how far you came at a glance; the name and date sit beside it. */}
      <Row gap={Space.md}>
        <ProgressRing
          value={progress}
          color={reached ? p.accent : p.progress}
          text={formatPercent(progress)}
          label={`${goal.name}: ${formatPercent(progress)}`}
        />
        <View style={{ flex: 1, gap: Space.xxs }}>
          <View accessibilityRole="header">
            <T variant="subtitle">{goal.name}</T>
          </View>
          <Row gap={Space.xs}>
            <Icon name={reached ? 'success' : overdue ? 'warning' : 'calendar'} size={IconSize.xs} weight="regular" color={reached ? p.positive : overdue ? p.warning : p.textSubtle} />
            <View style={{ flex: 1 }}>
              <T variant="small" muted>{`${s.goalDue(formatDate(goal.targetDate, st.locale))} · ${status}`}</T>
            </View>
          </Row>
        </View>
        <IconButton icon="edit" label={s.edit} onPress={() => router.push(`/goal/${goal.id}`)} testID={`goal.edit.${goal.id}`} />
      </Row>
      {/* What is in, and what is left to put in. */}
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <T variant="amount">{s.goalSaved(money(goal.savedMinor), money(goal.targetMinor))}</T>
        {!reached && (
          <T variant="label" color={p.primary} testID={`goal.remaining.${goal.id}`}>
            {s.goalRemaining(money(goal.targetMinor - goal.savedMinor))}
          </T>
        )}
      </Row>
      {goal.paused && (
        <Row testID={`goal.paused.${goal.id}`} style={{ alignItems: 'flex-start' }} gap={Space.xs}>
          <Icon name="info" size={IconSize.sm} color={p.onSurfaceMuted} />
          <View style={{ flex: 1 }}>
            <T variant="small" muted>
              {s.goalPausedNote}
            </T>
          </View>
        </Row>
      )}
      {/* One line of plan (D-089): what the date needs a month — and only a warning if the pace falls behind. */}
      {active && (
        <View style={{ gap: Space.xxs }}>
          <T variant="small" muted testID={`goal.required.${goal.id}`}>
            {s.goalRequiredMonthly(money(required))}
          </T>
          {pace?.status === 'behind' && (
            <T variant="small" color={p.warning} testID={`goal.pace.${goal.id}`}>
              {s.goalBehind(money(pace.paceMonthlyMinor), money(pace.gapMinor))}
            </T>
          )}
        </View>
      )}
      {mode ? (
        <AmountEditor
          testID="contribution"
          title={mode === 'add' ? s.addMoney : s.withdraw}
          onCancel={() => setMode(null)}
          validate={(minor) => (mode === 'withdraw' && minor > goal.savedMinor ? s.errWithdrawTooMuch : null)}
          onSave={async (minor) => {
            const amount = mode === 'withdraw' ? -minor! : minor!;
            if (await runGuarded(() => c.addContribution(goal.id, amount), s.errGeneric)) setMode(null);
          }}
        />
      ) : (
        <Row style={{ flexWrap: 'wrap' }} gap={Space.sm}>
          <Button size="sm" kind="filled" icon="add" label={s.addMoney} onPress={() => setMode('add')} testID={`goal.add.${goal.id}`} />
          {goal.savedMinor > 0 && <Button size="sm" kind="text" label={s.withdraw} onPress={() => setMode('withdraw')} testID={`goal.withdraw.${goal.id}`} />}
          {!reached && (
            <Button
              size="sm"
              kind="text"
              label={goal.paused ? s.goalResume : s.goalPause}
              onPress={() => runGuarded(() => c.setGoalPaused(goal.id, !goal.paused), s.errGeneric)}
              testID={`goal.pause.${goal.id}`}
            />
          )}
        </Row>
      )}
    </Card>
  );
}
