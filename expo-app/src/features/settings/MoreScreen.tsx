import { router } from 'expo-router';
import { useState } from 'react';

import { Pressable } from 'react-native';

import { dayToDate } from '../../core/dates';
import { backupIsDue } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, Card, Row, runGuarded, Screen, T } from '../../ui/components';
import { HeroHeader } from '../../ui/heroBand';
import { MIN_TAP, Space } from '../../ui/theme';
import { runJsonBackup } from './exportData';
import { NavRow } from './settingsRows';

/**
 * «المزيد» (D-128): the fifth tab. Every page that is not a tab, in three
 * named groups, and the settings as one row at the end — a list of doors,
 * not a wall of switches. Nothing here is also a tab.
 */
export default function More() {
  const { s, p } = useUi();
  const st = useAppState();
  const c = useController();
  const backupDue = backupIsDue(st, dayToDate(st.today).getTime());
  // D-169: five doors everyone needs; the rest sit behind one quiet row, so nobody meets a wall of options.
  const [more, setMore] = useState(false);
  const go = (to: Parameters<typeof router.push>[0]) => () => router.push(to);
  return (
    <Screen testID="more">
      <HeroHeader title={s.navMore} month={false} overlap={false} />
      {backupDue && (
        <Card title={s.backupDueTitle} testID="more.backup">
          <T variant="small" muted>
            {s.backupDueBody}
          </T>
          <Button label={s.backupNow} icon="check" onPress={() => runGuarded(async () => void (await runJsonBackup(c, s.exportTitle)), s.errGeneric)} testID="more.backup.now" />
        </Card>
      )}
      <Card>
        <NavRow icon="wallet" label={s.budgetsScreenTitle} onPress={go('/budgets')} testID="more.budgets" />
        <NavRow icon="goals" label={s.navGoals} onPress={go('/goals')} testID="more.goals" />
        <NavRow icon="coins" label={s.accTitle} onPress={go('/accounts')} testID="more.accounts" />
        <NavRow icon="calendar" label={s.fixedTitle} onPress={go('/recurring')} testID="more.recurring" />
        <NavRow icon="message" label={s.askTitle} onPress={go('/ask')} testID="more.ask" />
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
            <NavRow icon="guide" label={s.guideTitle} onPress={go('/guide')} testID="more.guide" />
            <NavRow icon="plan" label={s.openPlan} onPress={go('/plan')} testID="more.plan" />
          </Card>
        </>
      )}
    </Screen>
  );
}
