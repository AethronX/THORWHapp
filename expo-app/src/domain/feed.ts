/**
 * «لك» — a personal feed that learns what each person cares about (D-063).
 *
 * The same three steps as a social feed — candidates → score → rank, with a
 * feedback loop — but aimed at the user's money, not their time:
 *  1. Candidates come only from the user's own record (see state/feed.ts).
 *  2. Score = how soon money is affected × how much is at stake, then
 *     multiplied by a learned interest per topic.
 *  3. Learning reads two signals only, kept on this device in the settings
 *     table: the user opened a card (or asked about that topic), or said
 *     "less like this". Nothing leaves the phone; a reset wipes it.
 *
 * Rules that make it different from an engagement feed:
 *  - Urgent items (a payment due today or tomorrow, a budget about to run out
 *    within 3 days) are never demoted or hidden by learning.
 *  - Short: at most FEED_SIZE cards, no endless scroll, no streaks.
 *  - Every card says why it is shown.
 *  - Old behaviour fades: counts halve each new month, so a passing interest
 *    does not shape the feed forever.
 * Tests: __tests__/feed.test.ts.
 */

export const FEED_TOPICS = ['bills', 'budgets', 'goals', 'spending', 'saving'] as const;
export type FeedTopic = (typeof FEED_TOPICS)[number];

/** At or above this urgency a card is protected from learning. */
export const URGENT = 0.85;
export const FEED_SIZE = 3;
const OPEN_WEIGHT = 0.2;
const LESS_WEIGHT = 0.4;
const INTEREST_MIN = 0.25;
const INTEREST_MAX = 2;

export interface FeedCandidate {
  /** Stable for the same situation (e.g. "runout:12"), so "less" can hide it. */
  id: string;
  topic: FeedTopic;
  /** 0..1 — how soon money is affected. */
  urgency: number;
  /** Money at stake (minor units, ≥ 0). */
  impactMinor: number;
}

export type FeedReason = 'soon' | 'interest' | 'big' | 'ahead';

export interface Ranked<C extends FeedCandidate> {
  item: C;
  score: number;
  reason: FeedReason;
  urgent: boolean;
}

export interface FeedPrefs {
  /** Month key "YYYY-MM" the counts were last aged to. */
  month: string;
  topics: Partial<Record<FeedTopic, { open: number; less: number }>>;
  /** Cards the user said "less like this" to: id → month key (hidden for that month). */
  hidden: Record<string, string>;
}

export const EMPTY_PREFS: FeedPrefs = { month: '', topics: {}, hidden: {} };

export type FeedSignal = 'open' | 'ask' | 'less';

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Halve every count once per month passed, so recent behaviour leads. */
export function agePrefs(p: FeedPrefs, monthKey: string): FeedPrefs {
  if (!p.month || p.month === monthKey) return { ...p, month: monthKey };
  const [y0, m0] = p.month.split('-').map(Number);
  const [y1, m1] = monthKey.split('-').map(Number);
  const passed = Math.max(0, (y1 - y0) * 12 + (m1 - m0));
  if (passed === 0) return p;
  const f = Math.pow(0.5, Math.min(passed, 12));
  const topics: FeedPrefs['topics'] = {};
  for (const t of FEED_TOPICS) {
    const c = p.topics[t];
    if (!c) continue;
    const open = round2(c.open * f);
    const less = round2(c.less * f);
    if (open >= 0.05 || less >= 0.05) topics[t] = { open, less };
  }
  const hidden = Object.fromEntries(Object.entries(p.hidden).filter(([, v]) => v === monthKey));
  return { month: monthKey, topics, hidden };
}

/** Record one signal. "ask" counts like a half open (asking is interest too). */
export function learn(p: FeedPrefs, monthKey: string, topic: FeedTopic, signal: FeedSignal, itemId?: string): FeedPrefs {
  const aged = agePrefs(p, monthKey);
  const c = aged.topics[topic] ?? { open: 0, less: 0 };
  const next = signal === 'less' ? { open: c.open, less: c.less + 1 } : { open: round2(c.open + (signal === 'ask' ? 0.5 : 1)), less: c.less };
  const hidden = signal === 'less' && itemId ? { ...aged.hidden, [itemId]: monthKey } : aged.hidden;
  return { ...aged, topics: { ...aged.topics, [topic]: next }, hidden };
}

/** 1 = neutral. Opens raise it, "less" lowers it twice as fast. */
export function interest(p: FeedPrefs, topic: FeedTopic): number {
  const c = p.topics[topic];
  if (!c) return 1;
  return Math.min(INTEREST_MAX, Math.max(INTEREST_MIN, 1 + OPEN_WEIGHT * c.open - LESS_WEIGHT * c.less));
}

/** True once the user has given any signal (shows the reset link). */
export const hasLearned = (p: FeedPrefs) => FEED_TOPICS.some((t) => (p.topics[t]?.open ?? 0) > 0 || (p.topics[t]?.less ?? 0) > 0);

/**
 * Rank candidates for this person. `incomeMinor` scales "how much is at
 * stake" (10 % of income or more counts as big); without income, impact
 * falls back to a neutral 0.5.
 */
export function rankFeed<C extends FeedCandidate>(items: readonly C[], p: FeedPrefs, monthKey: string, incomeMinor: number, size = FEED_SIZE): Ranked<C>[] {
  const prefs = agePrefs(p, monthKey);
  const out: Ranked<C>[] = [];
  for (const item of items) {
    const urgent = item.urgency >= URGENT;
    if (!urgent && prefs.hidden[item.id] === monthKey) continue;
    const impact = incomeMinor > 0 ? Math.min(1, item.impactMinor / (incomeMinor * 0.1)) : 0.5;
    // A floor, so what the person cares about can lift a quiet card above a louder one.
    const relevance = 0.2 + 0.5 * item.urgency + 0.3 * impact;
    const w = interest(prefs, item.topic);
    // Urgent: learning can lift but never lower it, and it sorts above the rest.
    const score = urgent ? 10 + relevance * Math.max(1, w) : relevance * w;
    const reason: FeedReason = urgent ? 'soon' : w >= 1.3 ? 'interest' : impact >= 1 ? 'big' : 'ahead';
    out.push({ item, score: round2(score * 1000) / 1000, reason, urgent });
  }
  return out.sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id)).slice(0, size);
}

/** Defensive parse of the stored prefs (anything malformed → empty). */
export function parseFeedPrefs(json: string | undefined): FeedPrefs {
  if (!json) return EMPTY_PREFS;
  try {
    const v = JSON.parse(json) as Partial<FeedPrefs> | null;
    if (!v || typeof v !== 'object') return EMPTY_PREFS;
    const topics: FeedPrefs['topics'] = {};
    for (const t of FEED_TOPICS) {
      const c = (v.topics as Record<string, unknown> | undefined)?.[t] as { open?: unknown; less?: unknown } | undefined;
      const open = typeof c?.open === 'number' && Number.isFinite(c.open) ? Math.max(0, c.open) : 0;
      const less = typeof c?.less === 'number' && Number.isFinite(c.less) ? Math.max(0, c.less) : 0;
      if (open || less) topics[t] = { open, less };
    }
    const hidden =
      v.hidden && typeof v.hidden === 'object' && !Array.isArray(v.hidden)
        ? Object.fromEntries(Object.entries(v.hidden).filter((e): e is [string, string] => typeof e[1] === 'string'))
        : {};
    return { month: typeof v.month === 'string' && /^\d{4}-\d{2}$/.test(v.month) ? v.month : '', topics, hidden };
  } catch {
    return EMPTY_PREFS;
  }
}
