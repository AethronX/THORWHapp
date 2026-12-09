import { View } from 'react-native';

import { isViewingCurrentMonth } from '../../state/selectors';
import { useAppState } from '../../ui/AppContext';
import { Screen } from '../../ui/components';
import { Reveal } from '../../ui/motion';
import { Attention, MonthLine, NetWorth } from './HomeSections';
import { HomeTop } from './HomeTop';
import { QuickBar } from './QuickBar';
import { RecentCard } from './RecentCard';
import { WeekCard } from './WeekCard';

/*
 * Home (D-129, replaces D-125's opt-in sections). One fixed order that answers
 * the four questions people open a money app with, each part only once:
 *   the day's number (what is left for today) and one way to log it,
 *   كم أملك (net worth), كم أنفقت / كم تبقى (the month), one chart (the last
 *   7 days), ما يحتاج انتباهي (one item), and the latest records.
 * A part with nothing real to show is not drawn, so a new user sees the
 * number, logging and one first step — no zeros, no empty chart.
 */
export default function Dashboard() {
  const st = useAppState();
  const current = isViewingCurrentMonth(st);
  const hasSpending = st.expenses.length > 0;
  return (
    <View style={{ flex: 1 }}>
      <Screen testID="dashboard">
        <HomeTop />
        {current && (
          <Reveal index={1}>
            <QuickBar />
          </Reveal>
        )}
        <Reveal index={2}>
          <NetWorth />
        </Reveal>
        <Reveal index={2}>
          <MonthLine />
        </Reveal>
        {current && hasSpending && (
          <Reveal index={3}>
            <WeekCard />
          </Reveal>
        )}
        <Reveal index={3}>
          <Attention />
        </Reveal>
        <Reveal index={4}>
          <RecentCard />
        </Reveal>
      </Screen>
    </View>
  );
}
