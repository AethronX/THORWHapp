import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { minorToEditable, parseAmount } from '../../core/amountParser';
import { addDays, Day, dayKey, parseDayKey } from '../../core/dates';
import { categoriesByUse, isViewingCurrentMonth, refundedOf } from '../../state/selectors';
import { isRefund } from '../../domain/models';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { ActionChip, Button, Chip, DangerZone, Field, runGuarded, Screen, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { showToast } from '../../ui/toast';
import { DateField } from '../../ui/DateField';
import { amountErrorText, categoryIcon, categoryLabel, currencySymbol } from '../../ui/format';
import { Space } from '../../ui/theme';

/**
 * Add (`/expense/new`) or edit (`/expense/<id>`) an expense. Keyed by the record so moving from one
 * record to another (same route, new params) always starts from that record's values, never stale ones.
 */
export default function ExpenseForm() {
  const { id, refund } = useLocalSearchParams<{ id: string; refund?: string }>();
  return <ExpenseFormBody key={`${id}:${refund ?? ''}`} />;
}

function ExpenseFormBody() {
  const { id, amount: amountParam, note: noteParam, cat: catParam, date: dateParam, refund: refundParam } = useLocalSearchParams<{ id: string; amount?: string; note?: string; cat?: string; date?: string; refund?: string }>();
  const st = useAppState();
  const c = useController();
  const { s, p, money } = useUi();
  const existing = id === 'new' ? undefined : st.expenses.find((e) => String(e.id) === id);
  // D-225: «/expense/new?refund=<id>» records money back for that expense; «refund=0» one with no expense behind it.
  const refundFor = refundParam != null && refundParam !== '0' ? st.history.find((e) => String(e.id) === refundParam && !isRefund(e)) : undefined;
  const refund = existing ? isRefund(existing) : refundParam != null;
  const refundRoom = refundFor ? refundFor.amountMinor - refundedOf(st, refundFor.id) : null;
  const refundedHere = existing && !refund ? refundedOf(st, existing.id) : 0;

  const [amount, setAmount] = useState(
    existing ? minorToEditable(Math.abs(existing.amountMinor), st.currency) : refundRoom != null ? minorToEditable(refundRoom, st.currency) : (amountParam ?? ''),
  );
  const [categoryId, setCategoryId] = useState<number | null>(existing?.categoryId ?? refundFor?.categoryId ?? (catParam ? Number(catParam) : null));
  // Default: today in the current month, else the 1st of the viewed month.
  const [date, setDate] = useState<Day>(
    existing?.date ?? (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? parseDayKey(dateParam) : isViewingCurrentMonth(st) ? st.today : { ...st.month, day: 1 }),
  );
  const [note, setNote] = useState(existing?.note ?? noteParam ?? (refundFor ? s.refundOfNote(refundFor.note || nameOf(refundFor.categoryId)) : ''));
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  function nameOf(cid: number) {
    const cat = st.categoriesById.get(cid);
    return cat ? categoryLabel(cat, s) : '';
  }
  const parsed = parseAmount(amount, st.currency);
  const tooMuch = refundRoom != null && parsed.ok && parsed.minor > refundRoom;
  const amountError = submitted && !parsed.ok ? amountErrorText(parsed.error, st.currency, s) : submitted && tooMuch ? s.refundTooMuch : null;
  // Keep an archived category selectable when editing an old expense.
  const cats = categoriesByUse(st);
  const markedDays = useMemo(() => new Set(st.history.map((e) => dayKey(e.date))), [st.history]);
  if (categoryId != null && !cats.some((x) => x.id === categoryId)) {
    const archived = st.categoriesById.get(categoryId);
    if (archived) cats.push(archived);
  }

  async function save() {
    setSubmitted(true);
    if (!parsed.ok || categoryId == null || tooMuch) return;
    setBusy(true);
    const data = { amountMinor: parsed.minor, categoryId, date, note };
    const ok = await runGuarded(
      () =>
        existing
          ? c.updateExpense(refund ? { ...data, amountMinor: -parsed.minor, id: existing.id, kind: 'refund' } : { ...data, id: existing.id })
          : refund
            ? c.addRefund({ ...data, refundOf: refundFor?.id ?? null })
            : c.addExpense(data),
      s.errGeneric,
    );
    setBusy(false);
    if (ok) router.back();
  }

  // No "are you sure?": delete at once and offer Undo (recover instead of interrupt).
  async function remove() {
    if (!existing) return;
    const { amountMinor, categoryId, date, note, refundOf } = existing;
    if (await runGuarded(() => c.deleteExpense(existing.id), s.errGeneric)) {
      haptic.success();
      router.back();
      const back = () => (refund ? c.addRefund({ amountMinor: -amountMinor, categoryId, date, note, refundOf: refundOf ?? null }) : c.addExpense({ amountMinor, categoryId, date, note }));
      showToast({ message: s.toastExpenseDeleted, actionLabel: s.undo, onAction: () => runGuarded(back, s.errGeneric) });
    }
  }

  const titleText = refund ? (existing ? s.refundEdit : s.refundAdd) : existing ? s.editExpense : s.addExpense;

  return (
    <>
      <Stack.Screen options={{ title: titleText }} />
      <Screen testID="expenseForm" title={titleText}>
        {refund && (
          <T variant="small" muted testID="expense.refundHint">
            {s.refundHint}
          </T>
        )}
        <Field
          testID="expense.amount"
          label={s.amount}
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
          autoFocus={!existing}
          suffix={currencySymbol(st.currency, st.locale, st.classicSign)}
          error={amountError}
          ltr
        />
        <View style={{ gap: Space.sm }}>
          <T variant="label">{s.category}</T>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Space.xs }}>
            {cats.map((cat) => {
              const selected = cat.id === categoryId;
              return (
                <Chip key={cat.id} testID={`expense.cat.${cat.id}`} label={categoryLabel(cat, s)} icon={categoryIcon(cat)} selected={selected} onPress={() => setCategoryId(cat.id)} />
              );
            })}
            <ActionChip testID="expense.cat.new" icon="add" label={s.addCategory} onPress={() => router.push('/categories?add=1')} />
          </View>
          {submitted && categoryId == null && (
            <T variant="small" color={p.negative} testID="expense.cat.error">
              {s.errCategoryRequired}
            </T>
          )}
        </View>
        {/* No future dates: they'd be invisible until that month arrives. */}
        {/* D-144: one field, one calendar sheet; the usual answers are one tap inside it, days with expenses carry a dot. */}
        <DateField
          label={s.date}
          value={date}
          onChange={setDate}
          max={st.today}
          marked={markedDays}
          shortcuts={[
            { label: s.today, day: st.today },
            { label: s.yesterday, day: addDays(st.today, -1) },
            { label: s.twoDaysAgo, day: addDays(st.today, -2) },
          ]}
          testID="expense.date"
        />
        <Field testID="expense.note" label={s.note} hint={s.noteHint} value={note} onChangeText={setNote} maxLength={120} />
        <Button label={s.save} onPress={save} disabled={busy} testID="expense.save" />
        {/* D-225: money back for this expense — one refund row, never more than what was paid. */}
        {existing && !refund && (
          <View style={{ gap: Space.xs }}>
            {refundedHere > 0 && (
              <T variant="small" muted testID="expense.refunded">
                {s.refundedSoFar(money(refundedHere))}
              </T>
            )}
            {refundedHere < existing.amountMinor && <Button kind="tonal" icon="download" label={s.refundAdd} onPress={() => router.push({ pathname: '/expense/[id]', params: { id: 'new', refund: String(existing.id) } })} testID="expense.refund" />}
          </View>
        )}
        {/* D-225: a new expense that is really money back switches to the refund form (no expense behind it). */}
        {!existing && !refund && (
          <Button kind="text" icon="download" label={s.refundIsThis} onPress={() => router.replace({ pathname: '/expense/[id]', params: { id: 'new', refund: '0', amount, note } })} testID="expense.asRefund" />
        )}
        {existing && (
          <DangerZone>
            <Button kind="danger" icon="delete" label={s.delete} onPress={remove} disabled={busy} testID="expense.delete" />
          </DangerZone>
        )}
      </Screen>
    </>
  );
}
