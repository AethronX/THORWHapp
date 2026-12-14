/** Things the app records by itself (salary D-156, fixed monthly payments D-173), kept out of the controller. */
import { cycleOf } from '../core/cycle';
import { addMonths, compareDays, Day, daysInMonth, monthKey } from '../core/dates';
import type { FinanceRepository } from '../data/repository';
import { SettingKeys } from '../data/settingKeys';
import { type NetWorthPoint, recordNetWorth } from '../domain/netWorthHistory';
import { appliedAfter, dueOccurrences, type RecurringPlan } from '../domain/recurringPlans';
import type { SalaryPlan } from './settingsParse';

/**
 * On or after payday, this month gets the salary once. A month that already has income is left alone —
 * never a duplicate of what the user typed. Returns true when something was recorded.
 */
export async function runSalary(r: FinanceRepository, plan: SalaryPlan, today: Day, cs = 1): Promise<boolean> {
  const m = cycleOf(today, cs);
  const key = monthKey(m);
  if ((await r.loadSettings())[SettingKeys.salaryApplied] === key) return false;
  // Payday inside this cycle: in the start month when the plan day is on/after the start day, else in the next month.
  const pm = plan.day >= cs ? m : addMonths(m, 1);
  const payday: Day = { year: pm.year, month: pm.month, day: Math.min(plan.day, daysInMonth(pm.year, pm.month)) };
  if (compareDays(today, payday) < 0) return false;
  if ((await r.incomesFor(m)).length === 0) await r.addIncome(m, plan.amountMinor, plan.label, 'recurring');
  await r.setSetting(SettingKeys.salaryApplied, key);
  return true;
}

/**
 * Records every fixed payment that has come due, each on its own date, then saves how far each plan is settled.
 * A plan whose category no longer exists is settled without recording (nothing invented).
 */
export async function runRecurring(r: FinanceRepository, plans: RecurringPlan[], today: Day, categoryIds: ReadonlySet<number>): Promise<{ plans: RecurringPlan[]; recorded: number }> {
  const next = plans.map((p) => ({ ...p, appliedThrough: appliedAfter(p, today) }));
  const todo = plans.flatMap((p) => (categoryIds.has(p.categoryId) ? dueOccurrences(p, today).map((date) => ({ amountMinor: p.amountMinor, categoryId: p.categoryId, date, note: p.note, source: 'recurring' as const })) : []));
  if (todo.length === 0 && next.every((p, i) => p.appliedThrough === plans[i].appliedThrough)) return { plans, recorded: 0 };
  // One transaction: the payments and "settled through" are saved together, so a crash can never record twice.
  await r.atomically(async (tx) => {
    for (const e of todo) await r.addExpense(e, tx);
    await r.setSetting(SettingKeys.recurringPlans, JSON.stringify(next), tx);
  });
  return { plans: next, recorded: todo.length };
}

/** Keeps this month's net-worth figure up to date in the history (written only when it changed). */
export async function logNetWorth(r: FinanceRepository, history: readonly NetWorthPoint[], m: string, minor: number): Promise<readonly NetWorthPoint[]> {
  const next = recordNetWorth(history, m, minor);
  if (next !== history) await r.setSetting(SettingKeys.netWorthHistory, JSON.stringify(next));
  return next;
}
