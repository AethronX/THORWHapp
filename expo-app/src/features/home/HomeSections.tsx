import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { HomeSection } from '../../domain/homeSections';
import { isGoalReached } from '../../domain/models';
import { availableTotal, expenseTotal, incomeTotal, isViewingCurrentMonth, monthRemaining, spends, upcoming, wealth } from '../../state/selectors';
import { useAppState, useUi } from '../../ui/AppContext';
import { Button, Card, ProgressBar, Row, SectionHeader, T } from '../../ui/components';
import { categoryLabel } from '../../ui/format';
import { Space } from '../../ui/theme';

/*
 * Optional Home sections (D-125). Each one is short, answers one question and
 * opens the page that holds the detail. A section with nothing real to show
 * renders nothing: no empty chart, no zero dressed up as a fact.
 */

/** «هذا الشهر»: income, spent and left, in one line of three figures. */
function MonthLine() {
  const st = useAppState();
  const { s, money, say } = useUi();
  const income = incomeTotal(st);
  const spent = expenseTotal(st);
  if (income === 0 && spent === 0) return null;
  const left = availableTotal(st) > 0 ? monthRemaining(st) : null;
  // Rows, not columns: three amounts side by side clip on a 360 pt phone (seen in the D-125 screenshots).
  const cell = (label: string, value: string, testID: string, strong = false) => (
    <Row testID={testID} style={{ justifyContent: 'space-between', minHeight: 32 }}>
      <T muted={!strong}>{label}</T>
      <T variant={strong ? 'amount' : 'body'}>{value}</T>
    </Row>
  );
  const a11y = say([`${s.homeIncome}: ${money(income)}`, `${s.homeSpent}: ${money(spent)}`, ...(left != null ? [`${s.homeLeft}: ${money(left)}`] : [])].join(s.listSep));
  return (
    <Pressable testID="home.s.month" accessibilityRole="button" accessibilityLabel={`${s.homeMonthTitle}${s.listSep}${a11y}`} onPress={() => router.push('/summary')}>
      <Card style={{ gap: Space.xs }}>
        {cell(s.homeIncome, money(income), 'home.s.month.income')}
        {cell(s.homeSpent, money(spent), 'home.s.month.spent')}
        {left != null && cell(s.homeLeft, money(left), 'home.s.month.left', true)}
      </Card>
    </Pressable>
  );
}

/** «القادم»: the next three instalments or expected bills (D-062), soonest first. */
function Upcoming() {
  const st = useAppState();
  const { s, p, money } = useUi();
  const due = upcoming(st).slice(0, 3);
  if (due.length === 0) return null;
  return (
    <View testID="home.s.upcoming" style={{ gap: Space.md }}>
      <SectionHeader title={s.homeUpcomingTitle} />
      <Card style={{ paddingVertical: Space.sm, gap: 0 }}>
        {due.map((x, i) => {
          const c = x.categoryId != null ? st.categoriesById.get(x.categoryId) : undefined;
          const name = x.name.trim() || (c ? categoryLabel(c, s) : '');
          const line = s.glanceDueItem(name, money(x.amountMinor), x.inDays);
          return (
            <View key={x.key} style={{ minHeight: 48, justifyContent: 'center', borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth, borderTopColor: p.outline }}>
              <T testID={`home.s.upcoming.${i}`}>{x.kind === 'expected' ? s.glanceExpected(line) : line}</T>
            </View>
          );
        })}
      </Card>
    </View>
  );
}

