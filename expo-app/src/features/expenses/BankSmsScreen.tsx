import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { minorToEditable } from '../../core/amountParser';
import { CURRENCIES } from '../../core/currency';
import { dayFromDate, dayKey, dayToDate } from '../../core/dates';
import { smsCategoryGuess, topCategories } from '../../domain/smsCategory';
import { looseAmount, parseBankSms, type SmsCandidate } from '../../domain/smsParse';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { ActionChip, Button, Card, Icon, Row, runGuarded, Screen, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { bidiIsolate, categoryLabel } from '../../ui/format';
import { showToast } from '../../ui/toast';
import { merchantKey } from '../../state/settingsParse';
import type { IconName } from '../../ui/icons';
import { Fonts, IconSize, Radii, Space } from '../../ui/theme';

/** The longest text accepted, pasted or from a link. A bank alert is far shorter. */
export const BANK_SMS_MAX = 1000;

/** "SAR 300.00": a foreign amount as the bank wrote it, never converted. */
function foreignAmount(sms: SmsCandidate): string {
  const exp = CURRENCIES.find((c) => c.code === sms.currencyCode)?.exponent ?? 2;
  return `${sms.currencyCode} ${(sms.amountMinor / 10 ** exp).toFixed(exp)}`;
}

/**
 * A bank alert → a pre-filled expense (D-071). The user pastes the message, or
 * it arrives in a link (tharwati://bank-sms?text=…, e.g. from an iOS Shortcut).
 * It is read on the device by src/domain/smsParse.ts and nothing is saved here:
 * "Continue" opens quick add with the amount and the shop filled in, and the
 * user saves from there. A message that is not clearly an expense gets no
 * guessed amount; money coming in is never turned into spending.
 */
export default function BankSms() {
  const st = useAppState();
  const c = useController();
  const { s, p, money, rtl } = useUi();
  const { text: linked } = useLocalSearchParams<{ text?: string }>();
  const [text, setText] = useState(() => (typeof linked === 'string' ? linked.slice(0, BANK_SMS_MAX) : ''));
  const sms = useMemo(() => parseBankSms(text, st.currency), [text, st.currency]);
  const loose = useMemo(() => (sms == null ? looseAmount(text) : null), [sms, text]);

  // The same amount today or yesterday is probably this expense, already recorded.
  const duplicate = useMemo(() => {
    if (!sms || sms.isCredit || sms.foreignCurrency) return false;
    const days = new Set([dayKey(st.today), dayKey(dayFromDate(new Date(dayToDate(st.today).getTime() - 86400000)))]);
    return st.history.some((e) => e.amountMinor === sms.amountMinor && days.has(dayKey(e.date)));
  }, [sms, st.history, st.today]);

  function proceed() {
    if (!sms) return;
    haptic.tick();
    router.replace({
      pathname: '/quick-add',
      params: { amount: sms.foreignCurrency ? '' : minorToEditable(sms.amountMinor, st.currency), note: sms.merchant ?? '' },
    });
  }

  const mKey = sms?.merchant ? merchantKey(sms.merchant) : '';
  const guessId = useMemo(
    () => (sms ? smsCategoryGuess(mKey, sms.merchant, st.merchantCats, st.history, st.categories) : null),
    [sms, mKey, st.merchantCats, st.history, st.categories],
  );
  const oneTap = !!sms && !sms.isCredit && !sms.foreignCurrency;
  const picks = useMemo(() => topCategories(st.history, st.categories, 4), [st.history, st.categories]);

  /** One tap: save the expense with this category and the shop as its note, remember the choice, offer undo. */
  async function saveWith(categoryId: number) {
    if (!sms || !oneTap) return;
    let id: number | null = null;
    const ok = await runGuarded(async () => {
      id = await c.addExpense({ amountMinor: sms.amountMinor, categoryId, date: st.today, note: sms.merchant ?? '' });
      if (sms.merchant) await c.rememberMerchant(sms.merchant, categoryId);
    }, s.errGeneric);
    if (!ok) return;
    haptic.success();
    if (router.canGoBack()) router.back();
    else router.replace('/');
    const cat = st.categoriesById.get(categoryId);
    const newId = id;
    showToast({
      message: s.toastExpenseAdded(money(sms.amountMinor), cat ? categoryLabel(cat, s) : ''),
      actionLabel: s.undo,
      onAction: newId == null ? undefined : () => runGuarded(() => c.deleteExpense(newId), s.errGeneric),
    });
  }
  const guessCat = guessId != null ? st.categoriesById.get(guessId) : undefined;

  const amount = sms == null ? '' : sms.foreignCurrency ? foreignAmount(sms) : money(sms.amountMinor);

  return (
    <Screen testID="bankSms">
      <View style={{ gap: Space.xs }}>
        <T>{s.bankSmsIntro}</T>
        <Row gap={Space.xs}>
          <Icon name="shield" size={IconSize.sm} color={p.positive} />
          <T variant="small" muted style={{ flex: 1 }}>
            {s.bankSmsPrivacy}
          </T>
        </Row>
      </View>

      <View style={{ gap: Space.xs }}>
        <TextInput
          testID="bankSms.input"
          multiline
          autoFocus={!linked}
          value={text}
          onChangeText={(t) => setText(t.slice(0, BANK_SMS_MAX))}
          maxLength={BANK_SMS_MAX}
          placeholder={s.bankSmsHint}
          placeholderTextColor={p.textSubtle}
          accessibilityLabel={s.bankSmsInputLabel}
          autoCorrect={false}
          keyboardAppearance={p.dark ? 'dark' : 'light'}
          selectionColor={p.primary}
          textAlignVertical="top"
          maxFontSizeMultiplier={2}
          style={{
            minHeight: 128,
            borderRadius: Radii.md,
            borderWidth: 1,
            borderColor: p.borderStrong,
            backgroundColor: p.surface,
            padding: Space.md,
            fontFamily: Fonts.regular,
            fontSize: 16,
            lineHeight: 24,
            color: p.onSurface,
            textAlign: rtl ? 'right' : 'left',
            writingDirection: 'auto',
          }}
        />
        {text !== '' && <Button size="sm" kind="text" icon="clear" label={s.bankSmsClear} onPress={() => setText('')} testID="bankSms.clear" style={{ alignSelf: 'flex-end' }} />}
      </View>

      {text.trim() !== '' && sms == null && (
        <Card testID="bankSms.unknown">
          <Note icon="info" color={p.onSurfaceMuted} text={s.bankSmsUnknown} />
          {loose != null && (
            <Button
              kind="tonal"
              label={s.bankSmsLoose(loose)}
              onPress={() => router.replace({ pathname: '/quick-add', params: { amount: loose } })}
              testID="bankSms.loose"
            />
          )}
          <Button kind="outlined" label={s.bankSmsManual} onPress={() => router.replace('/quick-add')} testID="bankSms.manual" />
        </Card>
      )}

      {sms?.isCredit && (
        <Card testID="bankSms.credit">
          <T variant="headline" testID="bankSms.amount">
            {amount}
          </T>
          <Note icon="income" color={p.positive} text={s.bankSmsCredit} />
          <Button kind="outlined" label={s.bankSmsOpenIncome} onPress={() => router.replace('/income')} testID="bankSms.income" />
        </Card>
      )}

      {sms && !sms.isCredit && (
        <Card testID="bankSms.result" title={s.bankSmsRead}>
          <T variant="headline" testID="bankSms.amount">
            {amount}
          </T>
          <View style={{ gap: Space.sm }}>
            <Field label={s.bankSmsType} value={s.bankSmsKind[sms.kind]} testID="bankSms.kind" />
            <Field label={s.bankSmsMerchant} value={sms.merchant ?? s.bankSmsNoMerchant} muted={!sms.merchant} testID="bankSms.merchant" />
            {sms.cardLast4 && <Field label={s.bankSmsCard} value={`\u2066•••• ${sms.cardLast4}\u2069`} testID="bankSms.card" />}
          </View>
          {sms.kind === 'withdrawal' && <Note icon="info" color={p.onSurfaceMuted} text={s.bankSmsWithdrawalHint} testID="bankSms.hint" />}
          {sms.kind === 'transfer' && <Note icon="info" color={p.onSurfaceMuted} text={s.bankSmsTransferHint} testID="bankSms.hint" />}
          {sms.foreignCurrency && <Note icon="warning" color={p.warning} text={s.bankSmsForeign(bidiIsolate(amount))} testID="bankSms.foreign" />}
          {duplicate && <Note icon="warning" color={p.warning} text={s.bankSmsDuplicate} testID="bankSms.duplicate" />}
          {oneTap && guessCat && (
            <Button label={s.bankSmsSaveNow(categoryLabel(guessCat, s))} onPress={() => saveWith(guessCat.id)} testID="bankSms.save" />
          )}
          {oneTap && !guessCat && (
            <View style={{ gap: Space.xs }}>
              <T variant="small" muted>
                {s.bankSmsPickCategory}
              </T>
              <Row gap={Space.xs} style={{ flexWrap: 'wrap' }}>
                {picks.map((k) => (
                  <ActionChip key={k.id} label={categoryLabel(k, s)} onPress={() => saveWith(k.id)} testID={`bankSms.pick.${k.id}`} />
                ))}
              </Row>
            </View>
          )}
          <Button
            kind={oneTap ? 'text' : 'filled'}
            label={oneTap ? s.bankSmsChange : s.bankSmsContinue}
            onPress={proceed}
            testID="bankSms.continue"
          />
        </Card>
      )}
    </Screen>
  );
}

function Field({ label, value, muted = false, testID }: { label: string; value: string; muted?: boolean; testID?: string }) {
  const { rtl } = useUi();
  return (
    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }} gap={Space.md}>
      <T variant="small" muted>
        {label}
      </T>
      <T muted={muted} numberOfLines={2} style={{ flexShrink: 1, textAlign: rtl ? 'left' : 'right' }} testID={testID}>
        {value}
      </T>
    </Row>
  );
}

function Note({ icon, color, text, testID }: { icon: IconName; color: string; text: string; testID?: string }) {
  return (
    <Row gap={Space.xs} style={{ alignItems: 'flex-start' }} testID={testID}>
      <Icon name={icon} size={IconSize.sm} color={color} />
      <T variant="small" color={color} style={{ flex: 1 }}>
        {text}
      </T>
    </Row>
  );
}
