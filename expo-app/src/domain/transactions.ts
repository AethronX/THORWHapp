/**
 * D-225: one transaction history — expenses, refunds, income and transfers — built from the records as
 * they are, never copied or re-stored. Pure and tested (__tests__/transactions.test.ts).
 *
 * Money rules (the same ones every total in the app uses):
 * - an expense is money out; a refund is money back for something bought (it lowers spending, it is
 *   never income);
 * - income is money in. It is recorded per month, not per day, so it is listed on the month's first day;
 * - a transfer moves money between two of your accounts: it is neither income nor spending, and the
 *   flow totals below leave it out.
 */
import { compareDays, type Day } from '../core/dates';
import type { Transfer } from './accounts';
import { type Expense, type IncomeEntry, isRefund } from './models';
import { matchesQuery } from './search';

export type TxType = 'expense' | 'refund' | 'income' | 'transfer';
export const TX_TYPES: readonly TxType[] = ['expense', 'income', 'transfer', 'refund'];

interface Base {
  /** Unique across types, e.g. «e12», «i3», «t7». */
  key: string;
  day: Day;
  /** Always positive: the size of the movement. Its direction is the type. */
  amountMinor: number;
}
export type TxItem =
  | (Base & { type: 'expense' | 'refund'; expense: Expense })
  | (Base & { type: 'income'; income: IncomeEntry })
  | (Base & { type: 'transfer'; transfer: Transfer });

/** Newest first; on one day: income, then refunds, spending, transfers; then the latest record first. */
const ORDER: Record<TxType, number> = { income: 0, refund: 1, expense: 2, transfer: 3 };

export function buildTransactions(args: { expenses: readonly Expense[]; incomes: readonly IncomeEntry[]; transfers: readonly Transfer[]; incomeDay: Day }): TxItem[] {
  const out: (TxItem & { id: number })[] = [
    ...args.expenses.map((e) => ({ key: `e${e.id}`, id: e.id, day: e.date, amountMinor: Math.abs(e.amountMinor), type: isRefund(e) ? ('refund' as const) : ('expense' as const), expense: e })),
    ...args.incomes.map((i) => ({ key: `i${i.id}`, id: i.id, day: args.incomeDay, amountMinor: i.amountMinor, type: 'income' as const, income: i })),
    ...args.transfers.map((t) => ({ key: `t${t.id}`, id: t.id, day: t.day, amountMinor: t.amountMinor, type: 'transfer' as const, transfer: t })),
  ];
  return out.sort((a, b) => compareDays(b.day, a.day) || ORDER[a.type] - ORDER[b.type] || b.id - a.id);
}

export interface TxFilter {
  query: string;
  /** Spending and refunds only: income and transfers have no category, so a category filter hides them. */
  categoryId: number | null;
  /** A row with no account of its own belongs to the default (oldest) account — the balances' rule. */
  accountId: number | null;
  defaultAccountId: number | null;
  /** null = every type. */
  type: TxType | null;
  /** Only rows on or after this day (today / this week); null = the whole month. */
  from?: Day | null;
}

export interface TxNames {
  category: (id: number) => string;
  account: (id: number | null) => string;
  /** The word for a type («دخل», «تحويل», …), so typing it finds those rows. */
  type: (t: TxType) => string;
}

function haystack(t: TxItem, n: TxNames): string {
  if (t.type === 'income') return `${t.income.label} ${n.type('income')}`;
  if (t.type === 'transfer') return `${t.transfer.note} ${n.account(t.transfer.fromId)} ${n.account(t.transfer.toId)} ${n.type('transfer')}`;
  return `${t.expense.note} ${n.category(t.expense.categoryId)}${t.type === 'refund' ? ` ${n.type('refund')}` : ''}`;
}

function inAccount(t: TxItem, account: number, fallback: number | null): boolean {
  if (t.type === 'transfer') return t.transfer.fromId === account || t.transfer.toId === account;
  const own = t.type === 'income' ? t.income.accountId : t.expense.accountId;
  return (own ?? fallback) === account;
}

export function filterTransactions(items: readonly TxItem[], f: TxFilter, n: TxNames): TxItem[] {
  return items.filter(
    (t) =>
      (f.type == null || t.type === f.type) &&
      (f.categoryId == null || ((t.type === 'expense' || t.type === 'refund') && t.expense.categoryId === f.categoryId)) &&
      (f.accountId == null || inAccount(t, f.accountId, f.defaultAccountId)) &&
      (f.from == null || compareDays(t.day, f.from) >= 0) &&
      matchesQuery(haystack(t, n), f.query),
  );
}

export const isTxFiltering = (f: TxFilter) => f.type != null || f.categoryId != null || f.accountId != null || f.from != null || f.query.trim() !== '';

/**
 * What a set of rows means for your money: income in, spending out net of refunds. Transfers move
 * money between your own accounts, so they change neither side.
 */
export function flowOf(items: readonly TxItem[]): { incomeMinor: number; spentMinor: number; refundedMinor: number; netMinor: number } {
  let incomeMinor = 0;
  let gross = 0;
  let refundedMinor = 0;
  for (const t of items) {
    if (t.type === 'income') incomeMinor += t.amountMinor;
    else if (t.type === 'expense') gross += t.amountMinor;
    else if (t.type === 'refund') refundedMinor += t.amountMinor;
  }
  const spentMinor = gross - refundedMinor;
  return { incomeMinor, spentMinor, refundedMinor, netMinor: incomeMinor - spentMinor };
}

/** The types present in `items`, in display order — the filter offers only these. */
export const typesIn = (items: readonly TxItem[]): TxType[] => TX_TYPES.filter((ty) => items.some((t) => t.type === ty));
