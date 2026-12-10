import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { parseAmount } from '../../core/amountParser';
import { limitReached } from '../../domain/entitlements';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, Card, Chip, confirm, EmptyState, Field, Row, runGuarded, Screen, T } from '../../ui/components';
import { amountErrorText, categoryIcon, categoryLabel, currencySymbol } from '../../ui/format';
import { Space } from '../../ui/theme';

const DAYS = [1, 5, 10, 15, 20, 25, 28, 31];

/** D-173: fixed monthly payments the app records by itself — add once, never type them again. */
export default function Recurring() {
  const st = useAppState();
  const c = useController();
  const { s, money } = useUi();
  const [adding, setAdding] = useState(false);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [day, setDay] = useState(1);
  const [submitted, setSubmitted] = useState(false);
  const parsed = parseAmount(amount, st.currency);
  const error = submitted && !parsed.ok ? amountErrorText(parsed.error, st.currency, s) : null;

  async function save() {
    setSubmitted(true);
    const cat = categoryId ?? st.categories[0]?.id;
    if (!parsed.ok || cat == null) return;
    const ok = await runGuarded(() => c.addRecurringPlan({ amountMinor: parsed.minor, categoryId: cat, day, note: note.trim() }), s.errGeneric);
    if (ok) {
      setAdding(false);
      setAmount('');
      setNote('');
      setSubmitted(false);
    }
  }

  async function stop(id: string) {
    const yes = await confirm({ title: s.fixedStopConfirm, confirmLabel: s.fixedStop, cancelLabel: s.cancel, destructive: true });
    if (yes) await runGuarded(() => c.removeRecurringPlan(id), s.errGeneric);
  }

  return (
    <Screen testID="recurring">
      <T variant="small" muted>
        {s.fixedHint}
      </T>
      {st.recurringPlans.length === 0 && !adding && <EmptyState icon="calendar" title={s.fixedEmpty} />}
      {st.recurringPlans.map((p) => {
        const cat = st.categoriesById.get(p.categoryId);
        return (
          <Card key={p.id} testID={`recurring.item.${p.id}`}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1, gap: Space.xxs }}>
                <T variant="subtitle">{p.note || (cat ? categoryLabel(cat, s) : '')}</T>
                <T variant="small" muted>
                  {s.fixedEveryMonth(money(p.amountMinor), p.day)}
                </T>
              </View>
              <Button kind="text" label={s.fixedStop} onPress={() => stop(p.id)} testID={`recurring.stop.${p.id}`} />
            </Row>
          </Card>
        );
      })}
      {adding ? (
        <Card title={s.fixedAdd} testID="recurring.form">
          <Field testID="recurring.amount" label={s.amount} keyboardType="decimal-pad" value={amount} onChangeText={setAmount} autoFocus suffix={currencySymbol(st.currency, st.locale, st.classicSign)} error={error} ltr />
          <Field testID="recurring.note" label={s.note} value={note} onChangeText={setNote} maxLength={40} />
          <T variant="label">{s.category}</T>
          <Row style={{ flexWrap: 'wrap' }} gap={Space.xs}>
            {st.categories.map((cat) => (
              <Chip key={cat.id} testID={`recurring.cat.${cat.id}`} label={categoryLabel(cat, s)} icon={categoryIcon(cat)} selected={(categoryId ?? st.categories[0]?.id) === cat.id} onPress={() => setCategoryId(cat.id)} />
            ))}
          </Row>
          <T variant="label">{s.fixedDay}</T>
          <Row style={{ flexWrap: 'wrap' }} gap={Space.xs}>
            {DAYS.map((d) => (
              <Chip key={d} testID={`recurring.day.${d}`} label={d === 31 ? s.fixedLast : String(d)} selected={day === d} onPress={() => setDay(d)} />
            ))}
          </Row>
          <Row style={{ flexWrap: 'wrap' }}>
            <Button label={s.save} onPress={save} testID="recurring.save" />
            <Button kind="text" label={s.cancel} onPress={() => setAdding(false)} testID="recurring.cancel" />
          </Row>
        </Card>
      ) : (
        <Button label={s.fixedAdd} icon="add" onPress={() => (limitReached('fixedPayments', st.recurringPlans.length, st.plus) ? router.push('/plus') : setAdding(true))} testID="recurring.add" />
      )}
    </Screen>
  );
}
