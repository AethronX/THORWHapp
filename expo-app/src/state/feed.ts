/**
 * Candidates for the «For you» card (D-063), built from the same selectors
 * the screens use, and the mapping from Ask answers to feed topics (asking
 * about a topic is a signal of interest). Ranking lives in domain/feed.ts.
 */
import { monthsUntil, type YearMonth } from '../core/dates';
import { type FeedCandidate, type FeedTopic, rankFeed, type Ranked } from '../domain/feed';
import { requiredMonthlySaving } from '../domain/financeEngine';
import type { Answer } from './assistant';
import type { AppState } from './appController';
import { budgetOutlooks, availableTotal, goalEtaOf, incomeTotal, isViewingCurrentMonth, moneyMachine, monthEndForecast, spends, upcoming, type UpcomingPayment } from './selectors';

export type FeedItem = FeedCandidate &
  (
    | { kind: 'due'; pay: UpcomingPayment }
    | { kind: 'runout'; categoryId: number; day: number; projectedMinor: number; limitMinor: number }
    | { kind: 'eta'; goalId: number; name: string; month: YearMonth; onTime: boolean }
    | { kind: 'forecast'; forecastMinor: number; incomeMinor: number }
    | { kind: 'leak'; label: string; categoryId: number; annualMinor: number }
  );

/** Days before a payment it enters the feed (the home «coming up» row uses 10). */
const DUE_DAYS = 7;
/** Days into the month before a month-end forecast is worth a card. */
const FORECAST_MIN_DAY = 7;

function dueUrgency(p: UpcomingPayment): number {
  const base = p.inDays === 0 ? 1 : p.inDays === 1 ? 0.9 : p.inDays <= 3 ? 0.7 : 0.5;
  // A prediction from a pattern is never as certain as a recorded instalment.
  return p.kind === 'expected' ? base * 0.8 : base;
}

export function feedCandidates(s: AppState): FeedItem[] {
  if (!isViewingCurrentMonth(s)) return [];
  const out: FeedItem[] = [];
  const today = s.today;
  const mk = `${today.year}-${String(today.month).padStart(2, '0')}`;

  for (const pay of upcoming(s, DUE_DAYS).slice(0, 2)) {
    out.push({ id: `due:${pay.key}:${mk}`, topic: 'bills', urgency: dueUrgency(pay), impactMinor: pay.amountMinor, kind: 'due', pay });
  }

  const limits = new Map(spends(s).map((x) => [x.category.id, x.limitMinor ?? 0]));
  for (const [categoryId, o] of budgetOutlooks(s)) {
    if (o.status !== 'willExceed') continue;
    const left = o.day - today.day;
    const limitMinor = limits.get(categoryId) ?? 0;
    out.push({
      id: `runout:${categoryId}:${mk}`,
      topic: 'budgets',
      urgency: left <= 3 ? 0.9 : left <= 7 ? 0.65 : 0.45,
      impactMinor: Math.max(0, o.projectedMinor - limitMinor),
      kind: 'runout',
      categoryId,
      day: o.day,
      projectedMinor: o.projectedMinor,
      limitMinor,
    });
  }

  for (const g of s.goals) {
    const eta = goalEtaOf(s, g);
    if (!eta || eta.status !== 'eta' || monthsUntil(today, g.targetDate) <= 0) continue;
    const required = requiredMonthlySaving({ targetMinor: g.targetMinor, savedMinor: g.savedMinor, months: monthsUntil(today, g.targetDate) });
    out.push({
      id: `eta:${g.id}:${mk}`,
      topic: 'goals',
      urgency: eta.onTime ? 0.2 : 0.5,
      impactMinor: eta.onTime ? 0 : Math.max(0, required - eta.paceMonthlyMinor),
      kind: 'eta',
      goalId: g.id,
      name: g.name,
      month: eta.month,
      onTime: eta.onTime,
    });
  }

  const income = availableTotal(s);
  const f = monthEndForecast(s);
  if (f != null && income > 0 && today.day >= FORECAST_MIN_DAY) {
    const over = f > income;
    out.push({ id: `forecast:${mk}`, topic: 'spending', urgency: over ? 0.75 : 0.25, impactMinor: over ? f - income : 0, kind: 'forecast', forecastMinor: f, incomeMinor: income });
  }

  const leak = moneyMachine(s)?.leaks[0];
  if (leak) {
    out.push({ id: `leak:${leak.categoryId}:${leak.label}`, topic: 'saving', urgency: 0.3, impactMinor: leak.monthlyMinor, kind: 'leak', label: leak.label, categoryId: leak.categoryId, annualMinor: leak.annualMinor });
  }
  return out;
}

/** The ranked «For you» cards for this user right now. */
export function personalFeed(s: AppState): Ranked<FeedItem>[] {
  const mk = `${s.today.year}-${String(s.today.month).padStart(2, '0')}`;
  return rankFeed(feedCandidates(s), s.feedPrefs, mk, incomeTotal(s));
}

/** What an Ask answer was about, as a feed topic (null: nothing to learn). */
export function answerTopic(a: Answer): FeedTopic | null {
  switch (a.kind) {
    case 'upcoming':
    case 'noUpcoming':
    case 'subscriptions':
      return 'bills';
    case 'budget':
    case 'budgets':
    case 'noBudget':
      return 'budgets';
    case 'goal':
    case 'noGoal':
      return 'goals';
    case 'save':
    case 'nothingToSave':
      return 'saving';
    case 'spent':
    case 'afford':
    case 'today':
    case 'top':
    case 'compare':
    case 'forecast':
      return 'spending';
    default:
      return null;
  }
}
