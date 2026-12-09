import { View } from 'react-native';

import { isViewingCurrentMonth } from '../../state/selectors';
import { useAppState } from '../../ui/AppContext';
import { Screen } from '../../ui/components';
import { Reveal } from '../../ui/motion';
import { HomeTop } from './HomeTop';
import { QuickBar } from './QuickBar';
import { RecentCard } from './RecentCard';

/*
 * Home (D-116): one number, one way to log, the latest records. Nothing to
 * read. The month's picture, the next step and everything else are one tap
 * away in «ملخصك» (the first row of «ملفك», and the number's own link).
 */
export default function Dashboard() {
  const st = useAppState();
  const current = isViewingCurrentMonth(st);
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
          <RecentCard />
        </Reveal>
      </Screen>
    </View>
  );
}
