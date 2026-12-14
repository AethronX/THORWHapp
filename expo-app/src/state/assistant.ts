/**
 * Answers for «اسأل ثروتي» (Ask Tharwati). `domain/ask.ts` reads the
 * question; this file answers it from the SAME selectors the screens use
 * (safe-to-spend, forecast, budgets, recurring, money leaks), so an answer can
 * never contradict a screen. Every answer carries the figures it rests on, so
 * the screen can show how it was worked out. Current month only, like the
 * other "today" features: the loaded history is the viewed month and the
 * three before it.
 */
import { cycleDaysLeft, cycleEndDay, cycleLength, cycleOf, cycleStartDay, paceDay } from '../core/cycle';
import { addDays, addMonths, compareDays, Day, monthsUntil } from '../core/dates';
import { type AskContext, type AskPeriod, type AskTarget, askWords, hasAskKeyword, type Intent, parseQuestion } from '../domain/ask';
import { goalPace, requiredMonthlySaving } from '../domain/financeEngine';
import { type Category, type Expense, isGoalReached, type SavingsGoal } from '../domain/models';
import type { Leak } from '../domain/moneyMachine';
import type { RecurringPayment } from '../domain/smart';
import type { AppState } from './appController';
import type { BudgetOutlook, GoalEta } from '../domain/forecast';
import { availableTotal, budgetOutlooks, expenseTotal, goalEtaOf, isViewingCurrentMonth, moneyMachine, monthEndForecast, recurring, safeToSpend, spends, todayAllowance, upcoming, type UpcomingPayment } from './selectors';

/** How far ahead «what's coming» looks (the same window as the home screen). */
export const UPCOMING_DAYS = 10;

export type Subject = { kind: 'all' } | { kind: 'category'; categoryId: number; phrase?: string } | { kind: 'note'; label: string; words: string[] } | { kind: 'missing'; label: string };

export interface GoalAnswer {
  kind: 'goal';
  goal: SavingsGoal;
  reached: boolean;
  overdue: boolean;
  remainingMinor: number;
  months: number;
  requiredMonthlyMinor: number;
  pace: { status: 'onTrack' | 'behind'; paceMonthlyMinor: number; gapMinor: number } | null;
  /** The month it is reached at the actual pace (null: no pace yet, reached or overdue). */
  eta: Exclude<GoalEta, { status: 'needsData' }> | null;
}

export type Answer =
  | { kind: 'spent'; period: AskPeriod; subject: Subject; totalMinor: number; count: number; days: number; biggest: Expense | null }
  | {
      kind: 'afford';
      amountMinor: number;
      verdict: 'yes' | 'fromSaving' | 'no';
      /** Free to spend until payday / month end, before this purchase. */
      leftMinor: number;
      perDayBeforeMinor: number;
      perDayAfterMinor: number;
      daysLeft: number;
      untilPayday: boolean;
      budget: { categoryId: number; leftAfterMinor: number } | null;
    }
  | { kind: 'today'; perDayMinor: number; spentTodayMinor: number; daysLeft: number; untilPayday: boolean }
  | { kind: 'top'; period: AskPeriod; totalMinor: number; items: { categoryId: number; totalMinor: number }[] }
  | { kind: 'compare'; subject: Subject; currentMinor: number; previousMinor: number; day: number }
  | { kind: 'forecast'; forecastMinor: number; spentMinor: number; incomeMinor: number; daysLeft: number; daysElapsed: number }
  | { kind: 'budget'; categoryId: number; limitMinor: number; spentMinor: number; outlook: BudgetOutlook | null }
  | { kind: 'upcoming'; items: UpcomingPayment[]; totalMinor: number; withinDays: number }
  | { kind: 'noUpcoming'; withinDays: number }
  | { kind: 'budgets'; items: { categoryId: number; limitMinor: number; spentMinor: number }[] }
  | { kind: 'noBudget'; categoryId: number | null }
  | GoalAnswer
  | { kind: 'noGoal' }
  | { kind: 'subscriptions'; items: RecurringPayment[]; monthlyMinor: number }
  | { kind: 'save'; leaks: Leak[]; annualMinor: number }
  | { kind: 'nothingToSave' }
  | { kind: 'needIncome' }
  | { kind: 'noSpending' }
  | { kind: 'longRange' }
  | { kind: 'notCurrentMonth' }
  | { kind: 'unknown' };

