import Constants from 'expo-constants';
import { router } from 'expo-router';
import { PlusConfig } from '../../domain/plus';
import { Alert, Pressable, View } from 'react-native';

import type { Locale, ThemeMode } from '../../state/appController';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { COUNTRIES, countryForCurrency } from '../../core/countries';
import { countryName, currencySymbol, hasNewSign , categoryLabel } from '../../ui/format';
import { Button, Card, confirm, DangerZone, Icon, Row, runGuarded, Screen, SectionTitle, T } from '../../ui/components';
import { clearExportCache, pickBackupText, shareExpensesCsv, shareJsonBackup } from './exportData';
import { parseBackup } from '../../domain/backup';
import { SCHEMA_VERSION } from '../../data/schema';
import { showToast } from '../../ui/toast';
import { haptic } from '../../ui/feedback';
import { authenticate, canUseLock } from '../../ui/lock';
import { IconSize, MIN_TAP, Space } from '../../ui/theme';
import { NavRow, Segmented, ToggleRow } from './settingsRows';
import { HeroHeader } from '../../ui/heroBand';

export default function Settings() {
  const st = useAppState();
  const c = useController();
  const { s, p } = useUi();

  async function toggleLock(on: boolean) {
    if (!(await canUseLock())) {
      Alert.alert(s.appLock, s.lockUnavailable);
      return;
    }
    // Confirm it's the owner — both to turn on and to turn off.
    if (!(await authenticate(s.unlockPrompt, s.cancel))) return;
    haptic.success();
    await runGuarded(() => c.setAppLock(on), s.errGeneric);
  }

  /**
   * Restore (D-058): read → validate → show exactly what will replace what →
   * one confirmed, all-or-nothing write. A bad file never gets as far as the
   * question, and a failed write leaves today's data as it was.
   */
  async function doRestore() {
    const text = await pickBackupText().catch(() => null);
    if (text == null) return;
    const parsed = parseBackup(text, SCHEMA_VERSION);
    if (!parsed.ok) {
      Alert.alert(s.restoreBackup, s.restoreFailed[parsed.reason]);
      return;
    }
    const yes = await confirm({
      title: s.restoreConfirmTitle,
      body: s.restoreConfirmBody(parsed.counts.expenses, parsed.counts.incomes, parsed.counts.goals, parsed.exportedAt.slice(0, 10)),
      confirmLabel: s.restoreConfirmAction,
      cancelLabel: s.cancel,
      destructive: true,
    });
    if (!yes) return;
    try {
      await c.restoreBackup(text);
      haptic.success();
      showToast({ message: s.restoreDone });
    } catch {
      Alert.alert(s.restoreBackup, s.restoreWriteFailed);
    }
  }

  async function doExport(kind: 'json' | 'csv') {
    await runGuarded(async () => {
      const tables = await c.exportTables();
      const ok =
        kind === 'json'
          ? await shareJsonBackup(tables, new Date(), s.exportTitle)
          : await shareExpensesCsv({
              tables,
              currency: st.currency,
              header: s.csvHeader,
              categoryName: (id) => {
                const cat = st.categoriesById.get(id);
                return cat ? categoryLabel(cat, s) : '';
              },
              now: new Date(),
              title: s.exportTitle,
            });
      if (!ok) Alert.alert(s.exportTitle, s.exportUnavailable);
    }, s.errGeneric);
  }

  async function deleteAll() {
    const yes = await confirm({
      title: s.deleteAllConfirmTitle,
      body: s.deleteAllConfirmBody,
      confirmLabel: s.deleteAllConfirmAction,
      cancelLabel: s.cancel,
      destructive: true,
    });
    if (yes) {
      clearExportCache();
      await runGuarded(() => c.deleteAllData(), s.errGeneric);
    }
  }

  return (
    <Screen testID="settings">
      <HeroHeader title={s.navProfile} month={false} />
      {/* D-116: every page of the app, one tap away; the tab bar keeps only home and expenses. */}
      <Card title={s.profilePages}>
        <NavRow icon="summary" label={s.summaryTitle} onPress={() => router.push('/summary')} testID="settings.summary" />
        <NavRow icon="analytics" label={s.navAnalytics} onPress={() => router.push('/analytics')} testID="settings.analytics" />
        <NavRow icon="goals" label={s.navGoals} onPress={() => router.push('/goals')} testID="settings.goals" />
        <NavRow icon="wallet" label={s.budgetsScreenTitle} onPress={() => router.push('/budgets')} testID="settings.budgets" />
        <NavRow icon="income" label={s.manageIncome} onPress={() => router.push('/income')} testID="settings.income" />
        <NavRow icon="catOther" label={s.categories} onPress={() => router.push('/categories')} testID="settings.categories" />
      </Card>
      <Card title={s.toolsTitle}>
        <NavRow icon="coins" label={s.wealthOpen} onPress={() => router.push('/wealth')} testID="settings.wealth" />
        <NavRow icon="freedom" label={s.freedomTitle} onPress={() => router.push('/freedom')} testID="settings.freedom" />
        <NavRow icon="chartUp" label={s.investTitle} onPress={() => router.push('/invest')} testID="settings.invest" />
        <NavRow icon="book" label={s.principlesTitle} onPress={() => router.push('/principles')} testID="settings.principles" />
        <NavRow icon="sparkle" label={s.personaTitle} onPress={() => router.push('/persona')} testID="settings.persona" />
        <NavRow icon="handCoins" label={s.moneyTitle} onPress={() => router.push('/money')} testID="settings.money" />
        <NavRow icon="calendar" label={s.reviewTitle} onPress={() => router.push('/review')} testID="settings.review" />
        <NavRow icon="message" label={s.askTitle} onPress={() => router.push('/ask')} testID="settings.ask" />
        <NavRow icon="plan" label={s.openPlan} onPress={() => router.push('/plan')} testID="settings.plan" />
      </Card>
      <SectionTitle>{s.navSettings}</SectionTitle>
      <Card title={s.language}>
        <Segmented<Locale>
          testID="settings.lang"
          value={st.locale}
          options={[
            ['ar', 'العربية'],
            ['en', 'English'],
          ]}
          onChange={(l) => runGuarded(() => c.setLocale(l), s.errGeneric)}
        />
      </Card>
      <Card>
        <NavRow icon="summary" label={s.homeCustomize} onPress={() => router.push('/home-sections')} testID="settings.homeSections" />
      </Card>
      {/* D-124: dark is optional again; light stays the default. */}
      <Card title={s.theme}>
        <Segmented<ThemeMode>
          testID="settings.theme"
          value={st.themeMode}
          options={[
            ['light', s.themeLight],
            ['dark', s.themeDark],
            ['system', s.themeSystem],
          ]}
          onChange={(m) => runGuarded(() => c.setThemeMode(m), s.errGeneric)}
        />
      </Card>
      {st.locale === 'ar' && (
        <Card title={s.digitsLabel}>
          <Segmented<'latn' | 'arab'>
            testID="settings.digits"
            value={st.arabicDigits ? 'arab' : 'latn'}
            options={[
              ['latn', '123'],
              ['arab', '١٢٣'],
            ]}
            onChange={(v) => runGuarded(() => c.setArabicDigits(v === 'arab'), s.errGeneric)}
          />
        </Card>
      )}
      {hasNewSign(st.currency.code) && (
        <Card title={s.currencySignTitle}>
          <Segmented<'new' | 'classic'>
            testID="settings.sign"
            value={st.classicSign ? 'classic' : 'new'}
            options={[
              ['new', `${s.currencySignNew} ${currencySymbol(st.currency, st.locale)}`],
              ['classic', `${s.currencySignClassic} ${currencySymbol(st.currency, st.locale, true)}`],
            ]}
            onChange={(v) => runGuarded(() => c.setClassicSign(v === 'classic'), s.errGeneric)}
          />
        </Card>
      )}
      {/*
       * Where the user lives, chosen explicitly (D-055). The weekend differs
       * across the Arab world — Friday-Saturday in Oman and Saudi Arabia,
       * Saturday-Sunday in the UAE, Morocco, Tunisia, Algeria and Lebanon —
       * and it used to be guessed from the currency, which says nothing about
       * where someone actually is.
       */}
      <Card title={s.countryTitle}>
        <CountryRow />
      </Card>

      <Card>
        <ToggleRow icon="sparkle" label={s.haptics} hint={s.hapticsHint} value={st.haptics} onChange={(v) => runGuarded(() => c.setHaptics(v), s.errGeneric)} testID="settings.haptics" />
        <NavRow icon="message" label={s.notifyTitle} onPress={() => router.push('/notifications')} testID="settings.notifications" />
      </Card>
      <Card>
        {PlusConfig.enabled && <NavRow icon="sparkle" label={s.plusTitle} onPress={() => router.push('/plus')} testID="settings.plus" />}
        <NavRow icon="smart" label={s.yourPlan} onPress={() => router.push('/profile')} testID="settings.profile" />
        <Row style={{ alignItems: 'flex-start' }}>
          <Icon name="currency" color={p.onSurfaceMuted} />
          <View style={{ flex: 1 }}>
            <T>{`${s.currency}: ${st.currency.code}`}</T>
            <T variant="small" muted>
              {s.currencyLockedNote}
            </T>
          </View>
        </Row>
      </Card>
      <Card title={s.privacy}>
        <ToggleRow icon="fingerprint" label={s.appLock} hint={s.appLockHint} value={st.appLock} onChange={toggleLock} testID="settings.appLock" />
        <ToggleRow
          icon="eyeOff"
          label={s.hideAmounts}
          hint={s.hideAmountsHint}
          value={st.hideAmounts}
          onChange={(v) => runGuarded(() => c.setHideAmounts(v), s.errGeneric)}
          testID="settings.hideAmounts"
        />
        <T>{s.privacyBody}</T>
        <View style={{ gap: Space.sm }} testID="settings.export">
          <T variant="subtitle">{s.exportTitle}</T>
          <T variant="small" muted>
            {s.exportBody}
          </T>
          <Row style={{ flexWrap: 'wrap' }} gap={Space.sm}>
            <Button kind="tonal" label={s.exportJson} onPress={() => doExport('json')} testID="settings.exportJson" />
            <Button kind="tonal" label={s.exportCsv} onPress={() => doExport('csv')} testID="settings.exportCsv" />
          </Row>
          <Button kind="outlined" icon="repeat" label={s.restoreBackup} onPress={doRestore} testID="settings.restore" style={{ alignSelf: 'flex-start' }} />
          <T variant="small" muted>
            {s.exportRestoreNote}
          </T>
        </View>
        <DangerZone>
          <Button kind="danger" icon="delete" label={s.deleteAllData} onPress={deleteAll} testID="settings.deleteAll" />
        </DangerZone>
      </Card>
      <Card title={s.profileHelp}>
        <NavRow icon="guide" label={s.guideTitle} onPress={() => router.push('/guide')} testID="settings.guide" />
      </Card>
      <Card title={s.about}>
        <T>{s.aboutBody}</T>
        <T variant="small" muted>
          {`${s.version(Constants.expoConfig?.version ?? '0.1.0')} · build 12`}
        </T>
      </Card>
    </Screen>
  );
}

/** The chosen country as one row (D-076); the full list has its own screen. */
function CountryRow() {
  const st = useAppState();
  const { s, p } = useUi();
  const code = st.country ?? countryForCurrency(st.currency.code)?.code;
  const x = COUNTRIES.find((k) => k.code === code);
  const name = x ? countryName(x.code, st.locale) : '';
  const weekend = x ? (x.weekend[0] === 5 ? s.weekendFriSat : s.weekendSatSun) : '';
  return (
    <Pressable
      testID="settings.country"
      accessibilityRole="button"
      accessibilityLabel={[s.countryTitle, name, weekend].filter(Boolean).join(s.listSep)}
      onPress={() => router.push('/country')}
      style={({ pressed }) => ({ minHeight: MIN_TAP, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}
    >
      <Row>
        <Icon name="flag" color={p.primary} />
        <View style={{ flex: 1 }}>
          <T>{name}</T>
          {weekend !== '' && (
            <T variant="small" muted>
              {weekend}
            </T>
          )}
        </View>
        <Icon name="forward" weight="regular" size={IconSize.md} color={p.onSurfaceMuted} />
      </Row>
    </Pressable>
  );
}
