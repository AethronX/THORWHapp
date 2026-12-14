import { View } from 'react-native';

import { isViewingCurrentMonth } from '../../state/selectors';
import { useAppState } from '../../ui/AppContext';
import { Screen } from '../../ui/components';
import { Reveal } from '../../ui/motion';
import { type HomeSection, isShown } from '../../domain/homeLayout';
import { Attention } from './HomeSections';
import { HomeTop } from './HomeTop';
import { WeekStamps } from './WeekStamps';
import { QuickBar } from './QuickBar';
import { RecentCard } from './RecentCard';
import { RichHero } from './rich/RichHero';
import { SetupCard, TodayCard } from './TodayCard';
import { RichAccounts, RichCategories, RichRecent, RichSummary } from './rich/RichSections';

/*
 * Home (D-129, replaces D-125's opt-in sections). One fixed order that answers
 * the four questions people open a money app with, each part only once:
 *   the headline (what is left, itemised under it, D-146/D-147: the month is not repeated in a card) and one way to log it,
 *   كم أملك (net worth), كم أنفقت / كم تبقى (the month), one chart (the last
 *   7 days), ما يحتاج انتباهي (one item), and the latest records.
 * A part with nothing real to show is not drawn, so a new user sees the
 * number, logging and one first step — no zeros, no empty chart.
 */
export default function Dashboard() {
  const st = useAppState();
  const current = isViewingCurrentMonth(st);
  // D-232: each section can be turned off in «تخصيص الرئيسية»; the default shows everything this style draws.
  const on = (id: HomeSection) => isShown(st.homeLayout, id);
  // D-212 (trial): the detailed home from the owner's mock-up, chosen in Settings.
  if (st.homeStyle === 'rich')
    return (
      <View style={{ flex: 1 }}>
        <Screen testID="dashboard">
          <RichHero />
          {/* D-226: one headline (the hero), then today and the week, then the one next setup step. */}
          {on('today') && (
            <Reveal index={1}>
              <TodayCard />
            </Reveal>
          )}
          {on('setup') && (
            <Reveal index={1}>
              <SetupCard />
            </Reveal>
          )}
          {/* D-223 order: net worth → accounts money → budget left (hero), the month, accounts, categories, latest, alerts. */}
          {on('month') && (
            <Reveal index={1}>
              <RichSummary />
            </Reveal>
          )}
          {on('accounts') && (
            <Reveal index={2}>
              <RichAccounts />
            </Reveal>
          )}
          {on('categories') && (
            <Reveal index={3}>
              <RichCategories />
            </Reveal>
          )}
          {on('recent') && (
            <Reveal index={4}>
              <RichRecent />
            </Reveal>
          )}
          {on('attention') && (
            <Reveal index={5}>
              <Attention />
            </Reveal>
          )}
        </Screen>
      </View>
    );
  return (
    <View style={{ flex: 1 }}>
      <Screen testID="dashboard">
        <HomeTop />
        {on('today') && (
          <Reveal index={1}>
            <TodayCard />
          </Reveal>
        )}
        {on('setup') && (
          <Reveal index={1}>
            <SetupCard />
          </Reveal>
        )}
        {/* D-206: the simplest home — the number, one-tap logging, the one thing to watch, the latest records, a small streak strip. */}
        {current && on('quick') && (
          <Reveal index={1}>
            <QuickBar />
          </Reveal>
        )}
        {on('attention') && (
          <Reveal index={2}>
            <Attention />
          </Reveal>
        )}
        {on('recent') && (
          <Reveal index={3}>
            <RecentCard />
          </Reveal>
        )}
        {current && on('week') && (
          <Reveal index={4}>
            <WeekStamps />
          </Reveal>
        )}
      </Screen>
    </View>
  );
}