/** «الميزانيات»: the two budgets closest to their limit, or one calm line when all are fine. */
function Budgets() {
  const st = useAppState();
  const { s, money } = useUi();
  if (st.budgets.size === 0) return null;
  const rows = spends(st)
    .filter((x): x is typeof x & { limitMinor: number } => x.limitMinor != null && x.limitMinor > 0)
    .map((x) => ({ x, limit: x.limitMinor, ratio: x.spentMinor / x.limitMinor }))
    .sort((a, b) => b.ratio - a.ratio);
  const near = rows.filter((r) => r.ratio >= 0.8).slice(0, 2);
  return (
    <View testID="home.s.budgets" style={{ gap: Space.md }}>
      <SectionHeader title={s.budgetsTitle} action={<Button size="sm" kind="text" label={s.seeAll} onPress={() => router.push('/budgets')} testID="home.s.budgets.all" />} />
      <Card>
        {near.length === 0 ? (
          <T muted testID="home.s.budgets.ok">
            {s.homeBudgetsOk}
          </T>
        ) : (
          near.map(({ x, limit, ratio }) => (
            <View key={x.category.id} style={{ gap: Space.xs }} testID={`home.s.budget.${x.category.id}`}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T numberOfLines={1} style={{ flexShrink: 1 }}>
                  {categoryLabel(x.category, s)}
                </T>
                <T variant="small" muted>
                  {s.homeOfLimit(money(x.spentMinor), money(limit))}
                </T>
              </Row>
              <ProgressBar value={ratio} tone={ratio >= 1 ? 'danger' : 'caution'} label={`${categoryLabel(x.category, s)}: ${s.homeOfLimit(money(x.spentMinor), money(limit))}`} />
            </View>
          ))
        )}
      </Card>
    </View>
  );
}

/** «الأهداف»: the two active goals nearest to done. */
function Goals() {
  const st = useAppState();
  const { s, money } = useUi();
  const goals = st.goals
    .filter((g) => !g.paused && !isGoalReached(g) && g.targetMinor > 0)
    .sort((a, b) => b.savedMinor / b.targetMinor - a.savedMinor / a.targetMinor)
    .slice(0, 2);
  if (goals.length === 0) return null;
  return (
    <View testID="home.s.goals" style={{ gap: Space.md }}>
      <SectionHeader title={s.navGoals} action={<Button size="sm" kind="text" label={s.seeAll} onPress={() => router.push('/goals')} testID="home.s.goals.all" />} />
      <Card>
        {goals.map((g) => (
          <View key={g.id} style={{ gap: Space.xs }} testID={`home.s.goal.${g.id}`}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T numberOfLines={1} style={{ flexShrink: 1 }}>
                {g.name}
              </T>
              <T variant="small" muted>
                {s.homeOfLimit(money(g.savedMinor), money(g.targetMinor))}
              </T>
            </Row>
            <ProgressBar value={g.savedMinor / g.targetMinor} label={`${g.name}: ${s.homeOfLimit(money(g.savedMinor), money(g.targetMinor))}`} />
          </View>
        ))}
      </Card>
    </View>
  );
}

/** «صافي الثروة»: one figure and what it is made of; hidden until an asset or debt is recorded. */
function NetWorth() {
  const st = useAppState();
  const { s, money, say } = useUi();
  if (st.assets.length === 0 && st.debts.length === 0) return null;
  const w = wealth(st);
  const sub = s.homeNetWorthSub(money(w.assetsMinor), money(w.debtsMinor));
  return (
    <Pressable testID="home.s.netWorth" accessibilityRole="button" accessibilityLabel={say(`${s.homeNetWorth}: ${money(w.netMinor)}${s.listSep}${sub}`)} onPress={() => router.push('/wealth')}>
      <Card>
        <T variant="small" muted>
          {s.homeNetWorth}
        </T>
        <T variant="amount" testID="home.s.netWorth.value">
          {money(w.netMinor)}
        </T>
        <T variant="small" muted>
          {sub}
        </T>
      </Card>
    </Pressable>
  );
}

const RENDER: Record<HomeSection, () => React.ReactElement | null> = { month: MonthLine, upcoming: Upcoming, budgets: Budgets, goals: Goals, netWorth: NetWorth };

/** The sections the user turned on, in the canonical order; current month only (they describe "now"). */
export function HomeSections() {
  const st = useAppState();
  if (!isViewingCurrentMonth(st)) return null;
  return (
    <>
      {st.homeSections.map((k) => {
        const C = RENDER[k];
        return <C key={k} />;
      })}
    </>
  );
}
