import type { Category, Expense } from './models';
import { suggestCategory } from './smart';

/**
 * Which category a bank message's shop belongs in, so saving it takes one tap.
 * Order: (1) the shop the user already filed (learned), (2) the user's history
 * and the keyword list on the shop name. Null = no confident guess, and the
 * screen then offers the likeliest categories to tap instead (D-159).
 */
export function smsCategoryGuess(
  merchantKey: string,
  merchant: string | null,
  learned: Readonly<Record<string, number>>,
  history: readonly Expense[],
  categories: readonly Category[],
): number | null {
  const active = new Set(categories.filter((c) => !c.archived).map((c) => c.id));
  const known = merchantKey ? learned[merchantKey] : undefined;
  if (known != null && active.has(known)) return known;
  if (!merchant) return null;
  return suggestCategory(merchant, history, categories)?.categoryId ?? null;
}

/** The categories the user logs most (recent 90 entries), up to `n`; falls back to the first active ones. */
export function topCategories(history: readonly Expense[], categories: readonly Category[], n: number): Category[] {
  const active = categories.filter((c) => !c.archived);
  const count = new Map<number, number>();
  for (const e of history.slice(-90)) count.set(e.categoryId, (count.get(e.categoryId) ?? 0) + 1);
  return [...active].sort((a, b) => (count.get(b.id) ?? 0) - (count.get(a.id) ?? 0) || a.id - b.id).slice(0, n);
}
