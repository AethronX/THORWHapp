import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import type { Category } from '../../domain/models';
import { type Answer, askAnswer, askSuggestions, type Subject, type Suggestion } from '../../state/assistant';
import { isViewingCurrentMonth } from '../../state/selectors';
import { answerTopic } from '../../state/feed';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, Card, CurrentMonthOnly, Field, Row, runGuarded, Screen, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { categoryLabel, formatDate, formatDayShort, formatMonth, formatPercent } from '../../ui/format';
import { Radii, Space } from '../../ui/theme';

interface Shown {
  head: string;
  figure?: string;
  figureLabel?: string;
  lines: string[];
  action?: { label: string; go: () => void };
  /** Offer the example questions inside the answer (question not understood). */
  examples?: boolean;
}

/**
 * «اسأل ثروتي» — Ask Tharwati. The user asks in their own words; the answer
 * is worked out on the phone from their own records (domain/ask.ts reads the
 * question, state/assistant.ts answers it from the screens' own selectors).
 * Each answer shows how it was worked out. The conversation is kept only
 * while the screen is open: questions are never stored.
 */
export default function Ask() {
  const st = useAppState();
  const c = useController();
  const { s, p, money, say } = useUi();
  const [text, setText] = useState('');
  const [log, setLog] = useState<{ q: string; a: Answer }[]>([]);
  if (!isViewingCurrentMonth(st)) return <Screen testID="ask">{<CurrentMonthOnly />}</Screen>;

  const label = (c: Category) => categoryLabel(c, s);
  const catName = (id: number) => {
    const c = st.categoriesById.get(id);
    return c ? label(c) : s.cat.other;
  };
  const suggestions = askSuggestions(st);
  const question = (x: Suggestion): string => {
    switch (x.kind) {
      case 'today':
        return s.askQToday;
      case 'upcoming':
        return s.askQUpcoming;
      case 'spentOn':
        return s.askQSpentOn(x.label);
      case 'afford':
        return s.askQAfford(x.amount);
      case 'top':
        return s.askQTop;
      case 'compare':
        return s.askQCompare;
      case 'forecast':
        return s.askQForecast;
      case 'save':
        return s.askQSave;
      case 'subscriptions':
        return s.askQSubs;
      case 'goal':
        return s.askQGoal(x.name);
    }
  };

  const ask = (raw: string) => {
    const q = raw.trim();
    if (!q) return;
    haptic.tap();
    const a = askAnswer(st, q, label);
    void c.track('assistant_used');
    setLog((l) => [{ q, a }, ...l].slice(0, 12));
    // Asking about a topic is interest: the «For you» card on home learns it (device only).
    const topic = answerTopic(a);
    if (topic) runGuarded(() => c.feedLearn(topic, 'ask'), s.errGeneric);
    setText('');
  };

  const what = (sub: Subject): string | null => (sub.kind === 'all' ? null : sub.kind === 'category' ? catName(sub.categoryId) : sub.label);
  const basis = (sub: Subject): string[] =>
    sub.kind === 'note' ? [s.askByNote(sub.label)] : sub.kind === 'category' ? [sub.phrase ? s.askViaCategory(sub.phrase, catName(sub.categoryId)) : s.askByCategory(catName(sub.categoryId))] : [];

  const show = (a: Answer): Shown => {
    switch (a.kind) {
      case 'spent': {
        const period = s.askPeriod[a.period];
        if (a.subject.kind === 'missing') return { head: s.askSpentNoneOn(a.subject.label, period), lines: [s.askNotFound(a.subject.label)] };
        const w = what(a.subject);
        if (a.count === 0) return { head: w ? s.askSpentNoneOn(w, period) : s.askSpentNoneAll(period), lines: basis(a.subject) };
        const many = a.days > 1;
        const lines = [many ? s.askCountAvg(a.count, money(Math.round(a.totalMinor / a.days))) : s.askCount(a.count), ...basis(a.subject)];
        if (a.biggest && a.count > 1) lines.push(s.askBiggest(money(a.biggest.amountMinor), a.subject.kind === 'note' ? '' : a.biggest.note.trim(), formatDate(a.biggest.date, st.locale)));
        return { head: w ? s.askSpentOn(w, period, money(a.totalMinor)) : s.askSpentAll(period, money(a.totalMinor)), figure: money(a.totalMinor), lines };
      }
      case 'afford': {
        const head = a.verdict === 'yes' ? s.askAffordYes : a.verdict === 'fromSaving' ? s.askAffordFromSaving : s.askAffordNo;
        const lines = [s.askAffordLeft(money(a.leftMinor), a.untilPayday)];
        if (a.verdict === 'yes') lines.unshift(s.askAffordAfter(money(a.perDayAfterMinor), a.daysLeft, money(a.perDayBeforeMinor)));
        else lines.push(s.askAffordOver(money(a.amountMinor - a.leftMinor)));
        if (a.budget) lines.push(a.budget.leftAfterMinor >= 0 ? s.askAffordBudgetLeft(catName(a.budget.categoryId), money(a.budget.leftAfterMinor)) : s.askAffordBudgetOver(catName(a.budget.categoryId), money(-a.budget.leftAfterMinor)));
        return { head, figure: money(a.perDayAfterMinor), figureLabel: s.askAffordFigure, lines, action: { label: s.whyLink, go: () => router.push('/why') } };
      }
      case 'today': {
        const rest = a.perDayMinor - a.spentTodayMinor;
        return {
          head: s.askTodayHead,
          figure: money(a.perDayMinor),
          lines: [rest >= 0 ? s.askTodaySpent(money(a.spentTodayMinor), money(rest)) : s.askTodayOver(money(a.spentTodayMinor), money(-rest)), s.askTodayDays(a.daysLeft, a.untilPayday)],
          action: { label: s.whyLink, go: () => router.push('/why') },
        };
      }
      case 'top': {
        const period = s.askPeriod[a.period];
        return {
          head: s.askTopHead(period, catName(a.items[0].categoryId)),
          figure: formatPercent(a.items[0].totalMinor / a.totalMinor),
          figureLabel: s.askTopFigure,
          lines: [...a.items.map((x) => s.askLine(catName(x.categoryId), money(x.totalMinor), formatPercent(x.totalMinor / a.totalMinor))), s.askTotal(period, money(a.totalMinor))],
          action: { label: s.askOpenAnalytics, go: () => router.push('/analytics') },
        };
      }
      case 'compare': {
        if (a.subject.kind === 'missing') return { head: s.askSpentNoneOn(a.subject.label, s.askPeriod.month), lines: [s.askNotFound(a.subject.label)] };
        const w = what(a.subject);
        const lines = [s.askCompareNow(a.day, money(a.currentMinor)), s.askComparePrev(money(a.previousMinor)), s.askCompareFair, ...basis(a.subject)];
        if (a.previousMinor === 0) return { head: w ? s.askSpentOn(w, s.askPeriod.month, money(a.currentMinor)) : s.askSpentAll(s.askPeriod.month, money(a.currentMinor)), lines: [s.askCompareNoPrev, ...basis(a.subject)] };
        const diff = a.currentMinor - a.previousMinor;
        const same = Math.abs(diff) < a.previousMinor * 0.02;
        return { head: same ? s.askCompareSame(w) : diff > 0 ? s.askCompareMore(money(diff), w) : s.askCompareLess(money(-diff), w), figure: same ? undefined : money(Math.abs(diff)), lines };
      }
      case 'forecast': {
        const lines = [s.askForecastSoFar(money(a.spentMinor), a.daysLeft)];
        if (a.incomeMinor > 0) lines.push(a.forecastMinor <= a.incomeMinor ? s.askForecastLeft(money(a.incomeMinor - a.forecastMinor)) : s.askForecastOver(money(a.forecastMinor - a.incomeMinor)));
        lines.push(s.askForecastHow);
        // A pace read from a few days swings a lot; say so instead of presenting it as settled.
        if (a.daysElapsed < 7) lines.push(s.askForecastEarly(a.daysElapsed));
        return { head: s.askForecastHead, figure: money(a.forecastMinor), lines };
      }
      case 'budget': {
        const left = a.limitMinor - a.spentMinor;
        const name = catName(a.categoryId);
        return {
          head: left >= 0 ? s.askBudgetLeft(name, money(left)) : s.askBudgetOver(name, money(-left)),
          figure: money(Math.abs(left)),
          lines: [
            s.askBudgetLine(money(a.limitMinor), money(a.spentMinor)),
            ...(a.outlook?.status === 'willExceed'
              ? [s.budgetRunout(formatDayShort({ year: st.today.year, month: st.today.month, day: a.outlook.day }, st.locale))]
              : a.outlook?.status === 'within'
                ? [s.budgetWithin(money(a.outlook.projectedMinor))]
                : []),
          ],
          action: { label: s.askOpenBudgets, go: () => router.push({ pathname: '/budgets', params: { focus: String(a.categoryId) } }) },
        };
      }
      case 'budgets':
        return {
          head: s.askBudgetsHead,
          lines: a.items.map((x) => s.askBudgetsLine(catName(x.categoryId), money(x.spentMinor), money(x.limitMinor))),
          action: { label: s.askOpenBudgets, go: () => router.push('/budgets') },
        };
      case 'noBudget':
        return {
          head: s.askNoBudget(a.categoryId != null ? catName(a.categoryId) : null),
          lines: [],
          action: { label: s.askOpenBudgets, go: () => router.push(a.categoryId != null ? { pathname: '/budgets', params: { focus: String(a.categoryId) } } : '/budgets') },
        };
      case 'goal': {
        const date = formatDate(a.goal.targetDate, st.locale);
        const go = { label: s.askOpenGoals, go: () => router.navigate('/goals') };
        if (a.reached) return { head: s.askGoalReached(a.goal.name), figure: money(a.goal.savedMinor), lines: [], action: go };
        const lines = [s.askGoalSaved(money(a.goal.savedMinor), money(a.goal.targetMinor))];
        if (a.overdue) lines.push(s.askGoalOverdue(date));
        else lines.push(s.askGoalNeed(money(a.requiredMonthlyMinor), a.months, date));
        if (a.pace) lines.push(a.pace.status === 'onTrack' ? s.askGoalPaceOn(money(a.pace.paceMonthlyMinor)) : s.askGoalPaceBehind(money(a.pace.paceMonthlyMinor), money(a.pace.gapMinor)));
        if (a.eta) lines.push(a.eta.status === 'noPace' ? s.goalEtaNoPace : a.eta.onTime ? s.goalEta(formatMonth(a.eta.month, st.locale)) : s.goalEtaLate(formatMonth(a.eta.month, st.locale)));
        return { head: s.askGoalHead(a.goal.name), figure: money(a.remainingMinor), lines, action: go };
      }
      case 'noGoal':
        return { head: s.askNoGoal, lines: [], action: { label: s.askOpenGoals, go: () => router.navigate('/goals') } };
      case 'subscriptions':
        if (!a.items.length) return { head: s.askSubsNone, lines: [] };
        return {
          head: s.askSubsHead(a.items.length),
          figure: money(a.monthlyMinor),
          figureLabel: s.askSubsFigure,
          lines: a.items.map((r) => s.askSubsLine(r.label.trim() || catName(r.categoryId), money(r.amountMinor), r.day, r.paidThisMonth)),
          action: { label: s.moneyTitle, go: () => router.push('/money') },
        };
      case 'upcoming':
        return {
          head: s.askUpcomingHead(a.items.length, a.withinDays),
          figure: money(a.totalMinor),
          figureLabel: s.askUpcomingFigure,
          lines: [...a.items.map((x) => s.askUpcomingLine(x.name.trim() || (x.categoryId != null ? catName(x.categoryId) : ''), money(x.amountMinor), s.inDays(x.inDays), x.kind === 'expected')), s.askUpcomingHow],
          action: a.items.some((x) => x.kind === 'debt') ? { label: s.askOpenWealth, go: () => router.push('/wealth') } : undefined,
        };
      case 'noUpcoming':
        return { head: s.askUpcomingNone(a.withinDays), lines: [s.askUpcomingNoneLine] };
      case 'save':
        return {
          head: s.askSaveHead(a.leaks[0].label),
          figure: money(a.annualMinor),
          figureLabel: s.askSaveFigure,
          lines: [...a.leaks.map((l) => s.askSaveLine(l.label, money(l.annualMinor))), s.moneyHalf(money(Math.floor(a.leaks[0].annualMinor / 2)))],
          action: { label: s.moneyTitle, go: () => router.push('/money') },
        };
      case 'nothingToSave':
        return { head: s.moneyEmptyTitle, lines: [s.moneyEmptyBody] };
      case 'needIncome':
        return { head: s.askNeedIncome, lines: [], action: { label: s.pActIncome, go: () => router.push('/income') } };
      case 'noSpending':
        return { head: s.askNoSpending, lines: [] };
      case 'longRange':
        return { head: s.askLongRange, lines: [] };
      case 'notCurrentMonth':
      case 'unknown':
        return { head: s.askUnknown, lines: [], examples: true };
    }
  };

  const chips = (prefix: string) => (
    <Row gap={Space.sm} style={{ flexWrap: 'wrap' }}>
      {suggestions.map((x, i) => {
        const q = question(x);
        return <Button key={`${prefix}.${i}`} size="sm" kind="outlined" label={q} onPress={() => ask(q)} testID={`${prefix}.${i}`} style={{ borderRadius: Radii.pill }} />;
      })}
    </Row>
  );

  return (
    <Screen testID="ask">
      <T muted>{s.askIntro}</T>
      <View style={{ gap: Space.sm }}>
        <Field label={s.askLabel} hint={s.askPlaceholder} value={text} onChangeText={setText} returnKeyType="send" onSubmitEditing={() => ask(text)} testID="ask.input" />
        <Button label={s.askSend} icon="smart" disabled={!text.trim()} onPress={() => ask(text)} testID="ask.send" />
      </View>
      {log.map(({ q, a }, i) => {
        const v = show(a);
        const n = log.length - i;
        return (
          <Card key={n} testID={`ask.answer.${i}`}>
            <View accessible accessibilityLabel={say([v.head, v.figure ? `${v.figure}${v.figureLabel ? ` ${v.figureLabel}` : ''}` : '', ...v.lines].filter(Boolean).join('. '))} style={{ gap: Space.sm }}>
              <T variant="small" muted>
                «{q}»
              </T>
              <T variant="subtitle" testID={`ask.answer.${i}.head`}>
                {v.head}
              </T>
              {v.figure ? (
                <Row gap={Space.sm} style={{ alignItems: 'baseline', flexWrap: 'wrap' }}>
                  <T variant="title" color={p.primary} testID={`ask.answer.${i}.figure`}>
                    {v.figure}
                  </T>
                  {v.figureLabel ? (
                    <T variant="small" muted>
                      {v.figureLabel}
                    </T>
                  ) : null}
                </Row>
              ) : null}
              {v.lines.length > 0 && (
                <View style={{ backgroundColor: p.surfaceMuted, borderRadius: Radii.sm, padding: Space.md, gap: Space.xs }} testID={`ask.answer.${i}.how`}>
                  <T variant="label" color={p.onSurfaceMuted}>
                    {s.askHow}
                  </T>
                  {v.lines.map((line, k) => (
                    <T key={k} variant="small">
                      {line}
                    </T>
                  ))}
                </View>
              )}
            </View>
            {v.examples && chips(`ask.answer.${i}.q`)}
            {v.action && <Button size="sm" kind="tonal" label={v.action.label} onPress={v.action.go} testID={`ask.answer.${i}.action`} style={{ alignSelf: 'flex-start' }} />}
          </Card>
        );
      })}
      {suggestions.length > 0 && (
        <View style={{ gap: Space.sm }} testID="ask.try">
          <T variant="label" color={p.onSurfaceMuted}>
            {s.askTry}
          </T>
          {chips('ask.q')}
        </View>
      )}
    </Screen>
  );
}
