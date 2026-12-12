import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { HeroHeader } from '../../ui/heroBand';

import type { Category } from '../../domain/models';
import { budgetOutlooks, cycleDate, spends, totalBudget } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { ProgressBar, Row, runGuarded, Screen, T } from '../../ui/components';
import { categoryIcon, categoryLabel, formatDayShort } from '../../ui/format';
import { AmountEditor } from '../../ui/InlineEditor';
import { Panel, pct1, Pill, RowBadge, Ticker, type Tone, toneColors, WatchRow } from '../../ui/premium';
import { Space } from '../../ui/theme';

/** Green under 80 % of the limit, gold from 80 %, red past it: the bar, the pill and the figure agree. */
const toneOf = (used: number): Tone => (used > 1 ? 'bad' : used >= 0.8 ? 'gold' : 'good');
const barOf = (t: Tone) => (t === 'bad' ? 'danger' : t === 'gold' ? 'caution' : 'progress');

/**
 * Per-category monthly limits (they repeat every month). D-216: laid out like a
 * watchlist — what is left of the whole budget big at the top with how much of it is
 * used; then one row per limit with what is left of it, a slim bar and its share.
 */
export default function Budgets() {
  const st = useAppState();
  const c = useController();
  const { s, p, money } = useUi();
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
  const total = totalBudget(st);
  const spentLimited = limited.reduce((a, x) => a + (spentBy.get(x.id) ?? 0), 0);
  const left = total - spentLimited;
  const used = total > 0 ? spentLimited / total : 0;
  const tone = toneOf(used);
  const bad = toneColors(p.dark, 'bad', p.onSurfaceMuted).ink;

  const editor = (cat: Category, limit: number | undefined) => (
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
    />
  );

  return (
    <Screen testID="budgets">
      {/* D-128: a tab now, so it opens on the green band like every tab. */}
      <HeroHeader title={s.budgetsScreenTitle} overlap={st.budgets.size > 0} />
      {st.budgets.size > 0 && (
        <Panel testID="budgets.summary">
          <Ticker
            caption={left >= 0 ? s.budLeftCaption : s.budOverCaption}
            minor={Math.abs(left)}
            icon="target"
            tone={tone}
            color={left < 0 ? bad : undefined}
            below={
              <Row gap={Space.sm} style={{ flexWrap: 'wrap' }}>
                <Pill text={pct1(used)} tone={tone} testID="budgets.used" />
                <T variant="small" muted>
                  {s.budSpentOf(money(spentLimited), money(total))}
                </T>
              </Row>
            }
          />
          <ProgressBar value={used} tone={barOf(tone)} label={`${s.monthlyLimit}: ${money(total)}`} />
        </Panel>
      )}
      {limited.length > 0 && (
        <Panel testID="budgets.list" style={{ gap: 0, paddingVertical: Space.xs }}>
          {limited.map((cat, i) => {
            const limit = st.budgets.get(cat.id) ?? 0;
            if (editing === cat.id) return <View key={cat.id} style={{ paddingVertical: Space.sm }}>{editor(cat, limit)}</View>;
            const spent = spentBy.get(cat.id) ?? 0;
            const u = limit > 0 ? spent / limit : spent > 0 ? 2 : 0;
            const t = toneOf(u);
            const over = spent > limit;
            const o = outlook.get(cat.id);
            const name = categoryLabel(cat, s);
            return (
              <WatchRow
                key={cat.id}
                testID={`budget.row.${cat.id}`}
                divider={i > 0}
                onPress={() => setEditing(cat.id)}
                hint={s.edit}
                label={[name, s.budgetUsage(money(spent), money(limit)), `${money(Math.abs(limit - spent))} ${over ? s.budOverWord : s.budLeftWord}`].join(s.listSep)}
                badge={<RowBadge icon={categoryIcon(cat)} />}
                title={name}
                value={money(Math.abs(limit - spent))}
                valueColor={over ? bad : undefined}
                under={
                  <T variant="small" muted color={over ? bad : undefined}>
                    {over ? s.budOverWord : s.budLeftWord}
                  </T>
                }
              >
                <Row gap={Space.sm} style={{ justifyContent: 'space-between' }}>
                  <T variant="small" muted numberOfLines={1} style={{ flexShrink: 1 }}>
                    {s.budgetUsage(money(spent), money(limit))}
                  </T>
                  <Pill text={pct1(u)} tone={t} />
                </Row>
                <ProgressBar value={u} tone={barOf(t)} height={6} />
                {o?.status === 'willExceed' && (
                  <T variant="small" color={p.warning} testID={`budget.outlook.${cat.id}`}>
                    {s.budgetRunout(formatDayShort(cycleDate(st, o.day), st.locale))}
                  </T>
                )}
                {o?.status === 'within' && (
                  <T variant="small" color={p.positive} testID={`budget.outlook.${cat.id}`}>
                    {s.budgetWithin(money(o.projectedMinor))}
                  </T>
                )}
              </WatchRow>
            );
          })}
        </Panel>
      )}
      {open.length > 0 && limited.length > 0 && (
        <T variant="label" muted testID="budgets.openHeader" style={{ marginTop: Space.sm }}>
          {s.noLimit}
        </T>
      )}
      {open.length > 0 && (
        <Panel testID="budgets.open" style={{ gap: 0, paddingVertical: Space.xs }}>
          {open.map((cat, i) =>
            editing === cat.id ? (
              <View key={cat.id} style={{ paddingVertical: Space.sm }}>
                {editor(cat, undefined)}
              </View>
            ) : (
              <WatchRow
                key={cat.id}
                testID={`budget.row.${cat.id}`}
                divider={i > 0}
                onPress={() => setEditing(cat.id)}
                hint={s.edit}
                label={`${categoryLabel(cat, s)}${s.listSep}${s.noLimit}`}
                badge={<RowBadge icon={categoryIcon(cat)} />}
                title={categoryLabel(cat, s)}
                under={
                  <T variant="small" color={p.primary}>
                    {s.moneyLimit}
                  </T>
                }
              />
            ),
          )}
        </Panel>
      )}
    </Screen>
  );
}
