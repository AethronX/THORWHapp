import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Share, View } from 'react-native';

import { minorToEditable } from '../../core/amountParser';
import { compareDays } from '../../core/dates';
import { type PendingItem, ingest, removePending } from '../../domain/autoInbox';
import { smsCategoryGuess, topCategories } from '../../domain/smsCategory';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, Card, Field, runGuarded, Screen, SectionHeader, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { categoryLabel } from '../../ui/format';
import { showToast } from '../../ui/toast';
import { Space } from '../../ui/theme';

/**
 * D-207 — «تنتظر تأكيدك». A bank message is pasted here, or arrives from an iPhone Shortcut as
 * `tharwati://auto?text=…`. It is read on the phone, becomes a card, and is recorded only after a tap.
 */
export default function AutoScreen() {
  const st = useAppState();
  const c = useController();
  const { s, p, money } = useUi();
  const { text: linkedRaw } = useLocalSearchParams<{ text?: string | string[] }>();
  const linked = Array.isArray(linkedRaw) ? linkedRaw[0] : linkedRaw;
  const [text, setText] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const pending = st.pendingAuto;
  const latest = useRef(pending);
  useEffect(() => {
    latest.current = pending;
  }, [pending]);

  const take = async (raw: string) => {
    const r = ingest(latest.current, raw, st.currency);
    if (r.result === 'added') {
      latest.current = r.list;
      await runGuarded(() => c.setPendingAuto(r.list), s.errGeneric);
      haptic.success();
    }
    setNote(r.result === 'added' ? s.autoAdded : r.result === 'duplicate' ? s.autoDuplicate : r.result === 'credit' ? s.autoCredit : s.autoUnknown);
  };

  // A message that came in through the link is read once, then waits for the person like a pasted one.
  const done = useRef(false);
  useEffect(() => {
    if (done.current || typeof linked !== 'string' || !linked.trim()) return;
    done.current = true;
    void take(linked);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked]);

  const add = async () => {
    if (!text.trim()) return;
    await take(text);
    setText('');
  };

  const drop = (it: PendingItem) => runGuarded(() => c.setPendingAuto(removePending(latest.current, it.id)), s.errGeneric);

  const save = async (it: PendingItem, categoryId: number) => {
    let id: number | null = null;
    const ok = await runGuarded(async () => {
      id = await c.addExpense({ amountMinor: it.amountMinor, categoryId, date: st.today, note: it.merchant ?? '', source: 'sms' });
      await c.setPendingAuto(removePending(latest.current, it.id));
    }, s.errGeneric);
    if (!ok) return;
    haptic.success();
    const newId = id;
    const cat = st.categoriesById.get(categoryId);
    showToast({
      message: s.toastExpenseAdded(money(it.amountMinor), cat ? categoryLabel(cat, s) : ''),
      actionLabel: s.undo,
      onAction: newId == null ? undefined : () => runGuarded(() => c.deleteExpense(newId), s.errGeneric),
    });
  };

  const edit = (it: PendingItem) => {
    router.push({ pathname: '/quick-add', params: { amount: minorToEditable(it.amountMinor, st.currency), note: it.merchant ?? '' } });
    void drop(it);
  };

  const tops = topCategories(st.history, st.categories, 4);

  return (
    <Screen testID="auto">
      <T variant="body" muted>
        {s.autoIntro}
      </T>
      <SectionHeader title={s.autoPendingTitle} />
      {pending.length === 0 ? (
        <T variant="body" muted testID="auto.empty">
          {s.autoEmpty}
        </T>
      ) : (
        pending.map((it) => {
          const guess = it.foreign ? null : smsCategoryGuess('', it.merchant, {}, st.history, st.categories);
          const guessCat = guess != null ? st.categoriesById.get(guess) : undefined;
          const dup = !it.foreign && st.history.some((e) => e.amountMinor === it.amountMinor && compareDays(e.date, st.today) === 0);
          return (
            <Card key={it.id} testID={`auto.item.${it.id}`}>
              <T variant="title">{it.foreign ? `${it.currencyCode} ${it.amountMinor}` : money(it.amountMinor)}</T>
              <T variant="small" muted>
                {[s.autoKind[it.kind], it.merchant ?? s.autoNoMerchant, it.cardLast4 ? s.autoCard(it.cardLast4) : null].filter(Boolean).join(' · ')}
              </T>
              {it.foreign ? (
                <T variant="small" color={p.warning}>
                  {s.autoForeign(`${it.currencyCode} ${it.amountMinor}`)}
                </T>
              ) : (
                <View style={{ gap: Space.sm }}>
                  {dup ? (
                    <T variant="small" color={p.warning} testID="auto.dup">
                      {s.autoDuplicate}
                    </T>
                  ) : null}
                  {guessCat ? (
                    <Button testID="auto.confirm" label={s.autoSaveIn(categoryLabel(guessCat, s))} onPress={() => save(it, guessCat.id)} />
                  ) : (
                    <>
                      <T variant="small" muted>
                        {s.autoPickCategory}
                      </T>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm }}>
                        {tops.map((cat) => (
                          <Button key={cat.id} size="sm" kind="tonal" testID={`auto.cat.${cat.id}`} label={categoryLabel(cat, s)} onPress={() => save(it, cat.id)} />
                        ))}
                      </View>
                    </>
                  )}
                </View>
              )}
              <View style={{ flexDirection: 'row', gap: Space.sm }}>
                {!it.foreign ? <Button size="sm" kind="outlined" testID="auto.edit" label={s.edit} onPress={() => edit(it)} /> : null}
                <Button size="sm" kind="text" testID="auto.ignore" label={s.autoIgnore} onPress={() => drop(it)} />
              </View>
            </Card>
          );
        })
      )}

      <Card>
        <Field testID="auto.input" label={s.autoInputHint} value={text} onChangeText={setText} maxLength={1000} multiline />
        <Button testID="auto.add" label={s.autoAdd} icon="add" onPress={add} disabled={!text.trim()} />
        {note ? (
          <T variant="small" muted testID="auto.note">
            {note}
          </T>
        ) : null}
        <T variant="small" muted>
          {s.autoPrivacy}
        </T>
      </Card>

      <Card variant="tonal">
        <T variant="label">{s.autoShortcutTitle}</T>
        {s.autoShortcutSteps.map((t, i) => (
          <T key={i} variant="small">{`${p0(i + 1)}. ${t}`}</T>
        ))}
        <Button size="sm" kind="outlined" testID="auto.shareLink" label={s.autoShareLink} onPress={() => Share.share({ message: 'tharwati://auto?text=' })} />
        <T variant="small" muted>
          {s.autoShortcutNote}
        </T>
      </Card>
    </Screen>
  );
}

const p0 = (n: number) => String(n);
