import type { AccountKind } from '../domain/accounts';
import type { IconName } from './icons';

/** One icon per account kind, shared by the Accounts screen and the home dashboard (D-223). */
export const ACCOUNT_KIND_ICONS: Record<AccountKind, IconName> = {
  cash: 'coins',
  bank: 'ciBank',
  savings: 'savings',
  card: 'ciCardholder',
  other: 'wallet',
};
