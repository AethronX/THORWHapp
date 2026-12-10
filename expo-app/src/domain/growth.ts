/**
 * Growth mechanics that live inside the product (D-157; docs/GROWTH_ENGINE.md).
 *
 * Three pure pieces, no network, no personal figures:
 *  - lifecycle(): where this person is on the road new → activated → habit → loyal,
 *    from facts the app already has (so every nudge fits the moment);
 *  - nextMilestone(): the streak milestone worth celebrating and sharing;
 *  - entitlements: what is free and what a subscription unlocks, in one table that
 *    billing can later read (no billing exists yet — docs/MONETIZATION.md).
 */

export type Lifecycle = 'new' | 'activated' | 'habit' | 'loyal';

export interface LifecycleFacts {
  /** Expenses ever recorded. */
  expenseCount: number;
  hasIncome: boolean;
  /** Current recording streak, days. */
  streak: number;
  /** Distinct months with at least one record. */
  activeMonths: number;
}

export function lifecycle(f: LifecycleFacts): Lifecycle {
  if (f.activeMonths >= 3 && f.streak >= 3) return 'loyal'; // came back over months, and is still here
  if (f.streak >= 7 || f.expenseCount >= 20) return 'habit';
  if (f.hasIncome && f.expenseCount >= 1) return 'activated'; // saw the first real figure
  return 'new';
}

export const MILESTONES = [7, 14, 30, 60, 100] as const;

/** The largest milestone the running streak has reached (null below the first). */
export function reachedMilestone(streak: number): (typeof MILESTONES)[number] | null {
  let hit: (typeof MILESTONES)[number] | null = null;
  for (const m of MILESTONES) if (streak >= m) hit = m;
  return hit;
}

// -- what a subscription unlocks ------------------------------------------------

export type Feature = 'track' | 'budgets' | 'goals' | 'autoSalary' | 'summary' | 'export' | 'yearReport' | 'family' | 'smartAlerts' | 'invest';
export type Tier = 'free' | 'plus';

/**
 * Free stays genuinely useful (the daily habit must cost nothing); Plus is what a
 * person relies on once the habit exists. Data the user entered is never locked.
 */
export const FEATURE_TIER: Record<Feature, Tier> = {
  track: 'free',
  budgets: 'free',
  goals: 'free',
  autoSalary: 'free',
  summary: 'free',
  export: 'free', // portability is a promise, not a perk
  yearReport: 'plus',
  family: 'plus',
  smartAlerts: 'plus',
  invest: 'plus',
};

export const can = (tier: Tier, feature: Feature): boolean => FEATURE_TIER[feature] === 'free' || tier === 'plus';
