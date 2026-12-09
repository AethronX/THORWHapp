import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { minorToEditable, parseAmount } from '../../core/amountParser';
import { Day } from '../../core/dates';
import { categoriesByUse, isViewingCurrentMonth } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, DangerZone, Field, Icon, runGuarded, Screen, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { showToast } from '../../ui/toast';
import { DateField } from '../../ui/DateField';
import { amountErrorText, categoryIcon, categoryLabel, currencySymbol } from '../../ui/format';
import { IconSize, MIN_TAP, Radii, Space } from '../../ui/theme';

/** Add (`/expense/new`) or edit (`/expense/<id>`) an expense. */
export default function ExpenseForm() {
  const { id, amount: amountParam, note: noteParam, cat: catParam } = useLocalSearchParams<{ id: string; amount?: string; note?: string; cat?: string }>();
  const st = useAppState();
  const c = useController();
  const { s, p } = useUi();
  const existing = id === 'new' ? undefined : st.expenses.find((e) => String(e.id) === id);

  const [amount, setAmount] = useState(existing ? minorToEditable(existing.amountMinor, st.currency) : (amountParam ?? ''));
  const [categoryId, setCategoryId] = useState<number | null>(existing?.categoryId ?? (catParam ? Number(catParam) : null));
  // Default: today in the current month, else the 1st of the viewed month.
  const [date, setDate] = useState<Day>(
    existing?.date ?? (isViewingCurrentMonth(st) ? st.today : { ...st.month, day: 1 }),
  );
  const [note, setNote] = useState(existing?.note ?? noteParam ?? '');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  const parsed = parseAmount(amount, st.currency);
  const amountError = submitted && !parsed.ok ? amountErrorText(parsed.error, st.currency, s) : null;
  // Keep an archived category selectable when editing an old expense.
  const cats = categoriesByUse(st);
  if (categoryId != null && !cats.some((x) => x.id === categoryId)) {
    const archived = st.categoriesById.get(categoryId);
    if (archived) cats.push(archived);
  }

  async function save() {
    setSubmitted(true);
    if (!parsed.ok || categoryId == null) return;
    setBusy(true);
    const data = { amountMinor: parsed.minor, categoryId, date, note };
    const ok = await runGuarded(() => (existing ? c.updateExpense({ ...data, id: existing.id }) : c.addExpense(data)), s.errGeneric);
    setBusy(false);
    if (ok) router.back();
  }

  // No "are you sure?": delete at once and offer Undo (recover instead of interrupt).
  async function remove() {
    if (!existing) return;
    const { amountMinor, categoryId, date, note } = existing;
    if (await runGuarded(() => c.deleteExpense(existing.id), s.errGeneric)) {
      haptic.success();
      router.back();
      showToast({ message: s.toastExpenseDeleted, actionLabel: s.undo, onAction: () => runGuarded(() => c.addExpense({ amountMinor, categoryId, date, note }), s.errGeneric) });
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: existing ? s.editExpense : s.addExpense }} />
      <Screen testID="expenseForm" title={existing ? s.editExpense : s.addExpense}>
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
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm }}>
            {cats.map((cat) => {
              const selected = cat.id === categoryId;
              return (
                <Pressable
                  key={cat.id}
                  testID={`expense.cat.${cat.id}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => setCategoryId(cat.id)}
                  style={{ minHeight: MIN_TAP, flexDirection: 'row', alignItems: 'center', gap: Space.xs, paddingHorizontal: Space.md, borderRadius: Radii.pill, borderWidth: 1, borderColor: selected ? p.primary : p.borderStrong, backgroundColor: selected ? p.primaryContainer : p.surface }}
                >
                  <Icon name={selected ? 'check' : categoryIcon(cat)} size={IconSize.md} color={selected ? p.onPrimaryContainer : p.onSurfaceMuted} />
                  <T color={selected ? p.onPrimaryContainer : p.onSurface}>{categoryLabel(cat, s)}</T>
                </Pressable>
              );
            })}
          </View>
          {submitted && categoryId == null && (
            <T variant="small" color={p.negative} testID="expense.cat.error">
              {s.errCategoryRequired}
            </T>
          )}
        </View>
        {/* No future dates: they'd be invisible until that month arrives. */}
        <DateField label={s.date} value={date} onChange={setDate} max={st.today} testID="expense.date" />
        <Field testID="expense.note" label={s.note} hint={s.noteHint} value={note} onChangeText={setNote} maxLength={120} />
        <Button label={s.save} onPress={save} disabled={busy} testID="expense.save" />
        {existing && (
          <DangerZone>
            <Button kind="danger" icon="delete" label={s.delete} onPress={remove} disabled={busy} testID="expense.delete" />
          </DangerZone>
        )}
      </Screen>
    </>
  );
}
