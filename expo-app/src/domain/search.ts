/**
 * Transaction search & filters — pure, tested (__tests__/search.test.ts).
 * Matching is accent/letter-form tolerant for Arabic (أ/إ/ا, ة/ه, ى/ي,
 * diacritics, «ال») and case-insensitive for Latin, via normalizeText.
 */
import type { Expense } from './models';
import { normalizeText } from './smart';

export interface ExpenseFilter {
  /** Free text: matched against the note and the category name. */
  query: string;
  /** null = all categories. */
  categoryId: number | null;
  /**
   * D-223: null/absent = every account. A row with no account of its own belongs to the default
   * (oldest) account — the same rule the balances use — so `defaultAccountId` must be passed with it.
   */
  accountId?: number | null;
  defaultAccountId?: number | null;
}

const accountOf = (e: Expense, fallback: number | null | undefined) => e.accountId ?? fallback ?? null;

/** Every word of the query must appear (as a word prefix) in note + category name. */
export function matchesQuery(haystack: string, query: string): boolean {
  const q = normalizeText(query).split(' ').filter(Boolean);
  if (q.length === 0) return true;
  const words = normalizeText(haystack).split(' ');
  return q.every((w) => words.some((h) => h.startsWith(w)));
}

export function filterExpenses(expenses: readonly Expense[], f: ExpenseFilter, categoryName: (id: number) => string): Expense[] {
  return expenses.filter(
    (e) =>
      (f.categoryId == null || e.categoryId === f.categoryId) &&
      (f.accountId == null || accountOf(e, f.defaultAccountId) === f.accountId) &&
      matchesQuery(`${e.note} ${categoryName(e.categoryId)}`, f.query),
  );
}

export const isFiltering = (f: ExpenseFilter) => f.categoryId != null || f.accountId != null || normalizeText(f.query) !== '';
