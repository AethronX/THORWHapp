/**
 * D-246 — «القَطّة»: splitting a trip's or an outing's costs with friends, on ONE phone.
 *
 * Nobody else needs the app or an account: the user keeps the group, and at the end sends a ready, polite summary to
 * the friends' chat. What makes it Tharwati's own:
 *  - «عليّ» (a treat): an expense can be on the payer alone — the Gulf way of paying for others — and simply drops out
 *    of what anyone owes.
 *  - The user's own share can go into their spending, so the budget counts what they really spent (their share), and
 *    what friends owe them is shown as money owed to them (it also feeds the zakat estimate).
 *  - Settling takes the fewest transfers: everyone owing pays the people owed, largest first.
 *
 * Pure: no React, no storage. Integer minor units; a split never loses or invents a single baisa.
 */
import type { Day } from '../core/dates';

export const ME = 'me';
export const SPLIT_MAX_GROUPS = 10;
export const SPLIT_MAX_MEMBERS = 20;
export const SPLIT_MAX_EXPENSES = 300;

export interface SplitMember {
  id: string;
  /** Empty for the user («أنا» is shown). */
  name: string;
}

export interface SplitExpense {
  id: string;
  title: string;
  amountMinor: number;
  /** Member who paid. */
  paidBy: string;
  /** Members who share it, equally. Just the payer = a treat («عليّ»): nobody owes anything for it. */
  among: string[];
  day: Day;
}

export interface SplitSettlement {
  id: string;
  from: string;
  to: string;
  amountMinor: number;
  day: Day;
}

export interface SplitGroup {
  id: string;
  name: string;
  /** Always starts with the user (id ME). */
  members: SplitMember[];
  expenses: SplitExpense[];
  settlements: SplitSettlement[];
  createdDay: Day;
}

export interface Transfer {
  from: string;
  to: string;
  amountMinor: number;
}

/**
 * Equal shares of one expense. The leftover baisas (amount not divisible) go one each to the sharers in the group's
 * member order, so the shares always add up to the amount exactly and the same input always gives the same split.
 */
export function shares(e: Pick<SplitExpense, 'amountMinor' | 'among'>, memberOrder: readonly string[]): Map<string, number> {
  const who = memberOrder.filter((id) => e.among.includes(id));
  const out = new Map<string, number>();
  if (who.length === 0) return out;
  const base = Math.floor(e.amountMinor / who.length);
  let left = e.amountMinor - base * who.length;
  for (const id of who) {
    out.set(id, base + (left > 0 ? 1 : 0));
    if (left > 0) left--;
  }
  return out;
}

/** Each member's net: what they paid (and repaid) minus what they owe. Positive = is owed money; negative = owes. Sums to 0. */
export function balances(g: SplitGroup): Map<string, number> {
  const order = g.members.map((m) => m.id);
  const net = new Map<string, number>(order.map((id) => [id, 0]));
  const add = (id: string, v: number) => net.set(id, (net.get(id) ?? 0) + v);
  for (const e of g.expenses) {
    add(e.paidBy, e.amountMinor);
    for (const [id, v] of shares(e, order)) add(id, -v);
  }
  for (const s of g.settlements) {
    add(s.from, s.amountMinor);
    add(s.to, -s.amountMinor);
  }
  // Never a −0.
  for (const [id, v] of net) if (v === 0) net.set(id, 0);
  return net;
}

/**
 * The fewest-transfers plan (greedy: the largest debtor pays the largest creditor, until everyone is even). At most
 * members − 1 transfers. Ties are broken by member order, so the plan is stable while nothing changes.
 */
export function settlePlan(g: SplitGroup): Transfer[] {
  const order = g.members.map((m) => m.id);
  const rank = (id: string) => order.indexOf(id);
  const net = balances(g);
  const debtors = order.filter((id) => (net.get(id) ?? 0) < 0).map((id) => ({ id, left: -(net.get(id) ?? 0) }));
  const creditors = order.filter((id) => (net.get(id) ?? 0) > 0).map((id) => ({ id, left: net.get(id) ?? 0 }));
  const byLeft = (a: { id: string; left: number }, b: { id: string; left: number }) => b.left - a.left || rank(a.id) - rank(b.id);
  const out: Transfer[] = [];
  while (debtors.length && creditors.length) {
    debtors.sort(byLeft);
    creditors.sort(byLeft);
    const d = debtors[0];
    const c = creditors[0];
    const amt = Math.min(d.left, c.left);
    out.push({ from: d.id, to: c.id, amountMinor: amt });
    d.left -= amt;
    c.left -= amt;
    if (d.left === 0) debtors.shift();
    if (c.left === 0) creditors.shift();
  }
  return out;
}

