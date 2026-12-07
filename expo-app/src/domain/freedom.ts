import type { Asset, Category, Debt, Expense, SavingsGoal } from './models';
import type { MonthTotals } from './analytics';
import { essentialMonthTotals, liquidSavings } from './principles';
import { monthOf, sameMonth, type Day } from '../core/dates';

/*
 * «أيام حريتك» (D-074): one number for the whole journey to financial freedom.
 *
 * 1. The runway: if income stopped today, how many days would the money you
 *    can reach quickly cover your essential living costs? It is the
 *    emergency-fund measure from the home tile and the readiness check
 *    (liquid savings ÷ monthly essential spending), counted in days, so the
 *    two never disagree. It climbs a ladder from one week to one year.
 * 2. The summit: wealth that works for you worth 25 years of your spending
 *    (the "rule of 25"). A common rule of thumb for learning, not advice.
 *
 * The number only grows by saving or by needing less, never by spending, so
 * the habit it builds is the right one. Everything is the user's own records.
 */

/** An average month (365 / 12 days): "3 months" here is the same 3 months as on the emergency-fund tile. */
export const DAYS_PER_MONTH = 365 / 12;
/** The summit: wealth that works for you of 25 × a year of spending. */
export const FREEDOM_MULTIPLE = 25;
/** Months of spending needed before an average means anything (as the readiness check). */
export const MIN_MONTHS = 2;

export type FreedomLevelKey = 'week' | 'month' | 'shield' | 'calm' | 'year';

/** The ladder, in months of essential spending covered. `shield` is the 3-month emergency fund. */
export const FREEDOM_LEVELS: readonly { key: FreedomLevelKey; months: number }[] = [
  { key: 'week', months: 7 / DAYS_PER_MONTH },
  { key: 'month', months: 1 },
  { key: 'shield', months: 3 },
  { key: 'calm', months: 6 },
  { key: 'year', months: 12 },
];

/** Asset kinds that work for you on the way to the summit, besides the liquid savings (a home or a car is lived in, not spent). */
const WORKING_KINDS = new Set<Asset['kind']>(['investment', 'gold']);

export type Runway =
  | { status: 'needsData'; liquidMinor: number }
  | {
      status: 'ok';
      /** Whole days covered (rounded down). */
      days: number;
      months: number;
      liquidMinor: number;
      monthlyEssentialMinor: number;
      /** Essential spending of one day: saving this much adds one day. */
      dailyEssentialMinor: number;
      /** Highest level reached, or null before the first week. */
      reached: FreedomLevelKey | null;
      /** The next level and what is still missing to reach it (null once a year is covered). */
      next: { key: FreedomLevelKey; months: number; gapMinor: number } | null;
    };

export type Summit =
  | { status: 'needsData' }
  | {
      status: 'ok';
      /** 25 × the average year of spending. */
      targetMinor: number;
      annualSpendingMinor: number;
      /** Liquid savings + investments + gold − open debts, never below zero. */
      workingMinor: number;
      /** Share of the target, 0..1. */
      share: number;
    };

/** How fast the user is moving: the actual average saving of complete months, else the plan's. */
export type Pace = { source: 'actual' | 'plan'; monthlyMinor: number } | null;

export interface Freedom {
  runway: Runway;
  summit: Summit;
  pace: Pace;
  /** Months to the next level at that pace (rounded up), when both are known. */
  monthsToNext: number | null;
}

export function freedom(args: {
  today: Day;
  history: readonly Expense[];
  categories: readonly Category[];
  /** Monthly totals, the open month included; only complete months are used. */
  trend: readonly MonthTotals[];
  goals: readonly SavingsGoal[];
  assets: readonly Asset[];
  debts: readonly Debt[];
  plannedSavingMinor: number;
}): Freedom {
  const month = monthOf(args.today);
  const liquid = liquidSavings(args.goals, args.assets);

  // 1. The runway.
  const totals = essentialMonthTotals(args.history, args.categories, month);
  let runway: Runway;
  if (totals.length < MIN_MONTHS) runway = { status: 'needsData', liquidMinor: liquid };
  else {
    const monthly = Math.round(totals.reduce((a, b) => a + b, 0) / totals.length);
    const months = liquid / monthly;
    const reached = [...FREEDOM_LEVELS].reverse().find((l) => months >= l.months)?.key ?? null;
    const nextLevel = FREEDOM_LEVELS.find((l) => months < l.months);
    runway = {
      status: 'ok',
      days: Math.floor(months * DAYS_PER_MONTH),
      months,
      liquidMinor: liquid,
      monthlyEssentialMinor: monthly,
      dailyEssentialMinor: Math.max(1, Math.round(monthly / DAYS_PER_MONTH)),
      reached,
      next: nextLevel ? { key: nextLevel.key, months: nextLevel.months, gapMinor: Math.max(1, Math.ceil(nextLevel.months * monthly - liquid)) } : null,
    };
  }

  // 2. The summit, from complete months only (the open month would look small).
  const past = args.trend.filter((t) => !sameMonth(t.month, month));
  const spent = past.filter((t) => t.expensesMinor > 0);
  let summit: Summit;
  if (spent.length < MIN_MONTHS) summit = { status: 'needsData' };
  else {
    const annual = Math.round((spent.reduce((a, t) => a + t.expensesMinor, 0) / spent.length) * 12);
    const target = annual * FREEDOM_MULTIPLE;
    const working = Math.max(
      0,
      liquid + args.assets.filter((a) => WORKING_KINDS.has(a.kind)).reduce((t, a) => t + a.valueMinor, 0) - args.debts.reduce((t, d) => t + Math.max(0, d.remainingMinor), 0),
    );
    summit = { status: 'ok', targetMinor: target, annualSpendingMinor: annual, workingMinor: working, share: target > 0 ? Math.min(1, working / target) : 0 };
  }

  // 3. The pace: what complete months with income actually left over, else the plan.
  const earned = past.filter((t) => t.incomeMinor > 0);
  const actual = earned.length ? Math.round(earned.reduce((a, t) => a + (t.incomeMinor - t.expensesMinor), 0) / earned.length) : 0;
  const pace: Pace = actual > 0 ? { source: 'actual', monthlyMinor: actual } : args.plannedSavingMinor > 0 ? { source: 'plan', monthlyMinor: args.plannedSavingMinor } : null;
  const monthsToNext = runway.status === 'ok' && runway.next && pace ? Math.ceil(runway.next.gapMinor / pace.monthlyMinor) : null;

  return { runway, summit, pace, monthsToNext };
}

/** Days of essential living a sum of money buys (e.g. a year of money leaks), rounded down. */
export function daysFor(amountMinor: number, runway: Runway): number | null {
  return runway.status === 'ok' && runway.monthlyEssentialMinor > 0 ? Math.floor((amountMinor / runway.monthlyEssentialMinor) * DAYS_PER_MONTH) : null;
}