/** What the parser needs to know about this user, labels in the UI language. */
export function askContext(s: AppState, label: (c: Category) => string): AskContext {
  const newest = [...s.history].sort((a, b) => compareDays(b.date, a.date) || b.id - a.id);
  return {
    currency: s.currency,
    categories: s.categories.filter((c) => !c.archived).map((c) => ({ id: c.id, key: c.key, label: label(c) })),
    goals: s.goals.map((g) => ({ id: g.id, name: g.name })),
    notes: newest.map((e) => e.note).filter((n) => n.trim() !== ''),
  };
}

export function askAnswer(s: AppState, question: string, label: (c: Category) => string): Answer {
  if (!isViewingCurrentMonth(s)) return { kind: 'notCurrentMonth' };
  return answer(s, parseQuestion(question, askContext(s, label)));
}

// -----------------------------------------------------------------------------

function range(period: AskPeriod, today: Day, cs = 1): [Day, Day] {
  switch (period) {
    case 'today':
      return [today, today];
    case 'yesterday': {
      const y = addDays(today, -1);
      return [y, y];
    }
    case 'week':
      return [addDays(today, -6), today];
    case 'month':
      return [cycleStartDay(cycleOf(today, cs), cs), today];
    case 'lastMonth': {
      const m = addMonths(cycleOf(today, cs), -1);
      return [cycleStartDay(m, cs), cycleEndDay(m, cs)];
    }
  }
}

const daysIn = ([a, b]: [Day, Day]) => Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86400000) + 1;
const within = (d: Day, [a, b]: [Day, Day]) => compareDays(d, a) >= 0 && compareDays(d, b) <= 0;

function subjectOf(t: AskTarget | null): Subject {
  if (!t) return { kind: 'all' };
  if (t.kind === 'note') return { kind: 'note', label: t.label, words: t.words };
  return t;
}

function matches(e: Expense, subject: Subject): boolean {
  switch (subject.kind) {
    case 'all':
      return true;
    case 'category':
      return e.categoryId === subject.categoryId;
    case 'note': {
      const ws = new Set(askWords(e.note));
      return subject.words.every((w) => ws.has(w));
    }
    case 'missing':
      return false;
  }
}

