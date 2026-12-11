import { router } from 'expo-router';
import { View } from 'react-native';

import { incomeTotal, upcoming } from '../../state/selectors';
import { useAppState, useUi } from '../../ui/AppContext';
import { Button, Card, EmptyState, Screen, SectionHeader, T } from '../../ui/components';
import { categoryLabel, formatDateNear } from '../../ui/format';
import { Space } from '../../ui/theme';

/**
 * D-208 — «الالتزامات»: instalments, bills and subscriptions that are about to fall due, in one list.
 * Nothing new is stored: it reads what the app already knows (debt schedules and monthly repeats it learned).
 */
export default function CommitmentsScreen() {
  const st = useAppState();
  const { s, p, money } = useUi();
  const items = upcoming(st, 30);
  const total = items.reduce((a, x) => a + x.amountMinor, 0);
  const income = incomeTotal(st);
  const pct = income > 0 ? Math.round((total / income) * 100) : null;
  const week = items.filter((x) => x.inDays <= 7);
  const later = items.filter((x) => x.inDays > 7);

  const row = (x: (typeof items)[number]) => {
    const cat = x.categoryId != null ? st.categoriesById.get(x.categoryId) : undefined;
    return (
      <View key={x.key} testID={`commit.item.${x.key}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Space.md, paddingVertical: Space.sm }}>
        <View style={{ flex: 1, gap: Space.xxs }}>
          <T variant="body">{x.name || (cat ? categoryLabel(cat, s) : s.commitBill)}</T>
          <T variant="small" muted>
            {`${x.kind === 'debt' ? s.commitDebt : s.commitBill} · ${x.inDays === 0 ? s.commitToday : s.commitIn(x.inDays)} · ${formatDateNear(x.day, st.locale, st.today)}`}
          </T>
        </View>
        <T variant="label" color={x.inDays <= 2 ? p.warning : undefined}>
          {money(x.amountMinor)}
        </T>
      </View>
    );
  };

  return (
    <Screen testID="commitments">
      <Card>
        <T variant="small" muted>
          {s.commitTotal}
        </T>
        <T variant="display" testID="commit.total">
          {money(total)}
        </T>
        {pct != null && total > 0 ? (
          <T variant="small" muted testID="commit.share">
            {s.commitShare(pct)}
          </T>
        ) : null}
      </Card>

      {items.length === 0 ? (
        <EmptyState icon="calendar" title={s.commitEmpty} testID="commit.empty" />
      ) : (
        <>
          {week.length > 0 ? (
            <>
              <SectionHeader title={s.commitWeek} />
              <Card>{week.map(row)}</Card>
            </>
          ) : null}
          {later.length > 0 ? (
            <>
              <SectionHeader title={s.commitLater} />
              <Card>{later.map(row)}</Card>
            </>
          ) : null}
        </>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm }}>
        <Button size="sm" kind="outlined" testID="commit.manage" label={s.commitManage} onPress={() => router.push('/recurring')} />
        <Button size="sm" kind="outlined" testID="commit.debts" label={s.commitDebts} onPress={() => router.push('/wealth')} />
      </View>
    </Screen>
  );
}
