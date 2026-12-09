import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { HeroHeader } from '../../ui/heroBand';

import { budgetOutlooks, spends, totalBudget } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { CategoryBadge, Row, runGuarded, Screen, T, TotalRow } from '../../ui/components';
import { categoryLabel, formatDayShort } from '../../ui/format';
import { AmountEditor } from '../../ui/InlineEditor';
import { MIN_TAP, Space } from '../../ui/theme';

/** Per-category monthly limits (they repeat every month). */
export default function Budgets() {
  const st = useAppState();
  const c = useController();
  const { s, p, money, say } = useUi();
  // `focus` + `suggest`: opened from a guidance step to set or change one limit.
  const { focus, suggest } = useLocalSearchParams<{ focus?: string; suggest?: string }>();
  const [editing, setEditing] = useState<number | null>(focus ? Number(focus) : null);
  const suggested = suggest && /^\d+$/.test(suggest) ? Number(suggest) : undefined;
  const spentBy = new Map(spends(st).map((x) => [x.category.id, x.spentMinor]));
  // Looking ahead (D-062): at this month's pace, does the limit hold? Current month, everyday categories only.
  const outlook = budgetOutlooks(st);
  // D-120: categories with a limit first; the rest gather under one «بدون حد» heading
  // instead of repeating it on every row.
  const limited = st.categories.filter((x) => st.budgets.has(x.id));
  const open = st.categories.filter((x) => !st.budgets.has(x.id));

  return (
    <Screen testID="budgets">
      {/* D-128: a tab now, so it opens on the green band like every tab. */}
      <HeroHeader title={s.budgetsScreenTitle} overlap={false} />
      {st.budgets.size > 0 && <TotalRow label={s.monthlyLimit} value={money(totalBudget(st))} />}
      {[...limited, ...open].map((cat, i) => {
        const header =
          i === limited.length && limited.length > 0 ? (
            <T key={`h${cat.id}`} variant="label" muted testID="budgets.openHeader" style={{ marginTop: Space.md }}>
              {s.noLimit}
            </T>
          ) : null;
        const limit = st.budgets.get(cat.id);
        const o = limit != null ? outlook.get(cat.id) : undefined;
        if (editing === cat.id) {
          return [
            header,
            <AmountEditor
              key={cat.id}
              testID="budget.editor"
              title={categoryLabel(cat, s)}
              initialMinor={limit ?? (focus && Number(focus) === cat.id ? suggested : undefined)}
              allowEmpty
              onCancel={() => setEditing(null)}
              onDelete={limit != null ? () => runGuarded(() => c.setBudget(cat.id, null), s.errGeneric).then((ok) => ok && setEditing(null)) : undefined}
              deleteLabel={s.noLimit}
              onSave={async (minor) => {
                if (await runGuarded(() => c.setBudget(cat.id, minor), s.errGeneric)) setEditing(null);
              }}
            />,
          ];
        }
        return [
          header,
          <Pressable
            key={cat.id}
            testID={`budget.row.${cat.id}`}
            accessibilityRole="button"
            accessibilityLabel={say(`${categoryLabel(cat, s)}${s.listSep}${limit == null ? s.noLimit : money(limit)}`)}
            accessibilityHint={s.edit}
            onPress={() => setEditing(cat.id)}
            style={{ minHeight: MIN_TAP, justifyContent: 'center', paddingVertical: Space.xs, borderBottomWidth: 1, borderBottomColor: p.outline }}
          >
            <Row>
              <CategoryBadge category={cat} />
              <View style={{ flex: 1 }}>
                <T>{categoryLabel(cat, s)}</T>
                {limit != null && (
                  <T variant="small" muted>
                    {s.budgetUsage(money(spentBy.get(cat.id) ?? 0), money(limit))}
                  </T>
                )}
                {o?.status === 'willExceed' && (
                  <T variant="small" color={p.warning} testID={`budget.outlook.${cat.id}`}>
                    {s.budgetRunout(formatDayShort({ year: st.today.year, month: st.today.month, day: o.day }, st.locale))}
                  </T>
                )}
                {o?.status === 'within' && (
                  <T variant="small" color={p.positive} testID={`budget.outlook.${cat.id}`}>
                    {s.budgetWithin(money(o.projectedMinor))}
                  </T>
                )}
              </View>
              {limit == null ? (
                <T variant="small" color={p.primary}>
                  {s.moneyLimit}
                </T>
              ) : (
                <T variant="amount">{money(limit)}</T>
              )}
            </Row>
          </Pressable>,
        ];
      })}
    </Screen>
  );
}
