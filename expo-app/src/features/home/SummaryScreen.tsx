import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { guidance, isViewingCurrentMonth, spends, weeklyReviewDue } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, Row, runGuarded, Screen, T } from '../../ui/components';
import { NextStepCard } from './Guidance';
import { HeroHeader } from '../../ui/heroBand';
import { Reveal } from '../../ui/motion';
import { Section } from './Section';
import { MonthCard } from './MonthCard';
import { AskBar } from './AskBar';
import { WeeklyReviewCard } from './WeeklyReviewCard';
import { ForYou } from './ForYou';
import { Overview } from './Overview';

/*
 * «ملخصك» (D-116): what used to fill the home screen below the number. The
 * home now answers one question (how much can I spend today) and logs; the
 * month's picture, the next step, «For you», the week and the tiles live here.
 *
 * Earlier notes, Home v2 (D-064). One question per band, in the order people ask them:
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
export default function SummaryScreen() {
  const st = useAppState();
  const c = useController();
  const { s } = useUi();
  const current = isViewingCurrentMonth(st);
  // D-095: alerts live in the next-step card; home no longer repeats them in a second list.
  const [copying, setCopying] = useState(false);
  const [more, setMore] = useState(false);
  const steps = guidance(st, { emergency: s.emergencyGoalName, season: s.seasonGoalName });
  const top = steps[0];
  const budgeted = spends(st).filter((x) => x.limitMinor != null);


  return (
    <View style={{ flex: 1 }}>
      <Screen testID="summary">
        <HeroHeader title={s.summaryTitle} month={false} overlap={false} />
        {/* D-087: the cards settle in one after another (skipped under reduce motion). */}
        <Reveal index={1}>
          <MonthCard />
        </Reveal>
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

        {/* D-130: three figures and one step above; everything else is one tap further, not a long scroll.
            Budgets are a tab (D-128) and Home names the one that needs a look (D-129), so no budget list here. */}
        <Button
          kind="text"
          icon={more ? 'close' : 'summary'}
          label={more ? s.summaryLess : s.summaryMore}
          onPress={() => setMore(!more)}
          testID="summary.more"
          style={{ alignSelf: 'center' }}
        />
        {more && current && <AskBar />}
        {more && current && <ForYou />}
        {more && <Overview noBudgets={budgeted.length === 0} />}
      </Screen>
    </View>
  );
}
