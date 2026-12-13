import { router } from 'expo-router';
import { useContext, useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, TextInput, View } from 'react-native';

import { addDays, compareDays, type Day, dayToDate } from '../../core/dates';
import type { Expense } from '../../domain/models';
import { filterExpenses, isFiltering } from '../../domain/search';
import { defaultAccountId } from '../../domain/accounts';
import { ACCOUNT_KIND_ICONS } from '../../ui/accountKinds';
import { expenseTotal, incomeTotal, isViewingCurrentMonth, unusual } from '../../state/selectors';
import { Amount } from '../../ui/amount';
import { useAppState, useUi } from '../../ui/AppContext';
import { Button, CategoryBadge, Chip, EmptyState, Icon, KeyboardAware, READABLE_WIDTH, Row, T } from '../../ui/components';
import { Sparkline } from '../../ui/lineChart';
import { Delta, Panel, RangeTabs, RowBadge, StatusTag, Ticker } from '../../ui/premium';
import { trendData } from '../../ui/trendData';
import { categoryIcon, categoryLabel, formatDate, formatDayShort, formatMonth } from '../../ui/format';
import { Fin, Fonts, IconSize, MIN_TAP, Nav, Radii, richColors, Space } from '../../ui/theme';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { HeroHeader } from '../../ui/heroBand';
import { Aurora, useGlassCard } from '../../ui/glass';

/** Categories named in the summary bar; the rest share one "other" segment. */

interface DaySection {
  key: string;
  day: Day;
  totalMinor: number;
  data: Expense[];
}

/**
 * Expenses of the viewed month (D-064): one total with where it went, then
 * search, then the list grouped by day — the way bank and card apps show a
 * statement, so "what did I spend on Tuesday?" is answered by scrolling, not reading dates.
 */
