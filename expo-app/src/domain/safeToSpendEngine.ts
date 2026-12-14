/**
 * Safe-to-spend engine (D-240). One documented calculation; see docs/FINANCIAL_DEFINITIONS.md §4–5.
 *
 * Two independent ceilings, and the answer is the lower of them:
 *
 * 1. BUDGET allowance — what the cycle's plan allows per day:
 *      (income + carry-over − spent − planned saving − reserved) ÷ days left
 * 2. CASH allowance — what the money actually in hand allows per day:
 *      (liquid balance − reserved) ÷ days left
 *    «liquid balance» = cash + bank accounts only. Savings accounts and card debt are never spendable cash.
 *    Without any cash/bank account the cash ceiling does not exist and the budget allowance stands alone.
 *
 * Reserved = instalments already due before the next payday and not yet paid (money spoken for).
 * Income that has not been recorded (an expected salary) is never counted: only what is in `incomeMinor`
 * (recorded) and in the balances can be spent.
 *
 * Pure: integers in (minor units), integers out. Rounded DOWN, never negative. Days left is clamped to ≥ 1.
 */
import { safeToSpendPerDay } from './analytics';

export type Binding = 'budget' | 'cash' | 'equal';

export interface SafeToSpendInput {
  /** Recorded income of the cycle plus carry-over from earlier cycles. Unconfirmed future income is NOT part of it. */
  availableMinor: number;
  /** Everything spent so far this cycle (refunds already netted). */
  spentMinor: number;
  plannedSavingMinor: number;
  /** Instalments due before the next payday and unpaid. */
  reservedMinor: number;
  /** Days until the money has to last, today included (≥ 1). */
  daysLeft: number;
  /** cash + bank balances, or null when no such account exists. May be negative (overdrawn). */
  liquidMinor: number | null;
  /**
   * Today's own spending. For TODAY's limit it is taken out of "spent" and added back to the balance, so spending
   * today does not shrink today's limit (the limit is what you started the day with). 0 for the running figure.
   */
  spentTodayMinor?: number;
}

export interface SafeToSpendResult {
  /** The answer: min of the ceilings that exist. */
  perDayMinor: number;
  budgetPerDayMinor: number;
  /** null when there is no liquid account to measure. */
  cashPerDayMinor: number | null;
  /** Which ceiling set the answer. 'equal' when they match; 'budget' when there is no cash ceiling. */
  binding: Binding;
  /** liquid − reserved, may be negative. null without a liquid account. */
  liquidAfterReservedMinor: number | null;
}

export function safeToSpendEngine(i: SafeToSpendInput): SafeToSpendResult {
  const today = Math.max(0, i.spentTodayMinor ?? 0);
  const days = Math.max(1, Math.floor(i.daysLeft));
  const budgetPerDayMinor = safeToSpendPerDay({
    incomeMinor: i.availableMinor,
    spentMinor: i.spentMinor - today,
    plannedSavingMinor: i.plannedSavingMinor,
    daysLeft: days,
    reservedMinor: i.reservedMinor,
  });
  if (i.liquidMinor == null) {
    return { perDayMinor: budgetPerDayMinor, budgetPerDayMinor, cashPerDayMinor: null, binding: 'budget', liquidAfterReservedMinor: null };
  }
  const liquidAfterReservedMinor = i.liquidMinor + today - i.reservedMinor;
  const cashPerDayMinor = liquidAfterReservedMinor <= 0 ? 0 : Math.floor(liquidAfterReservedMinor / days);
  const perDayMinor = Math.min(budgetPerDayMinor, cashPerDayMinor);
  return { perDayMinor, budgetPerDayMinor, cashPerDayMinor, binding: budgetPerDayMinor === cashPerDayMinor ? 'equal' : budgetPerDayMinor < cashPerDayMinor ? 'budget' : 'cash', liquidAfterReservedMinor };
}
