import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Keyboard, ScrollView, TextInput, View } from 'react-native';

import { parseAmount , minorToEditable } from '../../core/amountParser';
import { compareDays, Day, dayFromDate, dayToDate } from '../../core/dates';
import { keypadInput, KeypadKey } from '../../core/keypad';
import { usualAmount } from '../../domain/habit';
import { suggestCategory } from '../../domain/smart';
import { parseTextEntry } from '../../domain/textEntry';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { ActionChip, Button, Chip, Icon, KeyboardAware, Row, runGuarded, StackHero, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { showToast } from '../../ui/toast';
import { PhIcon } from '../../ui/icons';
import { CalendarSheet } from '../../ui/DateField';
import { categoryIcon, categoryLabel, currencySymbol, formatDate } from '../../ui/format';
import { PressScale } from '../../ui/motion';
import { useGlassLook } from '../../ui/glass';
import { Fonts, IconSize, MIN_TAP, Radii, Space } from '../../ui/theme';

const LRM = '‎';
const group = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/**
 * Quick add: amount first on a big in-app keypad, then one tap on a category.
 * The category is pre-selected from the note — first from the user's own
 * history, then from common words and Omani merchants (src/domain/smart.ts).
 * Three taps for a typical expense: digits → (suggested) category → save.
 */
export default function QuickAdd() {
  const st = useAppState();
  const c = useController();
  const { s, p, money, rtl, say } = useUi();
  const field = useGlassLook('input');
  const key = useGlassLook('button');
  // `cat`: opened from a home shortcut with the category already chosen.
  // `amount` and `note`: can arrive in a link, so only a plain number is kept and
  // nothing is saved until the user taps Save.
  const { cat, amount: amount0, note: note0 } = useLocalSearchParams<{ cat?: string; amount?: string; note?: string }>();
  const [amount, setAmount] = useState(() => (amount0 && /^\d{1,12}(\.\d{1,3})?$/.test(amount0) && parseAmount(amount0, st.currency).ok ? amount0 : ''));
  const [note, setNote] = useState(() => (typeof note0 === 'string' ? note0.slice(0, 120) : ''));
  const [picked, setPicked] = useState<number | null>(cat && /^\d+$/.test(cat) ? Number(cat) : null);
  const [date, setDate] = useState<Day | null>(null); // null = today
  const [calendar, setCalendar] = useState(false);
  const [busy, setBusy] = useState(false);
  // While the note is being typed the keypad steps aside. It is decided by FOCUS, not by the keyboard's «did show»
  // event: that one fires only after the keyboard finished rising, and until then the page is squeezed upward and
  // the keypad visibly climbed and vanished (D-183).
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    // A keyboard closed by the system back gesture does not always blur the field, so closing also ends typing.
    const hide = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    // iOS announces the keyboard BEFORE it moves; never let the keypad be squeezed under it (it overlapped the note and categories).
    const will = Keyboard.addListener('keyboardWillShow', () => setTyping(true));
    return () => {
      hide.remove();
      will.remove();
    };
  }, []);

  // Free text ("قهوة 1.5", "قهوة 500 بيسة", dictated or typed) → amount + clean note, when the keypad is empty.
  const fromText = useMemo(() => parseTextEntry(note, st.currency), [note, st.currency]);
  const usingText = amount === '' && fromText.amountMinor != null;
  const cleanNote = usingText ? fromText.note : note.trim();
  const suggestion = useMemo(() => suggestCategory(cleanNote, st.history, st.categories), [cleanNote, st.history, st.categories]);
  const categoryId = picked ?? suggestion?.categoryId ?? null;
  // Only with two or more accounts. Defaults to the account of the latest expense, so a card user taps nothing (D-177).
  const [pickedAccount, setPickedAccount] = useState<number | null>(null);
  const lastAccount = st.history[0]?.accountId;
  const accountId = st.accounts.length < 2 ? undefined : (pickedAccount ?? (st.accounts.some((a) => a.id === lastAccount) ? lastAccount : st.accounts.find((a) => a.isDefault)?.id));
  // D-118: a note the user repeats with the same amount offers that amount — one tap, never filled in by itself.
  const usual = useMemo(() => (amount === '' && !usingText ? usualAmount(cleanNote, st.history) : null), [amount, usingText, cleanNote, st.history]);

  // Suggested first, then the categories this user uses most, then the rest.
  const ordered = useMemo(() => {
    const uses = new Map<number, number>();
    for (const e of st.history) uses.set(e.categoryId, (uses.get(e.categoryId) ?? 0) + 1);
    return [...st.categories].sort(
      (a, b) =>
        Number(b.id === suggestion?.categoryId) - Number(a.id === suggestion?.categoryId) ||
        (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) ||
        a.id - b.id,
    );
  }, [st.categories, st.history, suggestion?.categoryId]);

  const parsed = amount === '' ? null : parseAmount(amount, st.currency);
  const amountMinor = usingText ? fromText.amountMinor! : parsed?.ok ? parsed.minor : 0;
  const canSave = amountMinor > 0 && categoryId != null && !busy;
  const yesterdayDay: Day = dayFromDate(new Date(dayToDate(st.today).getTime() - 86400000));
  const day: Day = date ?? st.today;
  const isToday = compareDays(day, st.today) === 0;
  const isYesterday = compareDays(day, yesterdayDay) === 0;

  const [whole, frac] = ((usingText ? minorToEditable(amountMinor, st.currency) : amount) || '0').split('.');
  const typed = group(whole) + (frac !== undefined ? `.${frac}` : '');
  const symbol = currencySymbol(st.currency, st.locale, st.classicSign);
  const display = st.locale === 'ar' ? `${LRM}${typed}${LRM}\u00A0${symbol}` : `${symbol}\u00A0${typed}`;

  const press = (k: KeypadKey) => {
    Keyboard.dismiss();
    haptic.tick();
    setAmount((a) => keypadInput(a, k, st.currency.exponent));
  };

  async function save() {
    if (!canSave || categoryId == null) return;
    setBusy(true);
    let newId: number | null = null;
    const ok = await runGuarded(async () => {
      newId = await c.addExpense({ amountMinor, categoryId, date: day, note: cleanNote, accountId });
    }, s.errGeneric);
    setBusy(false);
    if (ok) {
      // Warning pattern if this expense takes the category over its budget.
      const limit = st.budgets.get(categoryId);
      const before = st.expenses.filter((e) => e.categoryId === categoryId).reduce((t, e) => t + e.amountMinor, 0);
      if (limit != null && before <= limit && before + amountMinor > limit) haptic.warning();
      else haptic.success();
      // Opened from a link with nothing underneath: land on home rather than nowhere.
      if (router.canGoBack()) router.back();
      else router.replace('/');
      const cat = st.categoriesById.get(categoryId);
      const id = newId;
      showToast({
        message: s.toastExpenseAdded(money(amountMinor), cat ? categoryLabel(cat, s) : ''),
        actionLabel: s.undo,
        onAction: id == null ? undefined : () => runGuarded(() => c.deleteExpense(id), s.errGeneric),
      });
    }
  }

  const saveButton = <Button label={s.save} icon="check" onPress={save} disabled={!canSave} testID="quick.save" />;

  return (
    <KeyboardAware>
    <View testID="quickAdd" style={{ flex: 1, backgroundColor: p.background, paddingHorizontal: Space.gutter, paddingBottom: Space.lg, gap: Space.md }}>
      {/* The same header as every sheet (D-105); the margin undoes its pull into a gutter this view does not have on top. */}
      <View style={{ marginTop: Space.gutter }}>
        <StackHero title={s.quickAdd} modal />
      </View>
      {/* Amount */}
      <View style={{ alignItems: 'center', paddingTop: Space.lg, gap: Space.sm }}>
        <View accessible accessibilityLiveRegion="polite" accessibilityLabel={say(`${s.amount}: ${amount === '' ? money(0) : display}`)}>
          <T testID="quick.amount" variant="display" center color={amount === '' && !usingText ? p.textSubtle : p.onSurface} style={{ fontSize: 40, lineHeight: 54 }}>
            {display}
          </T>
        </View>
        {usingText && (
          <T variant="small" color={p.accentText} testID="quick.fromText">
            {s.amountFromText}
          </T>
        )}
        <Row gap={Space.xs}>
          <Chip testID="quick.today" label={s.today} selected={isToday} onPress={() => setDate(null)} />
          <Chip testID="quick.yesterday" label={s.yesterday} selected={isYesterday} onPress={() => setDate(yesterdayDay)} />
          <Chip
            testID="quick.date"
            label={!isToday && !isYesterday ? formatDate(day, st.locale) : s.otherDate}
            icon="calendar"
            selected={!isToday && !isYesterday}
            onPress={() => setCalendar(true)}
          />
        </Row>
      </View>

      {/* Note → smart category */}
      <View style={{ gap: Space.xs }}>
        <TextInput
          keyboardAppearance={p.dark ? 'dark' : 'light'}
          selectionColor={p.primary}
          testID="quick.note"
          onFocus={() => setTyping(true)}
          onBlur={() => setTyping(false)}
          value={note}
          onChangeText={setNote}
          placeholder={s.quickNoteHint}
          placeholderTextColor={p.textSubtle}
          maxLength={120}
          accessibilityLabel={s.note}
          style={{ minHeight: MIN_TAP, borderRadius: Radii.md, borderWidth: 1, borderColor: field.borderColor, borderTopColor: field.borderTopColor, backgroundColor: field.backgroundColor, paddingHorizontal: Space.md, fontFamily: Fonts.regular, fontSize: 16, color: p.onSurface, textAlign: rtl ? 'right' : 'left', writingDirection: 'auto' }}
          maxFontSizeMultiplier={2}
        />
        <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          {suggestion && picked == null ? (
            <Row gap={Space.xs} testID="quick.suggestion">
              <Icon name="sparkle" size={IconSize.sm} color={p.accentText} />
              <T variant="small" color={p.accentText}>
                {suggestion.source === 'history' ? s.suggestedHistory : s.suggestedKeyword}
              </T>
            </Row>
          ) : (
            <View />
          )}
          {usual != null && (
            <ActionChip testID="quick.usual" label={s.usualAmount(money(usual))} onPress={() => setAmount(minorToEditable(usual, st.currency))} />
          )}
        </Row>
      </View>

      {/* Categories */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: Space.sm, paddingVertical: Space.xxs }} accessibilityRole="radiogroup">
        <ActionChip testID="quick.cat.new" icon="add" label={s.addCategory} onPress={() => router.push('/categories?add=1')} />
        {ordered.map((cat) => {
          const selected = cat.id === categoryId;
          return (
            <Chip key={cat.id} testID={`quick.cat.${cat.id}`} label={categoryLabel(cat, s)} icon={categoryIcon(cat)} selected={selected} onPress={() => setPicked(cat.id)} />
          );
        })}
      </ScrollView>
      {st.accounts.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: Space.sm, paddingVertical: Space.xxs }} accessibilityRole="radiogroup" accessibilityLabel={s.accPaidFrom}>
          {st.accounts.map((a) => (
            <Chip key={a.id} testID={`quick.account.${a.id}`} label={a.name} icon="wallet" selected={a.id === accountId} onPress={() => setPickedAccount(a.id)} />
          ))}
        </ScrollView>
      )}

      {/* While the keyboard is up, save sits right under the categories: always above the keyboard, whatever the phone's keyboard height or sheet offset (D-170). */}
      {typing && saveButton}

      {/* Keypad — digits keep phone order (1 2 3) in both languages. */}
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <View style={{ direction: 'ltr', gap: Space.sm, display: typing ? 'none' : 'flex' }}>
          {[
            ['1', '2', '3'],
            ['4', '5', '6'],
            ['7', '8', '9'],
            [st.currency.exponent > 0 ? '.' : '', '0', 'back'],
          ].map((row, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: Space.sm }}>
              {row.map((k, j) =>
                k === '' ? (
                  <View key={j} style={{ flex: 1 }} />
                ) : (
                  <PressScale
                    key={k}
                    testID={`key.${k === '.' ? 'dec' : k}`}
                    accessibilityRole="button"
                    accessibilityLabel={k === 'back' ? s.keyBack : k === '.' ? s.keyDecimal : k}
                    onPress={() => press(k as KeypadKey)}
                    onLongPress={k === 'back' ? () => setAmount('') : undefined}
                    outerStyle={{ flex: 1 }}
                    style={{ height: 54, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center', backgroundColor: key.backgroundColor, borderWidth: 1, borderColor: key.borderColor, borderTopColor: key.borderTopColor }}
                    scaleTo={0.94}
                  >
                    {k === 'back' ? <PhIcon name="backspace" size={IconSize.xl} color={p.onSurface} rtl={false} /> : <T variant="title">{k}</T>}
                  </PressScale>
                ),
              )}
            </View>
          ))}
        </View>
      </View>

      {calendar && (
        <CalendarSheet
          title={s.date}
          value={day}
          max={st.today}
          shortcuts={[{ label: s.twoDaysAgo, day: dayFromDate(new Date(dayToDate(st.today).getTime() - 2 * 86400000)) }, { label: s.weekAgo, day: dayFromDate(new Date(dayToDate(st.today).getTime() - 7 * 86400000)) }]}
          testID="quick.cal"
          onPick={(d) => setDate(d)}
          onClose={() => setCalendar(false)}
        />
      )}
      {!typing && saveButton}
    </View>
    </KeyboardAware>
  );
}
