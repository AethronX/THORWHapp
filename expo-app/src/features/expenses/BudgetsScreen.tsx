import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HeroHeader } from '../../ui/heroBand';

import type { Category } from '../../domain/models';
import { daysInMonth } from '../../core/dates';
import { budgetPace } from '../../domain/analytics';
import { budgetSanity, NEAR_AT } from '../../domain/monthReport';
import { paceDay } from '../../core/cycle';
import { budgetOutlooks, cycleDate, incomeTotal, isViewingCurrentMonth, monthEndForecast, safeToSpend, spends, totalBudget, upcoming } from '../../state/selectors';
import { Amount } from '../../ui/amount';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { confirm, ProgressBar, Row, runGuarded, Screen, T } from '../../ui/components';
import { categoryIcon, categoryLabel, formatDayShort } from '../../ui/format';
import { AmountEditor } from '../../ui/InlineEditor';
import { MetricTile, Panel, pct1, RowBadge, SectionLabel, StatusTag, Ticker, type Tone, toneColors, WatchRow } from '../../ui/premium';
import { Space } from '../../ui/theme';

/** Green under 80 % of the limit, gold from 80 %, red past it: the bar, the pill and the figure agree. */
const toneOf = (used: number): Tone => (used > 1 ? 'bad' : used >= NEAR_AT ? 'gold' : 'good');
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
  // D-218: how far through the month today is — a fact, not a forecast — drawn as a mark on the bar.
  const pd = paceDay(st.today, st.cycleStart);
  const elapsed = isViewingCurrentMonth(st) ? Math.min(1, pd.day / daysInMonth(pd.year, pd.month)) : null;
  const bp = total > 0 && elapsed != null && spentLimited > 0 ? budgetPace(total, spentLimited, pd) : null;
  const usedOf = (cat: Category) => {
    const limit = st.budgets.get(cat.id) ?? 0;
    const spent = spentBy.get(cat.id) ?? 0;
    return limit > 0 ? spent / limit : spent > 0 ? 2 : 0;
  };
  const isOver = (cat: Category) => (spentBy.get(cat.id) ?? 0) > (st.budgets.get(cat.id) ?? 0);
  const overN = limited.filter(isOver).length;
  const nearN = limited.filter((x) => !isOver(x) && toneOf(usedOf(x)) === 'gold').length;
  // Limits that need you come first: over, then near, then the rest in their usual order.
  const rank = (cat: Category) => (isOver(cat) ? 0 : toneOf(usedOf(cat)) === 'gold' ? 1 : 2);
  const ordered = [...limited].sort((a, b) => rank(a) - rank(b));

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
        // D-226: a limit above the month's whole income, or one that looks like extra zeros, is checked first.
        const check = minor == null ? 'ok' : budgetSanity(minor, incomeTotal(st), st.currency.exponent);
        if (check !== 'ok' && minor != null) {
          const body = check === 'overIncome' ? s.budgetBigIncome(money(minor), money(incomeTotal(st))) : s.budgetBigHuge(money(minor));
          if (!(await confirm({ title: s.budgetBigTitle, body, confirmLabel: s.budgetBigSave, cancelLabel: s.budgetBigFix }))) return;
        }
        if (await runGuarded(() => c.setBudget(cat.id, minor), s.errGeneric)) setEditing(null);
      }}
    />
  );

  return (
    <Screen testID="budgets">
      {/* D-128: a tab now, so it opens on the green band like every tab. */}
      <HeroHeader title={s.budgetsScreenTitle} overlap={st.budgets.size > 0} />
      {st.budgets.size > 0 && (
        <Panel kind="hero" testID="budgets.summary">
          <Ticker
            caption={left >= 0 ? s.budLeftCaption : s.budOverCaption}
            minor={Math.abs(left)}
            icon="target"
            tone={tone}
            color={left < 0 ? bad : undefined}
            below={
              overN + nearN > 0 ? (
                <Row gap={Space.xs} style={{ flexWrap: 'wrap' }} testID="budgets.status">
                  {overN > 0 && <StatusTag text={s.budOverCount(overN)} tone="bad" icon="error" />}
                  {nearN > 0 && <StatusTag text={s.budNearCount(nearN)} tone="gold" icon="warning" />}
                </Row>
              ) : undefined
            }
          />
          <View style={{ gap: Space.xs }}>
            <View>
              <ProgressBar value={used} tone={barOf(tone)} label={`${s.monthlyLimit}: ${money(total)}`} />
              {elapsed != null && (
                <View
                  testID="budgets.pace"
                  accessible
                  accessibilityLabel={s.budPaceMark(pct1(elapsed))}
                  style={{ position: 'absolute', top: -3, bottom: -3, width: 2, borderRadius: 1, start: `${Math.round(elapsed * 1000) / 10}%`, backgroundColor: p.onSurface }}
                />
              )}
            </View>
            {/* Two texts, not one string: a percentage after words reorders itself in Arabic. */}
            <Row gap={Space.sm} style={{ justifyContent: 'space-between' }}>
              <T variant="small" muted testID="budgets.used">
                {s.budUsedPct(pct1(used))}
              </T>
              {elapsed != null && (
                <T variant="small" muted>
                  {s.budPaceMark(pct1(elapsed))}
                </T>
              )}
            </Row>
          </View>
          {/* Budget, spent, left: the three numbers people look for, in one row, split by hairlines. */}
          <Row testID="budgets.stats" style={{ alignItems: 'stretch', borderTopWidth: StyleSheet.hairlineWidth, borderColor: p.outline, paddingTop: Space.md }}>
            {[
              [s.budStatBudget, total, undefined],
              [s.budStatSpent, spentLimited, undefined],
              [left >= 0 ? s.budStatLeft : s.budStatOver, Math.abs(left), left < 0 ? bad : undefined],
            ].map(([label, minor, color], i) => (
              <View key={String(label)} style={{ flex: 1, gap: 2, alignItems: 'center', borderStartWidth: i > 0 ? StyleSheet.hairlineWidth : 0, borderColor: p.outline }}>
                <T variant="small" muted numberOfLines={1}>
                  {label as string}
                </T>
                <Amount text={money(minor as number)} size="small" color={color as string | undefined} />
              </View>
            ))}
          </Row>
        </Panel>
      )}
      {/*
        D-224: with limits set, both tiles speak about the budget — what a day can take from what is left of it,
        and where budgeted spending lands at today's pace against the limit. Income-based figures stay on Home.
      */}
      {bp && (
        <Row gap={Space.sm} style={{ flexWrap: 'wrap', alignItems: 'stretch' }} testID="budgets.outlook">
          <MetricTile label={s.budForecast} value={money(bp.projectedMinor)} sub={s.budForecastLimit(money(total))} tone={bp.projectedMinor > total ? 'bad' : 'neutral'} testID="budgets.forecast" />
          <MetricTile label={s.budPerDay} value={money(bp.perDayMinor)} sub={s.safeUntilMonthEnd(bp.daysLeft)} tone={bp.perDayMinor > 0 ? 'neutral' : 'bad'} testID="budgets.safe" />
        </Row>
      )}
      {/* No limits yet: the month's end at today's pace against income, and what a day can take of the month's money. */}
      {!bp && (forecast != null || safe) && (
        <Row gap={Space.sm} style={{ flexWrap: 'wrap', alignItems: 'stretch' }} testID="budgets.outlook">
          {forecast != null && <MetricTile label={s.budForecast} value={money(forecast)} sub={income > 0 ? s.budForecastIncome(money(income)) : s.budForecastSub} tone={income > 0 && forecast > income ? 'bad' : 'neutral'} testID="budgets.forecast" />}
          {safe && <MetricTile label={s.safeTitle} value={money(safe.perDayMinor)} sub={safe.untilPayday ? s.safeUntilPayday(safe.daysLeft) : s.safeUntilMonthEnd(safe.daysLeft)} tone={safe.perDayMinor > 0 ? 'neutral' : 'bad'} testID="budgets.safe" />}
        </Row>
      )}
      {limited.length > 0 && <SectionLabel title={s.budLimits} />}
      {limited.length > 0 && (
        <Panel kind="list" testID="budgets.list">
          {ordered.map((cat, i) => {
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
                {/* D-217: one bar and one quiet line. D-218: a tag only where the limit needs you — near (80 %+) or over. */}
                <ProgressBar value={u} tone={barOf(t)} height={6} />
                <Row gap={Space.sm} style={{ justifyContent: 'space-between' }}>
                  <T variant="small" muted numberOfLines={1} style={{ flexShrink: 1 }}>
                    {s.budgetUsage(money(spent), money(limit))}
                  </T>
                  {over ? (
                    <StatusTag text={s.budOverTag} tone="bad" icon="error" testID={`budget.status.${cat.id}`} />
                  ) : t === 'gold' ? (
                    <StatusTag text={s.budNearTag} tone="gold" icon="warning" testID={`budget.status.${cat.id}`} />
                  ) : null}
                </Row>
                {o?.status === 'willExceed' && (
                  // D-218: the tag above carries the alert; the run-out date stays one quiet sentence.
                  <T variant="small" muted testID={`budget.outlook.${cat.id}`}>
                    {s.budgetRunout(formatDayShort(cycleDate(st, o.day), st.locale))}
                  </T>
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
          <Panel kind="list" testID="budgets.upcoming">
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
        <Panel kind="list" testID="budgets.open">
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
