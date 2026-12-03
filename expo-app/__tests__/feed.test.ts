/** @jest-environment node */
import { agePrefs, EMPTY_PREFS, type FeedCandidate, hasLearned, interest, learn, parseFeedPrefs, rankFeed } from '../src/domain/feed';

// Synthetic candidates only.
const items: FeedCandidate[] = [
  { id: 'due', topic: 'bills', urgency: 0.9, impactMinor: 150_000 },
  { id: 'runout', topic: 'budgets', urgency: 0.45, impactMinor: 3_000 },
  { id: 'leak', topic: 'saving', urgency: 0.3, impactMinor: 9_000 },
  { id: 'eta', topic: 'goals', urgency: 0.2, impactMinor: 0 },
];
const OCT = '2026-10';
const income = 1_000_000;
const ids = (p = EMPTY_PREFS, month = OCT) => rankFeed(items, p, month, income, 4).map((r) => r.item.id);

test('without signals: urgency and money at stake decide', () => {
  expect(ids()).toEqual(['due', 'runout', 'leak', 'eta']);
  expect(rankFeed(items, EMPTY_PREFS, OCT, income).length).toBe(3);
  expect(rankFeed(items, EMPTY_PREFS, OCT, income)[0]).toMatchObject({ urgent: true, reason: 'soon' });
});

test('opening a topic raises it; "less" lowers it faster', () => {
  let p = learn(EMPTY_PREFS, OCT, 'goals', 'open');
  p = learn(p, OCT, 'goals', 'open');
  p = learn(p, OCT, 'goals', 'open');
  expect(interest(p, 'goals')).toBeCloseTo(1.6);
  expect(ids(p)).toEqual(['due', 'eta', 'runout', 'leak']);
  expect(rankFeed(items, p, OCT, income, 4)[1].reason).toBe('interest');
  const q = learn(EMPTY_PREFS, OCT, 'budgets', 'less');
  expect(interest(q, 'budgets')).toBeCloseTo(0.6);
  expect(ids(q)).toEqual(['due', 'leak', 'eta', 'runout']);
  // Asking counts as half an open.
  expect(interest(learn(EMPTY_PREFS, OCT, 'saving', 'ask'), 'saving')).toBeCloseTo(1.1);
});

test('interest stays within bounds', () => {
  let p = EMPTY_PREFS;
  for (let i = 0; i < 20; i++) p = learn(p, OCT, 'bills', 'less');
  expect(interest(p, 'bills')).toBe(0.25);
  for (let i = 0; i < 40; i++) p = learn(p, OCT, 'goals', 'open');
  expect(interest(p, 'goals')).toBe(2);
});

test('"less" on an item hides it this month only — never an urgent one', () => {
  const p = learn(learn(EMPTY_PREFS, OCT, 'saving', 'less', 'leak'), OCT, 'bills', 'less', 'due');
  expect(ids(p)).toEqual(['due', 'runout', 'eta']);
  expect(ids(p, '2026-11')).toContain('leak');
});

test('old behaviour fades: counts halve each month', () => {
  let p = EMPTY_PREFS;
  for (let i = 0; i < 4; i++) p = learn(p, OCT, 'goals', 'open');
  expect(agePrefs(p, '2026-11').topics.goals).toEqual({ open: 2, less: 0 });
  expect(agePrefs(p, '2027-01').topics.goals).toEqual({ open: 0.5, less: 0 });
  expect(agePrefs(p, '2027-10').topics.goals).toBeUndefined();
  expect(hasLearned(p)).toBe(true);
  expect(hasLearned(EMPTY_PREFS)).toBe(false);
});

test('stored prefs are parsed defensively', () => {
  const p = learn(learn(EMPTY_PREFS, OCT, 'goals', 'open'), OCT, 'saving', 'less', 'leak');
  expect(parseFeedPrefs(JSON.stringify(p))).toEqual(p);
  expect(parseFeedPrefs(undefined)).toEqual(EMPTY_PREFS);
  expect(parseFeedPrefs('not json')).toEqual(EMPTY_PREFS);
  expect(parseFeedPrefs(JSON.stringify({ month: 'x', topics: { goals: { open: 'a', less: -3 }, hack: { open: 9 } }, hidden: [1] }))).toEqual({ month: '', topics: {}, hidden: {} });
});
