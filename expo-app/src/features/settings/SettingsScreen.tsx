import Constants from "expo-constants";
import { useState, type ReactNode } from "react";
import { router } from "expo-router";
import { PlusConfig } from "../../domain/plus";
import { Alert, Pressable, View } from "react-native";

import type { Locale, ThemeMode } from "../../state/appController";
import { useAppState, useController, useUi } from "../../ui/AppContext";
import { COUNTRIES, countryForCurrency } from "../../core/countries";
import {
  countryName,
  currencySymbol,
  formatDate,
  hasNewSign,
  categoryLabel,
} from "../../ui/format";
import { dayFromDate } from "../../core/dates";
import {
  Button,
  Card,
  confirm,
  DangerZone,
  Icon,
  Row,
  runGuarded,
  Screen,
  T,
  InfoTip,
} from "../../ui/components";
import { CYCLE_MAX } from "../../core/cycle";
import { runCsvImport } from "./importFlow";
import {
  clearExportCache,
  pickBackupText,
  runJsonBackup,
  shareExpensesCsv,
  shareTextBackup,
} from "./exportData";
import * as Crypto from "expo-crypto";
import { parseBackup } from "../../domain/backup";
import { usePasswordPrompt } from "./PasswordPrompt";
import { encryptedBackupText, readBackupFile } from "./secureBackup";
import { clearSafetyCopies, latestSafetyCopyDate, readLatestSafetyCopy, writeSafetyCopy } from "./safetyCopy";
import { SCHEMA_VERSION } from "../../data/schema";
import { showToast } from "../../ui/toast";
import { haptic } from "../../ui/feedback";
import { IconSize, MIN_TAP, Space } from "../../ui/theme";
import { NavRow, Segmented, ToggleRow, useLockToggle } from "./settingsRows";