function answer(s: AppState, intent: Intent): Answer {
  const today = s.today;
  switch (intent.kind) {
    case 'spent': {
      const r = range(intent.period, today, s.cycleStart);
      const subject = subjectOf(intent.target);
      const hits = s.history.filter((e) => within(e.date, r) && matches(e, subject));
      const biggest = hits.reduce<Expense | null>((m, e) => (!m || e.amountMinor > m.amountMinor ? e : m), null);
      return { kind: 'spent', period: intent.period, subject, totalMinor: hits.reduce((t, e) => t + e.amountMinor, 0), count: hits.length, days: daysIn(r), biggest };
    }

    case 'afford': {
      const safe = safeToSpend(s);
      if (!safe) return { kind: 'needIncome' };
      const left = safe.availableMinor - safe.spentMinor - safe.reservedMinor - safe.plannedSavingMinor;
      const after = left - intent.amountMinor;
      const verdict = after >= 0 ? 'yes' : safe.plannedSavingMinor > 0 && after + safe.plannedSavingMinor >= 0 ? 'fromSaving' : 'no';
      let budget: { categoryId: number; leftAfterMinor: number } | null = null;
      if (intent.target?.kind === 'category') {
        const id = intent.target.categoryId;
        const sp = spends(s).find((x) => x.category.id === id);
        if (sp?.limitMinor != null && sp.limitMinor > 0) budget = { categoryId: id, leftAfterMinor: sp.limitMinor - sp.spentMinor - intent.amountMinor };
      }
      return {
        kind: 'afford',
        amountMinor: intent.amountMinor,
        verdict,
        leftMinor: Math.max(0, left),
        perDayBeforeMinor: safe.perDayMinor,
        perDayAfterMinor: after > 0 ? Math.floor(after / Math.max(1, safe.daysLeft)) : 0,
        daysLeft: safe.daysLeft,
        untilPayday: safe.untilPayday,
        budget,
      };
    }

    case 'today': {
      const safe = safeToSpend(s);
      if (!safe) return { kind: 'needIncome' };
      // D-228: the day's limit as it stood before today's spending, so «left» is not taken off twice.
      const day = todayAllowance(s);
      return { kind: 'today', perDayMinor: day?.allowanceMinor ?? safe.perDayMinor, spentTodayMinor: day?.spentTodayMinor ?? 0, daysLeft: safe.daysLeft, untilPayday: safe.untilPayday };
    }

    case 'top': {
      const r = range(intent.period, today);
      const by = new Map<number, number>();
      for (const e of s.history) if (within(e.date, r)) by.set(e.categoryId, (by.get(e.categoryId) ?? 0) + e.amountMinor);
      const total = [...by.values()].reduce((a, b) => a + b, 0);
      if (total === 0) return { kind: 'spent', period: intent.period, subject: { kind: 'all' }, totalMinor: 0, count: 0, days: daysIn(r), biggest: null };
      const items = [...by.entries()]
        .sort((a, b) => b[1] - a[1] || a[0] - b[0])
        .slice(0, 3)
        .map(([categoryId, totalMinor]) => ({ categoryId, totalMinor }));
      return { kind: 'top', period: intent.period, totalMinor: total, items };
    }

    case 'compare': {
      // Same days on both sides (1..today), so a half month is never compared with a whole one.
      const cs = s.cycleStart;
      const dayIn = paceDay(today, cs).day;
      const prev = addMonths(cycleOf(today, cs), -1);
      const old: [Day, Day] = [cycleStartDay(prev, cs), addDays(cycleStartDay(prev, cs), Math.min(dayIn, cycleLength(prev, cs)) - 1)];
      const cur: [Day, Day] = [cycleStartDay(cycleOf(today, cs), cs), today];
      const subject = subjectOf(intent.target);
      const sum = (r: [Day, Day]) => s.history.filter((e) => within(e.date, r) && matches(e, subject)).reduce((t, e) => t + e.amountMinor, 0);
      return { kind: 'compare', subject, currentMinor: sum(cur), previousMinor: sum(old), day: dayIn };
    }

    case 'forecast': {
      const f = monthEndForecast(s);
      if (f == null) return { kind: 'noSpending' };
      return { kind: 'forecast', forecastMinor: f, spentMinor: expenseTotal(s), incomeMinor: availableTotal(s), daysLeft: cycleDaysLeft(today, s.cycleStart), daysElapsed: paceDay(today, s.cycleStart).day };
    }

    case 'budget': {
      const all = spends(s);
      if (intent.categoryId != null) {
        const sp = all.find((x) => x.category.id === intent.categoryId);
        if (!sp || sp.limitMinor == null || sp.limitMinor === 0) return { kind: 'noBudget', categoryId: intent.categoryId };
        return { kind: 'budget', categoryId: intent.categoryId, limitMinor: sp.limitMinor, spentMinor: sp.spentMinor, outlook: budgetOutlooks(s).get(intent.categoryId) ?? null };
      }
      const items = all
        .filter((x) => x.limitMinor != null && x.limitMinor > 0)
        .map((x) => ({ categoryId: x.category.id, limitMinor: x.limitMinor!, spentMinor: x.spentMinor }))
        // Tightest first: least left as a share of the limit.
        .sort((a, b) => (a.limitMinor - a.spentMinor) / a.limitMinor - (b.limitMinor - b.spentMinor) / b.limitMinor || a.categoryId - b.categoryId);
      return items.length ? { kind: 'budgets', items: items.slice(0, 4) } : { kind: 'noBudget', categoryId: null };
    }

    case 'goal': {
      const open = s.goals.filter((g) => !g.paused && !isGoalReached(g)).sort((a, b) => compareDays(a.targetDate, b.targetDate) || a.id - b.id);
      const goal = (intent.goalId != null ? s.goals.find((g) => g.id === intent.goalId) : undefined) ?? open[0] ?? s.goals[0];
      if (!goal) return { kind: 'noGoal' };
      const reached = isGoalReached(goal);
      const overdue = !reached && compareDays(goal.targetDate, today) < 0;
      // Same figures as the goal's card on the goals screen.
      const months = monthsUntil(today, goal.targetDate);
      const requiredMonthlyMinor = requiredMonthlySaving({ targetMinor: goal.targetMinor, savedMinor: goal.savedMinor, months });
      let pace: GoalAnswer['pace'] = null;
      if (!reached && !overdue && goal.ageDays != null) {
        const p = goalPace({ requiredMonthlyMinor, recent90Minor: goal.recent90Minor ?? 0, ageDays: goal.ageDays });
        if (p.status !== 'needsData') pace = p;
      }
      const eta = reached || overdue ? null : goalEtaOf(s, goal);
      return { kind: 'goal', goal, reached, overdue, remainingMinor: Math.max(0, goal.targetMinor - goal.savedMinor), months, requiredMonthlyMinor, pace, eta: eta && eta.status !== 'needsData' ? eta : null };
    }

    case 'subscriptions': {
      const items = recurring(s);
      return { kind: 'subscriptions', items, monthlyMinor: items.reduce((t, r) => t + r.amountMinor, 0) };
    }

    case 'save': {
      const m = moneyMachine(s);
      if (!m || m.leaks.length === 0) return { kind: 'nothingToSave' };
      return { kind: 'save', leaks: m.leaks.slice(0, 3), annualMinor: m.annualMinor };
    }

    case 'upcoming': {
      const items = upcoming(s, UPCOMING_DAYS);
      if (!items.length) return { kind: 'noUpcoming', withinDays: UPCOMING_DAYS };
      return { kind: 'upcoming', items, totalMinor: items.reduce((a, x) => a + x.amountMinor, 0), withinDays: UPCOMING_DAYS };
    }

    case 'longRange':
      return { kind: 'longRange' };
    case 'unknown':
      return { kind: 'unknown' };
  }
}

