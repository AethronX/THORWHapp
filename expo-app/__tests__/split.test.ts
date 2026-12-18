/** @jest-environment node */
import { balances, cleanFriendNames, expenseProblem, groupSummary, ME, owedToMe, parseSplitGroups, serializeSplitGroups, settlePlan, shares, type SplitGroup } from '../src/domain/split';

const day = { year: 2027, month: 1, day: 10 };
const members = [{ id: ME, name: '' }, { id: 'a', name: 'أحمد' }, { id: 'b', name: 'سالم' }, { id: 'c', name: 'خالد' }];
const g = (expenses: SplitGroup['expenses'], settlements: SplitGroup['settlements'] = []): SplitGroup => ({ id: 'g', name: 'صلالة', members, expenses, settlements, createdDay: day });
const ex = (id: string, amountMinor: number, paidBy: string, among: string[]) => ({ id, title: id, amountMinor, paidBy, among, day });
const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);

test('shares add up exactly; leftover baisas go in member order', () => {
  const s = shares({ amountMinor: 100, among: ['c', ME, 'a'] }, members.map((m) => m.id));
  expect([...s.entries()]).toEqual([[ME, 34], ['a', 33], ['c', 33]]);
  expect(sum(s)).toBe(100);
});

test('balances sum to zero; a treat («عليّ») owes nobody anything', () => {
  const grp = g([ex('hotel', 400000, ME, [ME, 'a', 'b', 'c']), ex('dinner', 60000, 'a', [ME, 'a', 'b']), ex('gift', 30000, 'b', ['b'])]);
  const b = balances(grp);
  expect(sum(b)).toBe(0);
  expect(b.get(ME)).toBe(400000 - 100000 - 20000);
  expect(b.get('b')).toBe(-100000 - 20000); // the gift changes nothing for b
  expect(groupSummary(grp)).toMatchObject({ totalMinor: 490000, myShareMinor: 120000, myNetMinor: 280000, settled: false });
});

test('settle plan: fewest transfers, everyone ends even', () => {
  const grp = g([ex('hotel', 400000, ME, [ME, 'a', 'b', 'c']), ex('car', 120000, 'a', [ME, 'a', 'b', 'c'])]);
  const plan = settlePlan(grp);
  expect(plan.length).toBeLessThanOrEqual(members.length - 1);
  const after = g(grp.expenses, plan.map((t, i) => ({ id: `s${i}`, ...t, day })));
  expect([...balances(after).values()].every((v) => v === 0)).toBe(true);
  expect(groupSummary(after).settled).toBe(true);
  expect(settlePlan(after)).toEqual([]);
});

test('a recorded repayment moves both sides', () => {
  const grp = g([ex('x', 300, ME, [ME, 'a', 'b'])], [{ id: 's', from: 'a', to: ME, amountMinor: 100, day }]);
  expect(balances(grp).get(ME)).toBe(100);
  expect(balances(grp).get('a')).toBe(0);
  expect(owedToMe([grp])).toBe(100);
});

test('validation and names', () => {
  const grp = g([]);
  expect(expenseProblem(grp, { title: '', amountMinor: 1, paidBy: ME, among: [ME] })).toBe('title');
  expect(expenseProblem(grp, { title: 't', amountMinor: 0, paidBy: ME, among: [ME] })).toBe('amount');
  expect(expenseProblem(grp, { title: 't', amountMinor: 1, paidBy: 'z', among: [ME] })).toBe('payer');
  expect(expenseProblem(grp, { title: 't', amountMinor: 1, paidBy: ME, among: [] })).toBe('among');
  expect(expenseProblem(grp, { title: 't', amountMinor: 1, paidBy: ME, among: [ME, ME] })).toBe('among');
  expect(cleanFriendNames([' أحمد ', '', 'أحمد', 'سالم'])).toEqual(['أحمد', 'سالم']);
});

test('storage round-trips and drops broken rows', () => {
  const grp = g([ex('x', 300, ME, [ME, 'a'])], [{ id: 's', from: 'a', to: ME, amountMinor: 150, day }]);
  expect(parseSplitGroups(serializeSplitGroups([grp]))).toEqual([grp]);
  const broken = { ...grp, expenses: [...grp.expenses, ex('bad', 5, 'zz', [ME]), { ...ex('neg', -5, ME, [ME]) }] };
  expect(parseSplitGroups(JSON.stringify([broken, { id: 'x' }, null]))[0].expenses).toHaveLength(1);
  expect(parseSplitGroups('nope')).toEqual([]);
  expect(parseSplitGroups(JSON.stringify([{ ...grp, members: [{ id: 'a', name: 'x' }] }]))).toEqual([]);
});
