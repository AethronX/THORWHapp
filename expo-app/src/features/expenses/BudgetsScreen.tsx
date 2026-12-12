import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { HeroHeader } from '../../ui/heroBand';

import type { Category } from '../../domain/models';
import { budgetOutlooks, cycleDate, incomeTotal, monthEndForecast, safeToSpend, spends, totalBudget, upcoming } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Icon, ProgressBar, Row, runGuarded, Screen, T } from '../../ui/components';
import { categoryIcon, categoryLabel, formatDayShort } from '../../ui/format';
import { AmountEditor } from '../../ui/InlineEditor';
import { MetricTile, Panel, pct1, RowBadge, SectionLabel, Ticker, type Tone, toneColors, WatchRow } from '../../ui/premium';
import { IconSize, Space } from '../../ui/theme';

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
  const forecast = monthEndForecast(st);
  const safe = safeToSpend(st);
  const income = incomeTotal(st);
  const due = upcoming(st);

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
              // Two texts, not one string: a percentage after two amounts reorders itself in Arabic.
              <Row gap={Space.sm} style={{ justifyContent: 'space-between' }}>
                <T variant="small" muted numberOfLines={1} style={{ flexShrink: 1 }}>
                  {s.budSpentOf(money(spentLimited), money(total))}
                </T>
                <T variant="label" muted testID="budgets.used">
                  {pct1(used)}
                </T>
              </Row>
            }
          />
          <ProgressBar value={used} tone={barOf(tone)} label={`${s.monthlyLimit}: ${money(total)}`} />
        </Panel>
      )}
      {/* D-217: the forecasts that already exist, where limits are managed: the month's end at today's pace, and what a day can take. */}
      {(forecast != null || safe) && (
        <Row gap={Space.sm} style={{ flexWrap: 'wrap', alignItems: 'stretch' }} testID="budgets.outlook">
          {forecast != null && <MetricTile label={s.budForecast} value={money(forecast)} sub={s.budForecastSub} tone={income > 0 && forecast > income ? 'bad' : 'neutral'} testID="budgets.forecast" />}
          {safe && <MetricTile label={s.safeTitle} value={money(safe.perDayMinor)} sub={safe.untilPayday ? s.safeUntilPayday(safe.daysLeft) : s.safeUntilMonthEnd(safe.daysLeft)} tone={safe.perDayMinor > 0 ? 'neutral' : 'bad'} testID="budgets.safe" />}
        </Row>
      )}
      {limited.length > 0 && <SectionLabel title={s.budLimits} />}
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
                {/* D-217: one bar and one quiet line — the bar's colour carries the state; no pill. */}
                <ProgressBar value={u} tone={barOf(t)} height={6} />
                <T variant="small" muted numberOfLines={1}>
                  {s.budgetUsage(money(spent), money(limit))}
                </T>
                {o?.status === 'willExceed' && (
                  // D-217: a small amber mark carries the alert; the sentence stays quiet.
                  <Row gap={Space.xs}>
                    <Icon name="warning" size={IconSize.sm} color={p.warning} />
                    <T variant="small" muted testID={`budget.outlook.${cat.id}`} style={{ flexShrink: 1 }}>
                      {s.budgetRunout(formatDayShort(cycleDate(st, o.day), st.locale))}
                    </T>
                  </Row>
                )}
                {o?.status === 'within' && (
                  <T variant="small" muted testID={`budget.outlook.${cat.id}`}>
                    {s.budgetWithin(money(o.projectedMinor))}
                  </T>
                )}
              </WatchRow>
            );
          })}
        </Panel>
      )}
      {/* Upcoming payments (debt instalments and monthly repeats seen in the last 3 months, D-062): what the limits must still carry. */}
      {due.length > 0 && (
        <>
          <SectionLabel title={s.budUpcoming} />
          <Panel testID="budgets.upcoming" style={{ gap: 0, paddingVertical: Space.xs }}>
            {due.map((u, i) => {
              const cat = u.categoryId != null ? st.categoriesById.get(u.categoryId) : undefined;
              return (
                <WatchRow
                  key={u.key}
                  divider={i > 0}
                  label={`${u.name}${s.listSep}${money(u.amountMinor)}${s.listSep}${s.inDays(u.inDays)}`}
                  badge={<RowBadge icon={cat ? categoryIcon(cat) : 'calendar'} />}
                  title={u.name}
                  sub={
                    <T variant="small" muted={u.inDays > 2} color={u.inDays <= 2 ? p.warning : undefined}>
                      {`${s.inDays(u.inDays)} · ${formatDayShort(u.day, st.locale)}`}
                    </T>
                  }
                  value={money(u.amountMinor)}
                />
              );
            })}
          </Panel>
        </>
      )}
      {open.length > 0 && limited.length > 0 && (
        <View testID="budgets.openHeader">
          <SectionLabel title={s.noLimit} />
        </View>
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
