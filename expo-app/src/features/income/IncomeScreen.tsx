import { Pressable, View } from 'react-native';
import { useState } from 'react';

import { incomeTotal } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, Card, confirm, EmptyState, Icon, MonthSwitcher, Toggle, Row, runGuarded, Screen, T, TotalRow } from '../../ui/components';
import { AmountEditor } from '../../ui/InlineEditor';
import { MIN_TAP, Space } from '../../ui/theme';

/** Income lines of the viewed month. */
export default function Income() {
  const st = useAppState();
  const c = useController();
  const { s, p, money, say } = useUi();
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const current = typeof editing === 'number' ? st.incomes.find((i) => i.id === editing) : undefined;
  // Switching month closes an open editor (the entry being edited belongs to the old month).
  const monthKey = `${st.month.year}-${st.month.month}`;
  const [editMonth, setEditMonth] = useState(monthKey);
  if (editMonth !== monthKey) {
    setEditMonth(monthKey);
    setEditing(null);
  }

  async function remove(id: number) {
    const yes = await confirm({ title: s.deleteIncomeConfirm, confirmLabel: s.delete, cancelLabel: s.cancel, destructive: true });
    if (yes && (await runGuarded(() => c.deleteIncome(id), s.errGeneric))) setEditing(null);
  }

  return (
    <Screen testID="income">
      <MonthSwitcher />
      <TotalRow label={s.incomeTotal} value={money(incomeTotal(st))} testID="income.total" />
      {st.salaryPlan && (
        <Card testID="income.auto">
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: Space.xxs }}>
              <T variant="subtitle">{s.autoSalaryTitle}</T>
              <T variant="small" muted testID="income.auto.line">
                {s.autoSalaryLine(money(st.salaryPlan.amountMinor), st.salaryPlan.day)}
              </T>
            </View>
            <Toggle testID="income.auto.off" value onValueChange={() => runGuarded(() => c.setSalaryPlan(null), s.errGeneric)} accessibilityLabel={s.autoSalaryTitle} />
          </Row>
        </Card>
      )}
      {editing != null ? (
        <AmountEditor
          key={String(editing)}
          testID="income.editor"
          title={editing === 'new' ? s.addIncome : s.editIncome}
          initialMinor={current?.amountMinor}
          textLabel={s.incomeLabel}
          textHint={s.incomeLabelHint}
          initialText={current?.label ?? (st.incomes.length === 0 ? s.salaryLabel : '')}
          onCancel={() => setEditing(null)}
          onDelete={current ? () => remove(current.id) : undefined}
          onSave={async (minor, label) => {
            // D-121: the same amount under the same name twice in one month is
            // almost always a double entry (the onboarding salary, then again by hand).
            if (!current && st.incomes.some((i) => i.amountMinor === minor && i.label.trim() === label.trim())) {
              const yes = await confirm({ title: s.incomeDuplicate(money(minor!)), confirmLabel: s.incomeDuplicateAdd, cancelLabel: s.cancel });
              if (!yes) return;
            }
            const ok = await runGuarded(
              () => (current ? c.updateIncome({ ...current, amountMinor: minor!, label }) : c.addIncome(minor!, label)),
              s.errGeneric,
            );
            if (ok) setEditing(null);
          }}
        />
      ) : (
        <Button label={s.addIncome} icon="add" onPress={() => setEditing('new')} testID="income.add" />
      )}
      {st.incomes.length === 0 ? (
        <EmptyState
          icon="wallet"
          title={s.noIncomeYet}
          action={
            st.previousMonthHasIncome ? (
              <Button kind="tonal" label={s.copyLastMonthIncome} onPress={() => runGuarded(c.copyIncomeFromPreviousMonth, s.errGeneric)} testID="income.copy" />
            ) : undefined
          }
        />
      ) : (
        st.incomes.map((i) => (
          <Pressable
            key={i.id}
            testID={`income.row.${i.id}`}
            accessibilityRole="button"
            accessibilityLabel={say(`${i.label || s.income}${s.listSep}${money(i.amountMinor)}`)}
            accessibilityHint={s.edit}
            onPress={() => setEditing(i.id)}
            style={{ minHeight: MIN_TAP, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: p.outline }}
          >
            <Row>
              <Icon name="wallet" color={p.onSurfaceMuted} />
              <View style={{ flex: 1 }}>
                <T>{i.label || s.income}</T>
              </View>
              <T variant="amount" color={p.income}>
                {money(i.amountMinor)}
              </T>
            </Row>
          </Pressable>
        ))
      )}
      <View style={{ height: Space.lg }} />
    </Screen>
  );
}
