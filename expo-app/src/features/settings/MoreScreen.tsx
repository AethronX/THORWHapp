import { Features } from '../../domain/features';
import { router } from 'expo-router';
import { useState } from 'react';

import { Pressable, View } from 'react-native';

import { dayFromDate, dayToDate } from '../../core/dates';
import type { ThemeMode } from '../../state/appController';
import { backupIsDue } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, Card, Row, runGuarded, Screen, T } from '../../ui/components';
import { formatDate } from '../../ui/format';
import { HeroHeader } from '../../ui/heroBand';
import { Panel, RowBadge, SectionLabel } from '../../ui/premium';
import { Fin, MIN_TAP, Space } from '../../ui/theme';
import { runJsonBackup } from './exportData';
import { NavRow, Segmented, ToggleRow, useLockToggle } from './settingsRows';

/**
 * «ملفك» (D-128): the fifth tab. Every page that is not a tab, in three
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
  const toggleLock = useLockToggle();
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
      {/* D-217: four named groups — your money, tools, privacy & security, personalisation.
          D-218: one list card per group, every row the same height, hints read out instead of shown. */}
      <SectionLabel title={s.profMoney} testID="more.group.money" />
      <Panel kind="list">
        {/* D-223: accounts left the bar (Home, Activity, +, Budgets, Insights); they open from here and from home. */}
        <NavRow icon="wallet" label={s.navAccounts} onPress={go('/accounts')} testID="more.accounts" />
        <NavRow icon="pie" label={s.budgetsScreenTitle} onPress={go('/budgets')} testID="more.budgets" />
        <NavRow icon="goals" label={s.navGoals} onPress={go('/goals')} testID="more.goals" />
        <NavRow icon="summary" label={s.summaryTitle} onPress={go('/summary')} testID="more.summary" />
        <NavRow icon="coins" label={s.wealthOpen} onPress={go('/wealth')} testID="more.wealth" />
        <NavRow icon="repeat" label={s.fixedTitle} onPress={go('/recurring')} testID="more.recurring" />
        <NavRow icon="calendar" label={s.commitTitle} hint={s.commitMoreHint} quiet onPress={go('/commitments')} testID="more.commitments" />
        <NavRow icon="ciHandshake" label={s.jamTitle} hint={s.jamMoreHint} quiet onPress={go('/jamiya')} testID="more.jamiya" />
        <NavRow icon="ciHandHeart" label={s.zakTitle} hint={s.zakMoreHint} quiet onPress={go('/zakat')} testID="more.zakat" />
        <NavRow icon="ciSuitcase" label={s.splitTitle} hint={s.splitMoreHint} quiet onPress={go('/groups')} testID="more.groups" />
      </Panel>
      <SectionLabel title={s.profTools} testID="more.group.tools" />
      <Panel kind="list">
        <NavRow icon="quick" label={s.autoTitle} hint={s.autoMoreHint} quiet onPress={go('/auto')} testID="more.auto" />
        <NavRow icon="message" label={s.askTitle} onPress={go('/ask')} testID="more.ask" />
        <NavRow icon="catOther" label={s.categories} hint={s.categoriesMoreHint} quiet onPress={go('/categories')} testID="more.categories" />
      </Panel>
      <SectionLabel title={s.profPrivacy} testID="more.group.privacy" />
      <Panel kind="list">
        <ToggleRow icon="eyeOff" label={s.hideAmounts} hint={s.hideAmountsHint} quiet value={st.hideAmounts} onChange={(v) => runGuarded(() => c.setHideAmounts(v), s.errGeneric)} testID="more.hideAmounts" />
        <ToggleRow icon="fingerprint" label={s.appLock} hint={s.appLockHint} quiet value={st.appLock} onChange={toggleLock} testID="more.appLock" />
        <NavRow
          icon="download"
          label={s.backupNow}
          value={st.lastBackupAt ? formatDate(dayFromDate(new Date(st.lastBackupAt)), st.locale) : s.backupNever}
          onPress={() => runGuarded(async () => void (await runJsonBackup(c, s.exportTitle)), s.errGeneric)}
          testID="more.backupRow"
        />
      </Panel>
      <SectionLabel title={s.profPersonal} testID="more.group.personal" />
      <Panel kind="list">
        {/* D-218: appearance one tap away, the same control as in Settings. */}
        <View style={{ minHeight: Fin.row, justifyContent: 'center', gap: Space.sm, paddingVertical: Space.sm }}>
          <Row gap={Space.md}>
            <RowBadge icon={p.dark ? 'moon' : 'sun'} />
            <T variant="subtitle" style={{ flex: 1 }}>
              {s.theme}
            </T>
          </Row>
          <Segmented<ThemeMode>
            testID="more.theme"
            value={st.themeMode}
            options={[
              ['light', s.themeLight],
              ['dark', s.themeDark],
              ['system', s.themeSystem],
            ]}
            onChange={(m) => runGuarded(() => c.setThemeMode(m), s.errGeneric)}
          />
        </View>
        <NavRow icon="settings" label={s.navSettings} hint={s.profPersonalHint} quiet onPress={go('/settings')} testID="more.settings" />
      </Panel>
      <Pressable testID="more.advanced" accessibilityRole="button" accessibilityState={{ expanded: more }} onPress={() => setMore((v) => !v)} style={{ minHeight: MIN_TAP, justifyContent: 'center' }}>
        <Row gap={Space.xs} style={{ justifyContent: 'center' }}>
          <T variant="label" color={p.primary}>
            {more ? s.moreAdvancedHide : s.moreAdvanced}
          </T>
        </Row>
      </Pressable>
      {more && (
        <>
          {Features.investing && (
            <Card title={s.moreMoney}>
              <NavRow icon="chartUp" label={s.investTitle} onPress={go('/invest')} testID="more.invest" />
            </Card>
          )}
          <Card title={s.moreInsights}>
            <NavRow icon="calendar" label={s.reviewTitle} onPress={go('/review')} testID="more.review" />
            <NavRow icon="handCoins" label={s.moneyTitle} onPress={go('/money')} testID="more.money" />
          </Card>
          <Card title={s.moreLearn}>
            <NavRow icon="guide" label={s.guideTitle} onPress={go('/guide')} testID="more.guide" />
            <NavRow icon="plan" label={s.openPlan} onPress={go('/plan')} testID="more.plan" />
          </Card>
        </>
      )}
    </Screen>
  );
}
