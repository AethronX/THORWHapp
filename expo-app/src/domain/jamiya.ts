/**
 * D-245 — «الجمعية»: the Gulf's rotating savings group. N people each pay the same share every month; each month one
 * of them takes the whole pot (share × N), in an agreed order. Nobody earns interest: an early turn is an interest-free
 * loan from the group, a late turn is enforced saving. The app tracks the user's own groups (nothing is shared, nothing
 * leaves the phone): what is paid so far, the month of the user's turn, and the next payment, which joins the
 * commitments list.
 *
 * Pure: no React, no storage. Amounts are integer minor units.
 */
import { addMonths, type Day, type YearMonth } from '../core/dates';

export const JAMIYA_MAX = 6;
export const JAMIYA_MAX_MEMBERS = 36;

export interface Jamiya {
  /** Stable id inside the user's own list. */
  id: string;
  name: string;
  /** One member's monthly share. */
  shareMinor: number;
  /** People in the group, the user included (2..36): also the number of months it runs. */
  members: number;
  /** The month of the first payment and payout. */
  start: YearMonth;
  /** The user's turn to take the pot: 1 = first month … members = last month. */
  myTurn: number;
  /** Day of the month the share is paid (1..28). */
  payDay: number;
}

export type JamiyaPhase = 'notStarted' | 'saving' | 'payoutThisMonth' | 'repaying' | 'finished';

export interface JamiyaStatus {
  /** The pot the user takes on their turn. */
  payoutMinor: number;
  payoutMonth: YearMonth;
  lastMonth: YearMonth;
  /** Monthly shares that are due by today (counted on the pay day). */
  paidCount: number;
  paidMinor: number;
  /** Shares still to pay after today. */
  leftCount: number;
  leftMinor: number;
  phase: JamiyaPhase;
  /** The next share: its day and how many days away (0 = today). Null once the group is over. */
  next: { day: Day; inDays: number } | null;
  /** Months until the user's turn (0 = this month); null once it has passed. */
  monthsToPayout: number | null;
  /**
   * Where the user stands with the group today: positive = the group holds the user's money (shares paid, pot not
   * taken yet); negative = the user owes the group (pot taken, shares still to pay). Zero at the start and the end.
   */
  positionMinor: number;
}

const monthIndex = (m: YearMonth) => m.year * 12 + (m.month - 1);
const DAY_MS = 86_400_000;
const utc = (d: Day) => Date.UTC(d.year, d.month - 1, d.day);

/** Checks a group typed by the user; returns the first problem, or null when it is valid. */
export function jamiyaProblem(j: Pick<Jamiya, 'name' | 'shareMinor' | 'members' | 'myTurn' | 'payDay'>): 'name' | 'share' | 'members' | 'turn' | 'day' | null {
  if (!j.name.trim()) return 'name';
  if (!Number.isInteger(j.shareMinor) || j.shareMinor <= 0) return 'share';
  if (!Number.isInteger(j.members) || j.members < 2 || j.members > JAMIYA_MAX_MEMBERS) return 'members';
  if (!Number.isInteger(j.myTurn) || j.myTurn < 1 || j.myTurn > j.members) return 'turn';
  if (!Number.isInteger(j.payDay) || j.payDay < 1 || j.payDay > 28) return 'day';
  return null;
}

/** The group's state on `today`. */
export function jamiyaStatus(j: Jamiya, today: Day): JamiyaStatus {
  const payoutMinor = j.shareMinor * j.members;
  const payoutMonth = addMonths(j.start, j.myTurn - 1);
  const lastMonth = addMonths(j.start, j.members - 1);
  const k = monthIndex({ year: today.year, month: today.month }) - monthIndex(j.start); // 0 = the first month
  // A share counts as paid from its pay day on.
  const due = k < 0 ? 0 : Math.min(j.members, k + (today.day >= j.payDay ? 1 : 0));
  const paidCount = due;
  const leftCount = j.members - due;
  const received = due >= j.myTurn; // the pot is taken on the user's month, on the pay day
  // `0 -` rather than unary minus: never a −0 that would print as «-0.000».
  const positionMinor = received ? 0 - leftCount * j.shareMinor : paidCount * j.shareMinor;

  let next: JamiyaStatus['next'] = null;
  if (leftCount > 0) {
    const m = addMonths(j.start, due);
    const day: Day = { year: m.year, month: m.month, day: j.payDay };
    next = { day, inDays: Math.round((utc(day) - utc(today)) / DAY_MS) };
  }
  const toPayout = monthIndex(payoutMonth) - monthIndex({ year: today.year, month: today.month });
  const monthsToPayout = received ? null : Math.max(0, toPayout);

  let phase: JamiyaPhase;
  if (k < 0) phase = 'notStarted';
  else if (leftCount === 0) phase = 'finished';
  else if (k === j.myTurn - 1) phase = 'payoutThisMonth';
  else if (received) phase = 'repaying';
  else phase = 'saving';

  return { payoutMinor, payoutMonth, lastMonth, paidCount, paidMinor: paidCount * j.shareMinor, leftCount, leftMinor: leftCount * j.shareMinor, phase, next, monthsToPayout, positionMinor };
}

/** Next shares of every active group falling due within `withinDays` days (today included). */
export function jamiyaDue(list: readonly Jamiya[], today: Day, withinDays: number): { jamiya: Jamiya; day: Day; inDays: number }[] {
  const out: { jamiya: Jamiya; day: Day; inDays: number }[] = [];
  for (const j of list) {
    const n = jamiyaStatus(j, today).next;
    if (n && n.inDays >= 0 && n.inDays <= withinDays) out.push({ jamiya: j, ...n });
  }
  return out.sort((a, b) => a.inDays - b.inDays);
}

/** Reads the stored list; anything malformed is dropped, never thrown. */
export function parseJamiyas(raw: string | null | undefined): Jamiya[] {
  if (!raw) return [];
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(v)) return [];
  const out: Jamiya[] = [];
  for (const x of v) {
    if (!x || typeof x !== 'object') continue;
    const o = x as Record<string, unknown>;
    const start = o.start as Record<string, unknown> | undefined;
    if (typeof o.id !== 'string' || typeof o.name !== 'string' || !start || typeof start.year !== 'number' || typeof start.month !== 'number') continue;
    if (!Number.isInteger(start.year) || !Number.isInteger(start.month) || start.month < 1 || start.month > 12) continue;
    const j: Jamiya = { id: o.id, name: o.name, shareMinor: Number(o.shareMinor), members: Number(o.members), start: { year: start.year, month: start.month }, myTurn: Number(o.myTurn), payDay: Number(o.payDay) };
    if (jamiyaProblem(j) === null) out.push(j);
  }
  return out.slice(0, JAMIYA_MAX);
}

export const serializeJamiyas = (list: readonly Jamiya[]): string => JSON.stringify(list);
