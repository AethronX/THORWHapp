import { View } from 'react-native';

import { isViewingCurrentMonth } from '../../state/selectors';
import { useAppState, useUi } from '../../ui/AppContext';
import { router } from 'expo-router';
import { Button, Screen } from '../../ui/components';
import { Reveal } from '../../ui/motion';
import { HomeSections } from './HomeSections';
import { HomeTop } from './HomeTop';
import { QuickBar } from './QuickBar';
import { RecentCard } from './RecentCard';

/*
 * Home (D-116, D-125): one number, one way to log, the sections the user
 * chose (a short default) and the latest records. The month's picture, the next step and everything else are one tap
 * away in «ملخصك» (the first row of «ملفك», and the number's own link).
 */
export default function Dashboard() {
  const st = useAppState();
  const { s } = useUi();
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
        {/* D-125: the sections the user chose (by default the month in a line and what is coming up). */}
        <Reveal index={2}>
          <HomeSections />
        </Reveal>
        <Reveal index={3}>
          <RecentCard />
        </Reveal>
        {current && (
          <Button size="sm" kind="text" icon="summary" label={s.homeCustomize} onPress={() => router.push('/home-sections')} testID="home.customize" style={{ alignSelf: 'center' }} />
        )}
      </Screen>
    </View>
  );
}
