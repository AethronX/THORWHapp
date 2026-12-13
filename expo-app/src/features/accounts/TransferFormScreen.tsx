import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { minorToEditable, parseAmount } from '../../core/amountParser';
import { addDays, type Day } from '../../core/dates';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, Chip, DangerZone, EmptyState, Field, Row, runGuarded, Screen, T } from '../../ui/components';
import { DateField } from '../../ui/DateField';
import { haptic } from '../../ui/feedback';
import { amountErrorText, currencySymbol } from '../../ui/format';
import { showToast } from '../../ui/toast';
import { Space } from '../../ui/theme';

/**
 * D-225: edit or delete one transfer (`/transfer/<id>`). A transfer moves money between two of
 * your accounts: it is never income or spending, so only the two balances change.
 */
export default function TransferForm() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TransferFormBody key={id} />;
}

function TransferFormBody() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const st = useAppState();
  const c = useController();
  const { s, p } = useUi();
  const existing = [...st.monthTransfers, ...st.transfers].find((t) => String(t.id) === id);

  const [amount, setAmount] = useState(existing ? minorToEditable(existing.amountMinor, st.currency) : '');
  const [from, setFrom] = useState<number | null>(existing?.fromId ?? null);
  const [to, setTo] = useState<number | null>(existing?.toId ?? null);
  const [day, setDay] = useState<Day>(existing?.day ?? st.today);
  const [note, setNote] = useState(existing?.note ?? '');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!existing) {
    return (
      <Screen testID="transferForm" title={s.accEditTransfer}>
        <EmptyState icon="swap" title={s.accTransferGone} />
      </Screen>
    );
  }

  const parsed = parseAmount(amount, st.currency);
  const same = from != null && from === to;
  const amountError = submitted && !parsed.ok ? amountErrorText(parsed.error, st.currency, s) : null;

  async function save() {
    setSubmitted(true);
    if (!parsed.ok || from == null || to == null || same || !existing) return;
    setBusy(true);
    const ok = await runGuarded(() => c.updateTransfer({ id: existing.id, fromId: from, toId: to, amountMinor: parsed.minor, day, note }), s.errGeneric);
    setBusy(false);
    if (ok) router.back();
  }

  // Delete at once and offer Undo, as for an expense.
  async function remove() {
    if (!existing) return;
    const { fromId, toId, amountMinor, day: d, note: n } = existing;
    if (await runGuarded(() => c.deleteTransfer(existing.id), s.errGeneric)) {
      haptic.success();
      router.back();
      showToast({ message: s.accTransferDeleted, actionLabel: s.undo, onAction: () => runGuarded(() => c.addTransfer({ fromId, toId, amountMinor, day: d, note: n }), s.errGeneric) });
    }
  }

  const picker = (label: string, value: number | null, set: (id: number) => void, tid: string) => (
    <View style={{ gap: Space.sm }}>
      <T variant="label">{label}</T>
      <Row style={{ flexWrap: 'wrap' }} gap={Space.xs}>
        {st.accounts.map((a) => (
          <Chip key={a.id} testID={`${tid}.${a.id}`} label={a.name} icon="wallet" selected={value === a.id} onPress={() => set(a.id)} />
        ))}
      </Row>
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ title: s.accEditTransfer }} />
      <Screen testID="transferForm" title={s.accEditTransfer}>
        <T variant="small" muted>
          {s.accTransferNote}
        </T>
        <Field
          testID="transfer.amount"
          label={s.amount}
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
          suffix={currencySymbol(st.currency, st.locale, st.classicSign)}
          error={amountError}
          ltr
        />
        {picker(s.accFrom, from, setFrom, 'transfer.from')}
        {picker(s.accTo, to, setTo, 'transfer.to')}
        {same && (
          <T variant="small" color={p.negative} testID="transfer.same">
            {s.accTransferSame}
          </T>
        )}
        <DateField
          label={s.date}
          value={day}
          onChange={setDay}
          max={st.today}
          shortcuts={[
            { label: s.today, day: st.today },
            { label: s.yesterday, day: addDays(st.today, -1) },
          ]}
          testID="transfer.date"
        />
        <Field testID="transfer.note" label={s.note} value={note} onChangeText={setNote} maxLength={120} />
        <Button label={s.save} onPress={save} disabled={busy} testID="transfer.save" />
        <DangerZone>
          <Button kind="danger" icon="delete" label={s.delete} onPress={remove} disabled={busy} testID="transfer.delete" />
        </DangerZone>
      </Screen>
    </>
  );
}