export default function Settings() {
  const st = useAppState();
  const c = useController();
  const { s, p, money } = useUi();

  const toggleLock = useLockToggle();

  /**
   * Restore (D-058): read → validate → show exactly what will replace what →
   * one confirmed, all-or-nothing write. A bad file never gets as far as the
   * question, and a failed write leaves today's data as it was.
   */
  const pwPrompt = usePasswordPrompt();
  const [cryptoBusy, setCryptoBusy] = useState<"encrypt" | "decrypt" | null>(null);

  /** Restore from already-plain backup text: validate, confirm, take a verified safety copy, then one all-or-nothing write. */
  async function restoreFromText(text: string, opts: { confirm: boolean }) {
    const parsed = parseBackup(text, SCHEMA_VERSION);
    if (!parsed.ok) {
      Alert.alert(s.restoreBackup, s.restoreFailed[parsed.reason]);
      return;
    }
    if (opts.confirm) {
      const yes = await confirm({
        title: s.restoreConfirmTitle,
        body: s.restoreConfirmBody(
          parsed.counts.expenses,
          parsed.counts.incomes,
          parsed.counts.goals,
          parsed.exportedAt.slice(0, 10),
        ),
        confirmLabel: s.restoreConfirmAction,
        cancelLabel: s.cancel,
        destructive: true,
      });
      if (!yes) return;
    }
    let safetyFailed = false;
    try {
      await c.restoreBackup(text, {
        beforeReplace: async (current) => {
          try {
            await writeSafetyCopy(current, new Date());
          } catch (e) {
            safetyFailed = true;
            throw e;
          }
        },
      });
      haptic.success();
      showToast({ message: s.restoreDone });
    } catch {
      Alert.alert(s.restoreBackup, safetyFailed ? s.restoreSafetyFailed : s.restoreWriteFailed);
    }
  }

  async function doRestore() {
    const picked = await pickBackupText().catch(() => null);
    if (picked == null) return;
    // D-243: scrypt takes seconds on a phone — say what is happening while it runs.
    const read = await readBackupFile(picked, () =>
      pwPrompt.ask("enter").then((pw) => {
        if (pw != null) setCryptoBusy("decrypt");
        return pw;
      }),
    ).finally(() => setCryptoBusy(null));
    if (!read.ok) {
      if (read.reason !== "cancelled") {
        Alert.alert(
          s.restoreBackup,
          read.reason === "wrongPasswordOrCorrupt" ? s.restoreWrongPassword : s.restoreFailed.malformed,
        );
      }
      return;
    }
    await restoreFromText(read.text, { confirm: true });
  }

  async function doUndoRestore() {
    const text = await readLatestSafetyCopy().catch(() => null);
    if (text == null) {
      Alert.alert(s.restoreSafetyCopy, s.restoreSafetyNone);
      return;
    }
    await restoreFromText(text, { confirm: true });
  }

  async function doExportEncrypted() {
    const pw = await pwPrompt.ask("set");
    if (pw == null) return;
    await runGuarded(async () => {
      const now = new Date();
      setCryptoBusy("encrypt");
      const file = await encryptedBackupText(await c.exportTables(), now, pw, (n) => Crypto.getRandomBytes(n)).finally(() => setCryptoBusy(null));
      const ok = await shareTextBackup(file, now, s.exportTitle);
      if (ok) await c.markBackedUp();
      else Alert.alert(s.exportTitle, s.exportUnavailable);
    }, s.errGeneric);
  }

  async function doExport(kind: "json" | "csv") {
    await runGuarded(async () => {
      const ok =
        kind === "json"
          ? await runJsonBackup(c, s.exportTitle)
          : await shareExpensesCsv({
              tables: await c.exportTables(),
              currency: st.currency,
              header: s.csvHeader,
              categoryName: (id) => {
                const cat = st.categoriesById.get(id);
                return cat ? categoryLabel(cat, s) : "";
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
      await clearSafetyCopies();
      await runGuarded(() => c.deleteAllData(), s.errGeneric);
    }
  }

  return (
    <Screen testID="settings">
      {/* D-128: the settings live on their own page under «ملفك», so the tab shows pages, not switches. */}
      <Card>
        <NavRow
          icon="catOther"
          label={s.categories}
          onPress={() => router.push("/categories")}
          testID="settings.categories"
        />
      </Card>
      {/* One card for how the app looks and reads (D-178); each option keeps its own label. */}
      <Card>
        <Opt title={s.language}>
          <Segmented<Locale>
            testID="settings.lang"
            value={st.locale}
            options={[
              ["ar", "العربية"],
              ["en", "English"],
            ]}
            onChange={(l) => runGuarded(() => c.setLocale(l), s.errGeneric)}
          />
        </Opt>
        <Opt title={s.theme}>
          <Segmented<ThemeMode>
            testID="settings.theme"
            value={st.themeMode}
            options={[
              ["light", s.themeLight],
              ["dark", s.themeDark],
              ["system", s.themeSystem],
            ]}
            onChange={(m) => runGuarded(() => c.setThemeMode(m), s.errGeneric)}
          />
        </Opt>
        <Opt title={s.homeStyle}>
          <Segmented<"simple" | "rich">
            testID="settings.homeStyle"
            value={st.homeStyle}
            options={[
              ["simple", s.homeStyleSimple],
              ["rich", s.homeStyleRich],
            ]}
            onChange={(v) => runGuarded(() => c.setHomeStyle(v), s.errGeneric)}
          />
        </Opt>
        <NavRow icon="home" label={s.customizeHome} hint={s.customizeHomeHint} quiet onPress={() => router.push("/customize-home")} testID="settings.customizeHome" />
        <Opt title={s.textSizeTitle}>
          <Segmented<string>
            testID="settings.textScale"
            value={String(st.textScale)}
            options={[
              ["1", s.textSizeNormal],
              ["1.15", s.textSizeLarge],
              ["1.3", s.textSizeXLarge],
            ]}
            onChange={(v) =>
              runGuarded(() => c.setTextScale(Number(v)), s.errGeneric)
            }
          />
          <InfoTip text={s.textSizeHint} testID="settings.textScale.info" />
        </Opt>
        {st.locale === "ar" && (
          <Opt title={s.digitsLabel}>
            <Segmented<"latn" | "arab">
              testID="settings.digits"
              value={st.arabicDigits ? "arab" : "latn"}
              options={[
                ["latn", "123"],
                ["arab", "١٢٣"],
              ]}
              onChange={(v) =>
                runGuarded(() => c.setArabicDigits(v === "arab"), s.errGeneric)
              }
            />
          </Opt>
        )}
        {hasNewSign(st.currency.code) && (
          <Opt title={s.currencySignTitle}>
            <Segmented<"new" | "classic">
              testID="settings.sign"
              value={st.classicSign ? "classic" : "new"}
              options={[
                [
                  "new",
                  `${s.currencySignNew} ${currencySymbol(st.currency, st.locale)}`,
                ],
                [
                  "classic",
                  `${s.currencySignClassic} ${currencySymbol(st.currency, st.locale, true)}`,
                ],
              ]}
              onChange={(v) =>
                runGuarded(
                  () => c.setClassicSign(v === "classic"),
                  s.errGeneric,
                )
              }
            />
          </Opt>
        )}
      </Card>
      <Card title={s.cycleTitle}>
        <Segmented<string>
          testID="settings.cycle"
          value={String(st.cycleStart)}
          options={cycleOptions(st.cycleStart, st.profile?.payday ?? null).map(
            (n): [string, string] => [
              String(n),
              n === 1 ? s.cycleFirst : String(n),
            ],
          )}
          onChange={(v) =>
            runGuarded(() => c.setCycleStart(Number(v)), s.errGeneric)
          }
        />
        <InfoTip text={s.cycleHint} testID="settings.cycle.info" />
      </Card>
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
        <ToggleRow
          icon="ciPhone"
          label={s.haptics}
          hint={s.hapticsHint}
          value={st.haptics}
          onChange={(v) => runGuarded(() => c.setHaptics(v), s.errGeneric)}
          testID="settings.haptics"
        />
        <NavRow
          icon="message"
          label={s.notifyTitle}
          onPress={() => router.push("/notifications")}
          testID="settings.notifications"
        />
      </Card>
      <Card>
        {PlusConfig.enabled && (
          <NavRow
            icon="trophy"
            label={s.plusTitle}
            onPress={() => router.push("/plus")}
            testID="settings.plus"
          />
        )}
        <NavRow
          icon="profile"
          label={s.yourPlan}
          onPress={() => router.push("/profile")}
          testID="settings.profile"
        />
        <Row style={{ alignItems: "flex-start" }}>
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
        <ToggleRow
          icon="fingerprint"
          label={s.appLock}
          hint={s.appLockHint}
          value={st.appLock}
          onChange={toggleLock}
          testID="settings.appLock"
        />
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
          <T variant="small" testID="settings.backupStatus">
            {st.lastBackupAt
              ? s.backupLast(
                  formatDate(dayFromDate(new Date(st.lastBackupAt)), st.locale),
                )
              : s.backupNever}
          </T>
          {/* D-229: the file is plain text — say so where the user makes it. */}
          <T variant="small" muted testID="settings.backupPlain">
            {s.backupPlainNote}
          </T>
          <Row style={{ flexWrap: "wrap" }} gap={Space.sm}>
            <Button
              kind="tonal"
              label={s.exportJson}
              onPress={() => doExport("json")}
              testID="settings.exportJson"
            />
            <Button
              kind="tonal"
              icon="lock"
              label={s.exportEncrypted}
              onPress={doExportEncrypted}
              testID="settings.exportEncrypted"
            />
            <Button
              kind="tonal"
              label={s.exportCsv}
              onPress={() => doExport("csv")}
              testID="settings.exportCsv"
            />
            <Button
              kind="tonal"
              label={s.importButton}
              onPress={() =>
                runGuarded(() => runCsvImport(c, st, s, money), s.errGeneric)
              }
              testID="settings.importCsv"
            />
          </Row>
          {cryptoBusy ? (
            <View accessibilityLiveRegion="polite" testID="settings.cryptoBusy">
              <T variant="small" muted>
                {cryptoBusy === "encrypt" ? s.backupEncrypting : s.backupDecrypting}
              </T>
            </View>
          ) : null}
          <Button
            kind="outlined"
            icon="repeat"
            label={s.restoreBackup}
            onPress={doRestore}
            testID="settings.restore"
            style={{ alignSelf: "flex-start" }}
          />
          <T variant="small" muted>
            {s.exportRestoreNote}
          </T>
          <Button
            kind="text"
            label={s.restoreSafetyCopy}
            onPress={doUndoRestore}
            testID="settings.undoRestore"
            style={{ alignSelf: "flex-start" }}
          />
          <T variant="small" muted>
            {s.restoreSafetyCopyNote(
              latestSafetyCopyDate()?.toISOString().slice(0, 10) ?? "—",
            )}
          </T>
          {pwPrompt.element}
        </View>
        <DangerZone>
          <Button
            kind="danger"
            icon="delete"
            label={s.deleteAllData}
            onPress={deleteAll}
            testID="settings.deleteAll"
          />
        </DangerZone>
      </Card>
      <Card title={s.about}>
        <T>{s.aboutBody}</T>
        <T variant="small" muted>
          {`${s.version(Constants.expoConfig?.version ?? "0.1.0")} · build 12`}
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
  const name = x ? countryName(x.code, st.locale) : "";
  const weekend = x
    ? x.weekend[0] === 5
      ? s.weekendFriSat
      : s.weekendSatSun
    : "";
  return (
    <Pressable
      testID="settings.country"
      accessibilityRole="button"
      accessibilityLabel={[s.countryTitle, name, weekend]
        .filter(Boolean)
        .join(s.listSep)}
      onPress={() => router.push("/country")}
      style={({ pressed }) => ({
        minHeight: MIN_TAP,
        justifyContent: "center",
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Row>
        <Icon name="flag" color={p.primary} />
        <View style={{ flex: 1 }}>
          <T>{name}</T>
          {weekend !== "" && (
            <T variant="small" muted>
              {weekend}
            </T>
          )}
        </View>
        <Icon
          name="forward"
          weight="regular"
          size={IconSize.md}
          color={p.onSurfaceMuted}
        />
      </Row>
    </Pressable>
  );
}

/** The start days offered: the 1st, the common paydays, the profile's payday, and whatever is set now (sorted, max 28). */
function cycleOptions(current: number, payday: number | null): number[] {
  const set = new Set([
    1,
    20,
    25,
    26,
    27,
    28,
    current,
    ...(payday != null && payday <= CYCLE_MAX ? [payday] : []),
  ]);
  return [...set].sort((a, b) => a - b);
}

/** A labelled option inside the single display card. */
function Opt({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: Space.xs }}>
      <T variant="label">{title}</T>
      {children}
    </View>
  );
}
