import { View } from 'react-native';
import { Space } from '../../ui/theme';

import { isViewingCurrentMonth } from '../../state/selectors';
import { useAppState } from '../../ui/AppContext';
import { Screen } from '../../ui/components';
import { Reveal } from '../../ui/motion';
import { Attention } from './HomeSections';
import { HomeTop } from './HomeTop';
import { WeekStamps } from './WeekStamps';
import { QuickBar } from './QuickBar';
import { PendingRow } from './PendingRow';
import { RecentCard } from './RecentCard';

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
  return (
    <View style={{ flex: 1 }}>
      <Screen testID="dashboard">
        <HomeTop />
        {/* D-206: the simplest home — the number, one-tap logging, the one thing to watch, the latest records, a small streak strip. */}
        {current && (
          <Reveal index={1}>
            <View style={{ gap: Space.md }}>
              <QuickBar />
              <PendingRow />
            </View>
          </Reveal>
        )}
        <Reveal index={2}>
          <Attention />
        </Reveal>
        <Reveal index={3}>
          <RecentCard />
        </Reveal>
        {current && (
          <Reveal index={4}>
            <WeekStamps />
          </Reveal>
        )}
      </Screen>
    </View>
  );
}
