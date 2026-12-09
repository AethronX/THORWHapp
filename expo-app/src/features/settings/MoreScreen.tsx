import { router } from 'expo-router';

import { useUi } from '../../ui/AppContext';
import { Card, Screen } from '../../ui/components';
import { HeroHeader } from '../../ui/heroBand';
import { NavRow } from './settingsRows';

/**
 * «المزيد» (D-128): the fifth tab. Every page that is not a tab, in three
 * named groups, and the settings as one row at the end — a list of doors,
 * not a wall of switches. Nothing here is also a tab.
 */
export default function More() {
  const { s } = useUi();
  const go = (to: Parameters<typeof router.push>[0]) => () => router.push(to);
  return (
    <Screen testID="more">
      <HeroHeader title={s.navMore} month={false} overlap={false} />
      <Card title={s.moreMoney}>
        <NavRow icon="coins" label={s.wealthOpen} onPress={go('/wealth')} testID="more.wealth" />
        <NavRow icon="chartUp" label={s.investTitle} onPress={go('/invest')} testID="more.invest" />
        <NavRow icon="freedom" label={s.freedomTitle} onPress={go('/freedom')} testID="more.freedom" />
      </Card>
      <Card title={s.moreInsights}>
        <NavRow icon="summary" label={s.summaryTitle} onPress={go('/summary')} testID="more.summary" />
        <NavRow icon="analytics" label={s.navAnalytics} onPress={go('/analytics')} testID="more.analytics" />
        <NavRow icon="calendar" label={s.reviewTitle} onPress={go('/review')} testID="more.review" />
        <NavRow icon="handCoins" label={s.moneyTitle} onPress={go('/money')} testID="more.money" />
        <NavRow icon="sparkle" label={s.personaTitle} onPress={go('/persona')} testID="more.persona" />
        <NavRow icon="message" label={s.askTitle} onPress={go('/ask')} testID="more.ask" />
      </Card>
      <Card title={s.moreLearn}>
        <NavRow icon="book" label={s.principlesTitle} onPress={go('/principles')} testID="more.principles" />
        <NavRow icon="plan" label={s.openPlan} onPress={go('/plan')} testID="more.plan" />
        <NavRow icon="guide" label={s.guideTitle} onPress={go('/guide')} testID="more.guide" />
      </Card>
      <Card>
        <NavRow icon="settings" label={s.navSettings} hint={s.moreSettingsHint} onPress={go('/settings')} testID="more.settings" />
      </Card>
    </Screen>
  );
}
