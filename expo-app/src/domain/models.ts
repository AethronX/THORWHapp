import type { Day, YearMonth } from '../core/dates';

export type CategoryKey = 'housing' | 'food' | 'transport' | 'utilities' | 'telecom' | 'health' | 'education' | 'family' | 'shopping' | 'entertainment' | 'debt' | 'other';

/** Built-in category order — matches iconCode 0..11 in the database. */
export const CATEGORY_KEYS: readonly CategoryKey[] = ['housing', 'food', 'transport', 'utilities', 'telecom', 'health', 'education', 'family', 'shopping', 'entertainment', 'debt', 'other'];

/** Built-in categories have a stable `key` (localised in the UI) and no name. */
export interface Category {
  id: number;
  key: string | null;
  name: string | null;
  iconCode: number;
  /** Counts toward essential spending (emergency-fund estimate). */
  isEssential: boolean;
  archived: boolean;
}

/** D-240: how a transaction came to exist. Rows from before the field existed are 'unknown' — never guessed. */
export const TRANSACTION_SOURCES = ['manual', 'sms', 'recurring', 'import', 'unknown'] as const;
export type TransactionSource = (typeof TRANSACTION_SOURCES)[number];

export interface Expense {
  id: number;
  amountMinor: number;
  categoryId: number;
  date: Day;
  note: string;
  /** When it was recorded (epoch ms), read-only; learns the user's logging time (D-118). */
  loggedAt?: number;
  /** Account it was paid from; absent/null = the default account (D-177). */
  accountId?: number | null;
  /**
   * D-225: 'refund' = money back for something bought. Its amountMinor is NEGATIVE in memory, so every
   * total nets it out; absent = an ordinary expense. Never income.
   */
  kind?: 'expense' | 'refund';
  /** The expense a refund returns, when known. */
  refundOf?: number | null;
  /** D-240: provenance. Absent on input = 'manual'. */
  source?: TransactionSource;
}

/** D-225: true for a refund row (money back), whose amount is negative in memory. */
export const isRefund = (e: { kind?: string }) => e.kind === 'refund';

export interface IncomeEntry {
  id: number;
  month: YearMonth;
  amountMinor: number;
  label: string;
  /** D-240: provenance. */
  source?: TransactionSource;
  /** Account it was paid into; absent/null = the default account (D-177). */
  accountId?: number | null;
}

export interface Budget {
  categoryId: number;
  limitMinor: number;
}

export interface SavingsGoal {
  id: number;
  name: string;
  targetMinor: number;
  /** Sum of recorded contributions. */
  savedMinor: number;
  targetDate: Day;
  /** Paused goals are kept but left out of guidance and "at risk" checks. */
  paused: boolean;
  /** Day of the latest positive contribution (null/absent: none recorded). */
  lastContributionDay?: Day | null;
  /** Money put in over the last 90 days (D-061): the user's actual pace. */
  recent90Minor?: number;
  /** Whole days since the goal was created. */
  ageDays?: number;
}

/** An obligation (loan, card, instalments). remaining = original - paid. */
export interface Debt {
  id: number;
  name: string;
  originalMinor: number;
  paidMinor: number;
  remainingMinor: number;
  /** Annual rate in percent (0 = interest-free or unknown). */
  annualRatePercent: number;
  monthlyPaymentMinor: number;
  /** Day of month it is due (1..31) or null. */
  dueDay: number | null;
  /** Day of the latest recorded payment, if any (used to tell whether this month's instalment is paid). */
  lastPaidDay?: Day | null;
}

export const ASSET_KINDS = ['cash', 'bank', 'investment', 'gold', 'property', 'vehicle', 'other'] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

/** Something the user owns, valued by the user (manual; may be an estimate). */
export interface Asset {
  id: number;
  name: string;
  kind: AssetKind;
  valueMinor: number;
  isEstimate: boolean;
  /** Day the value was last entered. */
  updatedDay: Day;
}

/**
 * The name an emergency-fund goal is created with, in every language the app
 * speaks. Data, not just a label: readiness checks recognise the goal by it.
 */
export const EMERGENCY_GOAL_NAMES = { ar: 'صندوق الطوارئ', en: 'Emergency fund' } as const;

export const isGoalReached = (g: SavingsGoal) => g.savedMinor >= g.targetMinor;

export interface CategorySpend {
  category: Category;
  spentMinor: number;
  limitMinor: number | null;
}

export function spendUsage(s: CategorySpend): number | null {
  return s.limitMinor == null || s.limitMinor === 0 ? null : s.spentMinor / s.limitMinor;
}