// -----------------------------------------------------------------------------
// Suggestions
// -----------------------------------------------------------------------------

export type Suggestion =
  | { kind: 'today' }
  | { kind: 'upcoming' }
  | { kind: 'spentOn'; label: string }
  | { kind: 'afford'; amount: string }
  | { kind: 'top' }
  | { kind: 'compare' }
  | { kind: 'forecast' }
  | { kind: 'save' }
  | { kind: 'subscriptions' }
  | { kind: 'goal'; name: string };

/** A round amount near three days of "free to spend" (63.193/day → 200). */
function niceAmount(minor: number, exponent: number): string {
  const major = minor / 10 ** exponent;
  if (major <= 0) return '20';
  const mag = 10 ** Math.floor(Math.log10(major));
  return String(Math.ceil(major / mag) * mag);
}

/**
 * Questions this user can usefully ask right now, from their own data: the
 * note they write most this month, an amount near three days of their budget,
 * their nearest goal. Each one is a sentence the parser understands (tested).
 */
export function askSuggestions(s: AppState): Suggestion[] {
  if (!isViewingCurrentMonth(s)) return [];
  const out: Suggestion[] = [];
  const safe = safeToSpend(s);
  if (safe) out.push({ kind: 'today' });
  if (upcoming(s, UPCOMING_DAYS).length) out.push({ kind: 'upcoming' });

  const counts = new Map<string, { label: string; n: number }>();
  for (const e of [...s.expenses].sort((a, b) => compareDays(b.date, a.date) || b.id - a.id)) {
    const words = askWords(e.note);
    if (!words.length || hasAskKeyword(e.note)) continue;
    const key = words.join(' ');
    const c = counts.get(key);
    if (c) c.n++;
    else counts.set(key, { label: e.note.trim(), n: 1 });
  }
  const top = [...counts.values()].sort((a, b) => b.n - a.n)[0];
  if (top) out.push({ kind: 'spentOn', label: top.label });
  if (safe && safe.perDayMinor > 0) out.push({ kind: 'afford', amount: niceAmount(safe.perDayMinor * 3, s.currency.exponent) });
  if (expenseTotal(s) > 0) out.push({ kind: 'top' }, { kind: 'forecast' });
  if (s.previousSamePeriodExpensesMinor) out.push({ kind: 'compare' });
  const leaks = moneyMachine(s);
  if (leaks && leaks.leaks.length) out.push({ kind: 'save' });
  if (recurring(s).length) out.push({ kind: 'subscriptions' });
  const goal = s.goals.filter((g) => !g.paused && !isGoalReached(g)).sort((a, b) => compareDays(a.targetDate, b.targetDate))[0];
  if (goal && !hasAskKeyword(goal.name)) out.push({ kind: 'goal', name: goal.name });
  return out;
}
