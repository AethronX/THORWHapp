import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { spendUsage } from '../../domain/models';
import { guidance, isViewingCurrentMonth, spends, weeklyReviewDue } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, LabeledProgress, Row, runGuarded, Screen, SectionTitle, T } from '../../ui/components';
import { categoryLabel } from '../../ui/format';
import { NextStepCard } from '../../ui/Guidance';
import { Reveal } from '../../ui/motion';
import { Section } from './Section';
import { HomeTop } from './HomeTop';
import { MonthCard } from './MonthCard';
import { RecentCard } from './RecentCard';
import { AskBar } from './AskBar';
import { WeeklyReviewCard } from './WeeklyReviewCard';
import { QuickBar } from './QuickBar';
import { ForYou } from './ForYou';
import { WeekCard } from './WeekCard';
import { Overview } from './Overview';

/*
 * Home v2 (D-064). One question per band, in the order people ask them:
 *   1. How much can I spend today?          → the hero: ONE large number.
 *   2. What do I want to know?              → a search-style Ask bar.
 *   3. What should I do now?                → the next step (one decision).
 *   4. Log it                               → round one-tap shortcuts.
 *   5. What is coming that matters to me?   → «For you», a swipeable row.
 *   6. Where do I stand overall?            → a grid of short tiles.
 * The previous home stacked thirteen cards of equal weight; six separate
 * "status" cards are now one grid of tiles, each a label, a short value and
 * one tap to its screen.
 */
export default function Dashboard() {
  const st = useAppState();
  const c = useController();
  const { s, money } = useUi();
  const current = isViewingCurrentMonth(st);
  // D-095: alerts live in the next-step card; home no longer repeats them in a second list.
  const [copying, setCopying] = useState(false);
  const steps = guidance(st, { emergency: s.emergencyGoalName, season: s.seasonGoalName });
  const top = steps[0];
  const budgeted = spends(st).filter((x) => x.limitMinor != null);
  const attention = budgeted.filter((x) => (spendUsage(x) ?? 0) >= 0.8);
  const named = top?.kind === 'overBudget' ? top.categoryId : null;
  const urgent = attention.filter((x) => x.category.id !== named);


  return (
    <View style={{ flex: 1 }}>
      <Screen testID="dashboard">
        <HomeTop />
        {/* D-087: the cards settle in one after another (skipped under reduce motion). */}
        <Reveal index={1}>
          <MonthCard />
        </Reveal>
        {/* Logging is the daily job: one tap sits right under the month, not below the fold. */}
        {current && (
          <Reveal index={2}>
            <QuickBar />
          </Reveal>
        )}
        {current && weeklyReviewDue(st) && (
          <Reveal index={3}>
            <WeeklyReviewCard />
          </Reveal>
        )}
        <Reveal index={3}>
          <NextStepCard items={steps} />
        </Reveal>

        {/* The next step already says "add income" — keep this card only for its "copy last month" shortcut. */}
        {st.incomes.length === 0 && (st.previousMonthHasIncome || top?.kind !== 'addIncome') && (
          <Section title={s.income}>
            <T testID="dashboard.incomePrompt">{st.previousMonthHasIncome && isViewingCurrentMonth(st) ? s.newMonthIncome : s.noIncomeYet}</T>
            <Row style={{ flexWrap: 'wrap' }}>
              {st.previousMonthHasIncome && (
                <Button
                  kind="tonal"
                  label={s.copyLastMonthIncome}
                  disabled={copying}
                  onPress={async () => {
                    setCopying(true);
                    await runGuarded(c.copyIncomeFromPreviousMonth, s.errGeneric);
                    setCopying(false);
                  }}
                  testID="dashboard.copyIncome"
                />
              )}
              <Button kind="outlined" label={s.addIncome} onPress={() => router.push('/income')} testID="dashboard.addIncome" />
            </Row>
          </Section>
        )}

        <Reveal index={4}>
          <RecentCard />
        </Reveal>

        {/* D-107: a budget that needs a look is action, not reading — it sits with the essentials,
            minus the one the next-step card already names, so nothing is said twice. */}
        {urgent.length > 0 && (
          <Section title={s.budgetsTitle} action={<Button size="sm" kind="text" label={s.seeAll} onPress={() => router.push('/budgets')} testID="dashboard.budgets" />}>
            {urgent.map((x) => (
              <LabeledProgress
                key={x.category.id}
                budget
                value={spendUsage(x) ?? 0}
                label={categoryLabel(x.category, s)}
                trailing={x.spentMinor > x.limitMinor! ? s.overBy(money(x.spentMinor - x.limitMinor!)) : s.budgetUsage(money(x.spentMinor), money(x.limitMinor!))}
              />
            ))}
          </Section>
        )}


        {/* The essentials end here; the rest is there for whoever scrolls on (D-089). */}
        <SectionTitle>{s.homeMore}</SectionTitle>
        {current && <AskBar />}
        {current && <ForYou />}

        {budgeted.length > 0 && urgent.length === 0 && (
          <Section title={s.budgetsTitle} action={<Button size="sm" kind="text" label={s.seeAll} onPress={() => router.push('/budgets')} testID="dashboard.budgets" />}>
            <T muted testID="dashboard.budgetsOk">
              {attention.length === 0 ? s.budgetsAllOk(budgeted.length) : s.budgetsSeeNext}
            </T>
          </Section>
        )}

        {current && <WeekCard />}

        <Overview noBudgets={budgeted.length === 0} />
      </Screen>
    </View>
  );
}
