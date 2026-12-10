/**
 * Accounts and transfers (D-177). Pure types and rules; the balance maths runs in SQL
 * (data/accountsRepository.ts) because it must cover every row, not only the loaded months.
 *
 * Honest limits, shown in the app: a balance is what the user typed as the opening balance plus what they
 * recorded AFTER the account was created — it is not read from a bank. What was already recorded when the
 * account was added is taken to be inside the balance the user typed, so nothing is counted twice.
 */
import type { Day } from '../core/dates';

export const ACCOUNT_KINDS = ['cash', 'bank', 'savings', 'card', 'other'] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

/** A sane ceiling: a phone list, not a chart of accounts. */
export const MAX_ACCOUNTS = 12;

export interface Account {
  id: number;
  name: string;
  kind: AccountKind;
  openingMinor: number;
  openingDay: Day;
}

export interface AccountBalance extends Account {
  /** opening + income − spending + transfers in − transfers out, all from the opening day on. */
  balanceMinor: number;
  /** Rows with no account of their own (everything recorded before accounts existed) count here. */
  isDefault: boolean;
}

export interface Transfer {
  id: number;
  fromId: number;
  toId: number;
  amountMinor: number;
  day: Day;
  note: string;
}

export const canAddAccount = (count: number) => count < MAX_ACCOUNTS;

/** Sum of balances. A card's balance is negative when money is owed, so the total is a net figure. */
export const netBalance = (accounts: readonly AccountBalance[]): number => accounts.reduce((t, a) => t + a.balanceMinor, 0);

/** The account an unassigned row belongs to: the oldest one. */
export const defaultAccountId = (accounts: readonly { id: number }[]): number | null => (accounts.length ? Math.min(...accounts.map((a) => a.id)) : null);
