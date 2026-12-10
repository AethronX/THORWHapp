import { router } from 'expo-router';
import { useState } from 'react';

import { Pressable } from 'react-native';

import { useUi } from '../../ui/AppContext';
import { Card, Row, Screen, T } from '../../ui/components';
import { HeroHeader } from '../../ui/heroBand';
import { MIN_TAP, Space } from '../../ui/theme';
import { NavRow } from './settingsRows';

/**
 * «المزيد» (D-128): the fifth tab. Every page that is not a tab, in three
 * named groups, and the settings as one row at the end — a list of doors,
 * not a wall of switches. Nothing here is also a tab.
 */
export default function More() {
  const { s, p } = useUi();
  // D-169: five doors everyone needs; the rest sit behind one quiet row, so nobody meets a wall of options.
  const [more, setMore] = useState(false);
  const go = (to: Parameters<typeof router.push>[0]) => () => router.push(to);
  return (
    <Screen testID="more">
      <HeroHeader title={s.navMore} month={false} overlap={false} />
      <Card>
        <NavRow icon="summary" label={s.summaryTitle} onPress={go('/summary')} testID="more.summary" />
        <NavRow icon="coins" label={s.wealthOpen} onPress={go('/wealth')} testID="more.wealth" />
        <NavRow icon="calendar" label={s.fixedTitle} onPress={go('/recurring')} testID="more.recurring" />
        <NavRow icon="message" label={s.askTitle} onPress={go('/ask')} testID="more.ask" />
        <NavRow icon="guide" label={s.guideTitle} onPress={go('/guide')} testID="more.guide" />
        <NavRow icon="settings" label={s.navSettings} hint={s.moreSettingsHint} onPress={go('/settings')} testID="more.settings" />
      </Card>
      <Pressable testID="more.advanced" accessibilityRole="button" accessibilityState={{ expanded: more }} onPress={() => setMore((v) => !v)} style={{ minHeight: MIN_TAP, justifyContent: 'center' }}>
        <Row gap={Space.xs} style={{ justifyContent: 'center' }}>
          <T variant="label" color={p.primary}>
            {more ? s.moreAdvancedHide : s.moreAdvanced}
          </T>
        </Row>
      </Pressable>
      {more && (
        <>
          <Card title={s.moreMoney}>
            <NavRow icon="chartUp" label={s.investTitle} onPress={go('/invest')} testID="more.invest" />
            <NavRow icon="freedom" label={s.freedomTitle} onPress={go('/freedom')} testID="more.freedom" />
          </Card>
          <Card title={s.moreInsights}>
            <NavRow icon="analytics" label={s.navAnalytics} onPress={go('/analytics')} testID="more.analytics" />
            <NavRow icon="calendar" label={s.reviewTitle} onPress={go('/review')} testID="more.review" />
            <NavRow icon="handCoins" label={s.moneyTitle} onPress={go('/money')} testID="more.money" />
            <NavRow icon="sparkle" label={s.personaTitle} onPress={go('/persona')} testID="more.persona" />
          </Card>
          <Card title={s.moreLearn}>
            <NavRow icon="book" label={s.principlesTitle} onPress={go('/principles')} testID="more.principles" />
            <NavRow icon="plan" label={s.openPlan} onPress={go('/plan')} testID="more.plan" />
          </Card>
        </>
      )}
    </Screen>
  );
}