export default function Expenses() {
  const st = useAppState();
  const { s, p, money, rtl, say } = useUi();
  const insets = useContext(SafeAreaInsetsContext) ?? { bottom: 0 }; // no provider in some tests
  const k = richColors(p.dark);
  const pane = useGlassCard();
  const trend = trendData(st, 'spent');
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [accountId, setAccountId] = useState<number | null>(null);
  const [filters, setFilters] = useState(false);
  // D-218: today, this week (from Sunday, the Gulf work week) or the whole month — only for the month you are in.
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('month');
  const live = isViewingCurrentMonth(st);
  const span = live ? period : 'month';
  const from = span === 'day' ? st.today : span === 'week' ? addDays(st.today, -dayToDate(st.today).getDay()) : null;
  const odd = unusual(st);

  const nameOf = (id: number) => {
    const c = st.categoriesById.get(id);
    return c ? categoryLabel(c, s) : '';
  };
  const filter = { query, categoryId, accountId, defaultAccountId: defaultAccountId(st.accounts) };
  const filtering = isFiltering(filter) || from != null;
  const shown = filterExpenses(st.expenses, filter, nameOf).filter((e) => from == null || compareDays(e.date, from) >= 0);
  const shownTotal = shown.reduce((t, e) => t + e.amountMinor, 0);
  // Categories that have expenses this month, biggest first (chips and the summary bar).
  const byCat = [...st.expenses.reduce((m, e) => m.set(e.categoryId, (m.get(e.categoryId) ?? 0) + e.amountMinor), new Map<number, number>())].sort((a, b) => b[1] - a[1]);
  const used = byCat.map(([id]) => st.categoriesById.get(id)).filter((c): c is NonNullable<typeof c> => !!c);
  const clear = () => {
    setQuery('');
    setCategoryId(null);
    setAccountId(null);
    setPeriod('month');
  };

  // Rows arrive newest first; consecutive rows of the same day form a section.
  const sections: DaySection[] = [];
  for (const e of shown) {
    const last = sections[sections.length - 1];
    if (last && compareDays(last.day, e.date) === 0) {
      last.data.push(e);
      last.totalMinor += e.amountMinor;
    } else {
      sections.push({ key: `${e.date.year}-${e.date.month}-${e.date.day}`, day: e.date, totalMinor: e.amountMinor, data: [e] });
    }
  }
  const dayTitle = (d: Day) => {
    if (compareDays(d, st.today) === 0) return s.weekToday;
    if (compareDays(d, addDays(st.today, -1)) === 0) return s.yesterday;
    return `${s.weekdays[dayToDate(d).getDay()]}${s.listSep}${formatDayShort(d, st.locale)}`;
  };

  const total = expenseTotal(st);
  const income = incomeTotal(st);
  const month = formatMonth(st.month, st.locale);

  /*
   * The rows are virtualised (performance review #23): a month with hundreds
   * of expenses used to mount every row at once. Everything above them is the
   * list header.
   */
  return (
    <KeyboardAware>
      <View style={{ flex: 1, backgroundColor: p.background }}>
      <Aurora />
      <SectionList<Expense, DaySection>
        testID="expenses"
        style={{ backgroundColor: 'transparent' }}
        contentContainerStyle={{ padding: Space.gutter, paddingBottom: Nav.clearance(insets.bottom), width: '100%', maxWidth: READABLE_WIDTH, alignSelf: 'center' }}
        keyboardShouldPersistTaps="handled"
        sections={sections}
        keyExtractor={(e) => String(e.id)}
        stickySectionHeadersEnabled={false}
        initialNumToRender={14}
        windowSize={7}
        removeClippedSubviews
        ListHeaderComponent={
          <View style={{ gap: Space.lg }}>
            <HeroHeader title={s.navTransactions} overlap={st.expenses.length > 0} />
            {st.expenses.length > 0 && (
              // D-216: the month's spending as a trading app shows a position — the figure big, its change
              // against last month in a pill, the month's curve under it; a tap opens the full chart.
              <Pressable
                testID="expenses.total"
                accessibilityRole="button"
                accessibilityHint={s.trendOpen}
                accessibilityLabel={say(`${s.spentIn(month)}: ${money(total)}${s.listSep}${s.txCount(st.expenses.length)}`)}
                onPress={() => router.push({ pathname: '/trend', params: { kind: 'spent' } })}
                style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.985 : 1 }] })}
              >
                <Panel>
                  <Ticker
                    caption={s.spentIn(month)}
                    minor={total}
                    icon="expense"
                    tone="bad"
                    below={
                      trend.delta ? (
                        <Delta up={trend.delta.up} fraction={trend.delta.fraction} good={!trend.delta.up} note={s.richVsLastShort} testID="expenses.delta" />
                      ) : (
                        <T variant="small" muted>
                          {s.txCount(st.expenses.length)}
                        </T>
                      )
                    }
                  />
                  {trend.daily.length >= 2 && <Sparkline values={trend.daily.map((x) => x.value)} color={p.primary} height={64} testID="expenses.spark" />}
                  {/* D-217: where it went lives on Analytics; this card keeps one figure, its change and its curve. */}
                  <Row style={{ justifyContent: 'space-between' }}>
                    <T variant="small" muted>
                      {trend.delta ? s.txCount(st.expenses.length) : ''}
                    </T>
                    <T variant="label" color={p.primary}>
                      {`${s.trendPage} ←`}
                    </T>
                  </Row>
                </Panel>
              </Pressable>
            )}
            {/* D-128: this tab holds both kinds of transaction. Income is one line here (it is a few
                rows a month); its own page keeps the editor. */}
            <Pressable
              testID="expenses.income"
              accessibilityRole="button"
              accessibilityLabel={say(income > 0 ? s.txIncomeRow(money(income)) : s.txIncomeNone)}
              onPress={() => router.push('/income')}
              style={({ pressed }) => ({ minHeight: MIN_TAP + 8, justifyContent: 'center', paddingHorizontal: Space.lg, borderRadius: Fin.radius, ...pane, ...(pressed ? { backgroundColor: p.surfaceMuted } : null) })}
            >
              <Row>
                <RowBadge icon="download" tone="good" />
                <View style={{ flex: 1 }}>
                  <T>{income > 0 ? s.txIncomeRow(money(income)) : s.txIncomeNone}</T>
                </View>
                <Icon name="forward" weight="regular" size={IconSize.md} color={p.onSurfaceMuted} />
              </Row>
            </Pressable>
            {st.expenses.length > 0 && (
              <View style={{ gap: Space.sm }}>
                <Row gap={Space.xs} style={{ minHeight: MIN_TAP, borderRadius: Radii.md, backgroundColor: p.dark ? p.surface : p.surfaceMuted, paddingHorizontal: Space.md }}>
                  <Icon name="search" size={IconSize.lg} color={p.onSurfaceMuted} />
                  <TextInput
                    keyboardAppearance={p.dark ? 'dark' : 'light'}
                    selectionColor={p.primary}
                    testID="expenses.search"
                    value={query}
                    onChangeText={setQuery}
                    placeholder={s.searchPlaceholder}
                    placeholderTextColor={p.textSubtle}
                    accessibilityLabel={s.searchPlaceholder}
                    accessibilityHint={s.searchScope(month)}
                    returnKeyType="search"
                    style={{ flex: 1, minWidth: 0, minHeight: MIN_TAP, fontFamily: Fonts.regular, fontSize: 16, color: p.onSurface, textAlign: rtl ? 'right' : 'left' }}
                    maxFontSizeMultiplier={2}
                  />
                  {query !== '' && (
                    <Pressable testID="expenses.search.clear" accessibilityRole="button" accessibilityLabel={s.clearSearch} onPress={() => setQuery('')} hitSlop={14}>
                      <Icon name="clear" size={IconSize.lg} color={p.onSurfaceMuted} />
                    </Pressable>
                  )}
                  {/* D-136: category filters wait behind one key; D-218: the key sits inside the search bar. */}
                  <Pressable
                    testID="expenses.filterToggle"
                    accessibilityRole="button"
                    accessibilityLabel={s.filterByCategory}
                    accessibilityState={{ expanded: filters || categoryId != null }}
                    onPress={() => setFilters((v) => !v || categoryId != null || accountId != null)}
                    hitSlop={8}
                    style={{ width: MIN_TAP - 8, height: MIN_TAP - 8, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center', backgroundColor: filters || categoryId != null ? k.iconMint : 'transparent' }}
                  >
                    <Icon name="filter" size={IconSize.lg} weight="regular" color={filters || categoryId != null ? k.onIconMint : p.onSurfaceMuted} />
                  </Pressable>
                </Row>
                {live && (
                  <RangeTabs
                    value={period}
                    options={[
                      ['day', s.txPeriodDay],
                      ['week', s.txPeriodWeek],
                      ['month', s.txPeriodMonth],
                    ]}
                    onChange={setPeriod}
                    testID="expenses.period"
                  />
                )}
                {/* D-223: filter by account once there are two or more. */}
                {(filters || accountId != null) && st.accounts.length > 1 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={{ marginHorizontal: -Space.gutter }}
                    contentContainerStyle={{ gap: Space.xs, paddingHorizontal: Space.gutter }}
                    accessibilityRole="radiogroup"
                    accessibilityLabel={s.navAccounts}
                    testID="expenses.accounts"
                  >
                    {[null, ...st.accounts].map((a) => (
                      <Chip key={a?.id ?? 'all'} testID={`expenses.account.${a?.id ?? 'all'}`} label={a ? a.name : s.allAccounts} icon={a ? ACCOUNT_KIND_ICONS[a.kind] : undefined} selected={(a?.id ?? null) === accountId} onPress={() => setAccountId(a?.id ?? null)} />
                    ))}
                  </ScrollView>
                ) : null}
                {!filters && categoryId == null ? null : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginHorizontal: -Space.gutter }}
                  contentContainerStyle={{ gap: Space.xs, paddingHorizontal: Space.gutter }}
                  accessibilityRole="radiogroup"
                >
                  {[null, ...used].map((c) => {
                    const selected = (c?.id ?? null) === categoryId;
                    const label = c ? categoryLabel(c, s) : s.filterAll;
                    return (
                      <Chip key={c?.id ?? 'all'} testID={`expenses.filter.${c?.id ?? 'all'}`} label={label} icon={c ? categoryIcon(c) : undefined} selected={selected} onPress={() => setCategoryId(c?.id ?? null)} />
                    );
                  })}
                </ScrollView>
                )}
              </View>
            )}
            {filtering && (
              <T variant="small" muted testID="expenses.results">
                {s.resultsSummary(shown.length, st.expenses.length, money(shownTotal))}
              </T>
            )}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Row style={{ justifyContent: 'space-between', paddingTop: Space.xl, paddingBottom: Space.sm, paddingHorizontal: Space.xs }}>
            <T variant="label" style={{ fontFamily: Fonts.bold }}>
              {dayTitle(section.day)}
            </T>
            {/* A one-expense day already shows its amount on the row (D-076). */}
            {section.data.length > 1 && (
              <T variant="label" muted>
                {money(section.totalMinor)}
              </T>
            )}
          </Row>
        )}
        ListEmptyComponent={
          st.expenses.length === 0 ? (
            <EmptyState icon="expenses" title={s.noExpenses} body={s.noExpensesBody} />
          ) : (
            <View style={{ paddingTop: Space.lg }}>
              <EmptyState icon="search" title={s.noResults} body={s.noResultsBody} action={<Button kind="outlined" label={s.clearFilters} onPress={clear} testID="expenses.clearFilters" />} />
            </View>
          )
        }
        renderItem={({ item: e, index, section }) => {
          const cat = st.categoriesById.get(e.categoryId);
          const name = cat ? categoryLabel(cat, s) : '';
          const sub = [formatDate(e.date, st.locale), e.note].filter(Boolean).join(' · ');
          const first = index === 0;
          const last = index === section.data.length - 1;
          // One rounded group per day; a hairline between rows, inset past the icon.
          return (
            <Pressable
              testID={`expense.row.${e.id}`}
              accessibilityRole="button"
              accessibilityLabel={say(`${name}${s.listSep}${money(e.amountMinor)}${s.listSep}${sub}`)}
              accessibilityHint={s.edit}
              onPress={() => router.push(`/expense/${e.id}`)}
              style={({ pressed }) => ({
                minHeight: Fin.row,
                justifyContent: 'center',
                paddingHorizontal: Fin.pad,
                paddingVertical: Space.sm,
                // D-221: one frosted pane per day; rows share its edge, the first carries the bright rim.
                backgroundColor: pressed ? p.surfaceMuted : pane.backgroundColor,
                borderColor: pane.borderColor,
                borderTopColor: first ? pane.borderTopColor ?? pane.borderColor : pane.borderColor,
                borderLeftWidth: StyleSheet.hairlineWidth,
                borderRightWidth: StyleSheet.hairlineWidth,
                borderTopWidth: first ? StyleSheet.hairlineWidth : 0,
                borderBottomWidth: last ? StyleSheet.hairlineWidth : 0,
                borderTopLeftRadius: first ? Fin.radius : 0,
                borderTopRightRadius: first ? Fin.radius : 0,
                borderBottomLeftRadius: last ? Fin.radius : 0,
                borderBottomRightRadius: last ? Fin.radius : 0,
              })}
            >
              {!first && <View style={{ position: 'absolute', top: 0, height: StyleSheet.hairlineWidth, backgroundColor: p.outline, ...(rtl ? { right: Fin.pad + Fin.badge + Space.sm, left: 0 } : { left: Fin.pad + Fin.badge + Space.sm, right: 0 }) }} />}
              <Row>
                <CategoryBadge category={cat} />
                <View style={{ flex: 1 }}>
                  {/* What it was (the note) leads when there is one; the category sits under it. */}
                  <T numberOfLines={1}>{e.note || name}</T>
                  {e.note ? (
                    <T variant="small" muted numberOfLines={1}>
                      {name}
                    </T>
                  ) : null}
                  {/* D-218: the one expense far above its usual amount gets a quiet mark, as the home card says. */}
                  {odd?.expense.id === e.id ? <StatusTag text={s.unusualTag} tone="gold" icon="warning" testID="expense.unusual" /> : null}
                </View>
                {/* D-217: charcoal, not red — every row here is spending; red is kept for what needs attention. */}
                <Amount text={money(e.amountMinor)} size="row" fit={false} />
              </Row>
            </Pressable>
          );
        }}
      />
      </View>
    </KeyboardAware>
  );
}
