/** @jest-environment node */
import { type AccountBalance, hasSpendableAccount, netBalance, owedOnCards, savingsBalance, spendableBalance } from '../src/domain/accounts';

/**
 * D-239 — «available to spend» (docs/FINANCIAL_DEFINITIONS.md §2): cash + bank only.
 * Savings are set aside, a card's negative balance is a debt, «other» is unclassified.
 */
const acc = (id: number, kind: AccountBalance['kind'], balanceMinor: number): AccountBalance => ({
  id, name: `a${id}`, kind, openingMinor: 0, openingDay: { year: 2026, month: 12, day: 1 }, balanceMinor, isDefault: false,
});

const mixed = [acc(1, 'cash', 45_500), acc(2, 'bank', 534_900), acc(3, 'savings', 1_350_000), acc(4, 'card', -86_300), acc(5, 'other', 10_000)];

test('spendable counts cash and bank only; savings, card and other are not in the headline', () => {
  expect(spendableBalance(mixed)).toBe(580_400);
  expect(savingsBalance(mixed)).toBe(1_350_000);
  expect(owedOnCards(mixed)).toBe(86_300);
});

test('the old total (net of everything) is a different figure and is not what the headline shows', () => {
  expect(netBalance(mixed)).toBe(1_854_100);
  expect(spendableBalance(mixed)).not.toBe(netBalance(mixed));
});

test('an overdrawn bank account is negative spendable money, not hidden', () => {
  expect(spendableBalance([acc(1, 'bank', -20_000), acc(2, 'cash', 5_000)])).toBe(-15_000);
});

test('card debt is summed per card; a card in credit does not offset another card\'s debt', () => {
  expect(owedOnCards([acc(1, 'card', -50_000), acc(2, 'card', 10_000)])).toBe(50_000);
});

test('no cash/bank account: not spendable-capable (the headline falls back to the month remainder)', () => {
  expect(hasSpendableAccount([])).toBe(false);
  expect(hasSpendableAccount([acc(1, 'savings', 100), acc(2, 'card', -5)])).toBe(false);
  expect(hasSpendableAccount([acc(1, 'cash', 0)])).toBe(true);
  expect(spendableBalance([])).toBe(0);
});

test('integer minor units: no rounding drift when summing many small balances', () => {
  const many = Array.from({ length: 12 }, (_, i) => acc(i + 1, i % 2 ? 'cash' : 'bank', 1));
  expect(spendableBalance(many)).toBe(12);
});
