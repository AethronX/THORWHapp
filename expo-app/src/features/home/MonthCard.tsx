import { router } from 'expo-router';
import { View } from 'react-native';
import { expenseTotal, incomeTotal, availableTotal, monthRemaining, netCashFlow, safeToSpend } from '../../state/selectors';
import { useAppState, useUi } from '../../ui/AppContext';
import { Button, Card, Icon, ProgressBar, Row, T } from '../../ui/components';
import { formatMonth } from '../../ui/format';
import { IconSize, Space } from '../../ui/theme';

/** The month in plain figures: spent, what is left, and the bar between them. */
export function MonthCard() {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  const net = netCashFlow(st);
  const safe = safeToSpend(st);
  const income = incomeTotal(st);
  const spent = expenseTotal(st);
  const available = availableTotal(st);
  const remaining = monthRemaining(st);
  const carried = st.carryOverMinor;
  const month = formatMonth(st.month, st.locale);
  const used = available > 0 ? Math.max(0, Math.min(1, spent / available)) : 0;

  const column = (label: string, value: string, testID: string, a11y: string, sub?: string, end = false) => (
    <View accessible accessibilityLabel={a11y} testID={testID} style={{ flex: 1, alignItems: end ? 'flex-end' : 'flex-start', gap: Space.xxs }}>
      <T variant="small" muted>
        {label}
      </T>
      <T variant="amount">{value}</T>
      {sub ? (
        <T variant="small" muted testID={`${testID}.sub`}>
          {sub}
        </T>
      ) : null}
    </View>
  );

  return (
    <Card testID="home.month">
      <Row style={{ alignItems: 'flex-start' }} gap={Space.md}>
        {column(s.monthSpent, money(spent), 'summary.expenses', say(`${s.monthSpent}: ${money(spent)}`))}
        {safe
          ? column(
              s.monthLeft,
              money(remaining),
              'summary.net',
              say(`${s.monthLeft}${s.listSep}${month}: ${money(remaining)}. ${carried > 0 ? `${s.income}: ${money(income)}${s.listSep}${s.carriedOver}: ${money(carried)}` : `${s.netDefinition} ${s.income}: ${money(income)}`}`),
              carried > 0 ? (income > 0 ? `${s.income}: ${money(income)}\n${s.carriedShort}: ${money(carried)}` : `${s.carriedShort}: ${money(carried)}`) : `${s.income}: ${money(income)}`,
              true,
            )
          : column(s.income, money(income), 'summary.income', say(`${s.income}: ${money(income)}`), undefined, true)}
      </Row>
      {available > 0 && <ProgressBar value={used} tone={net < 0 ? 'danger' : 'progress'} testID="summary.bar" />}
      {/* Honest about the data: only what the user recorded. */}
      <Row gap={Space.xs} style={{ alignItems: 'flex-start' }}>
        <Icon name="info" size={IconSize.xs} color={p.textSubtle} weight="regular" />
        <View style={{ flex: 1 }}>
          <T variant="small" color={p.textSubtle} testID="summary.dataNote">
            {s.dataNote}
          </T>
        </View>
      </Row>
      {/* D-092: the card answers "where did it go?" one tap away. */}
      <Button size="sm" kind="text" icon="analytics" label={s.monthDetails} onPress={() => router.push('/analytics')} testID="home.month.details" />
    </Card>
  );
}
