import { can, FEATURE_TIER, lifecycle, reachedMilestone } from '../src/domain/growth';

test('lifecycle moves new → activated → habit → loyal only on real use', () => {
  const base = { expenseCount: 0, hasIncome: false, streak: 0, activeMonths: 0 };
  expect(lifecycle(base)).toBe('new');
  expect(lifecycle({ ...base, hasIncome: true })).toBe('new'); // income alone is not use
  expect(lifecycle({ ...base, hasIncome: true, expenseCount: 1 })).toBe('activated');
  expect(lifecycle({ ...base, hasIncome: true, expenseCount: 3, streak: 7 })).toBe('habit');
  expect(lifecycle({ ...base, hasIncome: true, expenseCount: 90, streak: 4, activeMonths: 3 })).toBe('loyal');
  expect(lifecycle({ ...base, hasIncome: true, expenseCount: 90, streak: 0, activeMonths: 5 })).toBe('habit'); // lapsed: not «loyal» today
});

test('milestones start at a week and never fire early', () => {
  expect(reachedMilestone(6)).toBeNull();
  expect(reachedMilestone(7)).toBe(7);
  expect(reachedMilestone(29)).toBe(14);
  expect(reachedMilestone(100)).toBe(100);
});

test('free is genuinely useful and the user’s own data is never locked', () => {
  for (const f of ['track', 'budgets', 'goals', 'autoSalary', 'summary', 'export'] as const) expect(can('free', f)).toBe(true);
  expect(FEATURE_TIER.export).toBe('free');
  expect(can('free', 'yearReport')).toBe(false);
  expect(can('plus', 'yearReport')).toBe(true);
});