export interface GroupSummary {
  /** Everything spent in the group, treats included. */
  totalMinor: number;
  /** The user's own share of it (what the trip cost them). */
  myShareMinor: number;
  /** The user's net today: > 0 friends owe them, < 0 they owe. */
  myNetMinor: number;
  settled: boolean;
}

export function groupSummary(g: SplitGroup): GroupSummary {
  const order = g.members.map((m) => m.id);
  let total = 0;
  let mine = 0;
  for (const e of g.expenses) {
    total += e.amountMinor;
    mine += shares(e, order).get(ME) ?? 0;
  }
  const net = balances(g);
  return { totalMinor: total, myShareMinor: mine, myNetMinor: net.get(ME) ?? 0, settled: [...net.values()].every((v) => v === 0) };
}

/** What friends owe the user across all groups (for the zakat estimate: money owed to you). */
export const owedToMe = (groups: readonly SplitGroup[]): number => groups.reduce((t, g) => t + Math.max(0, balances(g).get(ME) ?? 0), 0);

/** The first problem with an expense typed by the user, or null. */
export function expenseProblem(g: SplitGroup, e: Pick<SplitExpense, 'title' | 'amountMinor' | 'paidBy' | 'among'>): 'title' | 'amount' | 'payer' | 'among' | null {
  const ids = new Set(g.members.map((m) => m.id));
  if (!e.title.trim()) return 'title';
  if (!Number.isInteger(e.amountMinor) || e.amountMinor <= 0) return 'amount';
  if (!ids.has(e.paidBy)) return 'payer';
  if (e.among.length === 0 || e.among.some((id) => !ids.has(id)) || new Set(e.among).size !== e.among.length) return 'among';
  return null;
}

/** Cleans the names typed for a new group: trimmed, non-empty, no repeats, at most SPLIT_MAX_MEMBERS − 1 friends. */
export function cleanFriendNames(names: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const n = raw.trim().slice(0, 24);
    if (!n || seen.has(n)) continue;
    seen.add(n);
    out.push(n);
  }
  return out.slice(0, SPLIT_MAX_MEMBERS - 1);
}

// -- storage ----------------------------------------------------------------------

const isDay = (d: unknown): d is Day => {
  const o = d as Day | null;
  return !!o && Number.isInteger(o.year) && Number.isInteger(o.month) && Number.isInteger(o.day) && o.month >= 1 && o.month <= 12 && o.day >= 1 && o.day <= 31;
};
const isPos = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0;

/** Reads the stored groups; anything malformed is dropped (a broken row never breaks the screen). */
export function parseSplitGroups(raw: string | null | undefined): SplitGroup[] {
  if (!raw) return [];
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(v)) return [];
  const out: SplitGroup[] = [];
  for (const x of v) {
    const g = x as SplitGroup | null;
    if (!g || typeof g.id !== 'string' || typeof g.name !== 'string' || !Array.isArray(g.members) || !isDay(g.createdDay)) continue;
    const members = g.members.filter((m) => m && typeof m.id === 'string' && typeof m.name === 'string');
    if (members[0]?.id !== ME) continue;
    const ids = new Set(members.map((m) => m.id));
    const expenses = (Array.isArray(g.expenses) ? g.expenses : []).filter(
      (e) => e && typeof e.id === 'string' && typeof e.title === 'string' && isPos(e.amountMinor) && ids.has(e.paidBy) && Array.isArray(e.among) && e.among.length > 0 && e.among.every((id) => ids.has(id)) && isDay(e.day),
    );
    const settlements = (Array.isArray(g.settlements) ? g.settlements : []).filter((s) => s && typeof s.id === 'string' && ids.has(s.from) && ids.has(s.to) && s.from !== s.to && isPos(s.amountMinor) && isDay(s.day));
    out.push({ id: g.id, name: g.name, members: members.map((m) => ({ id: m.id, name: m.name })), expenses, settlements, createdDay: g.createdDay });
  }
  return out.slice(0, SPLIT_MAX_GROUPS);
}

export const serializeSplitGroups = (groups: readonly SplitGroup[]): string => JSON.stringify(groups);
