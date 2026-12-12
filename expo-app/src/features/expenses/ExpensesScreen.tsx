import { router } from 'expo-router';
import { useContext, useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, TextInput, View } from 'react-native';

import { addDays, compareDays, type Day, dayToDate } from '../../core/dates';
import type { Expense } from '../../domain/models';
import { filterExpenses, isFiltering } from '../../domain/search';
import { expenseTotal, incomeTotal } from '../../state/selectors';
import { useAppState, useUi } from '../../ui/AppContext';
import { Button, CategoryBadge, Chip, EmptyState, Icon, KeyboardAware, READABLE_WIDTH, Row, T } from '../../ui/components';
import { Sparkline } from '../../ui/lineChart';
import { Delta, Panel, Ticker } from '../../ui/premium';
import { trendData } from '../../ui/trendData';
import { categoryIcon, categoryLabel, formatDate, formatDayShort, formatMonth, formatPercent } from '../../ui/format';
import { Fonts, IconSize, MIN_TAP, Nav, Radii, richColors, Space } from '../../ui/theme';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { HeroHeader } from '../../ui/heroBand';

/** Categories named in the summary bar; the rest share one "other" segment. */
const BAR_TOP = 3;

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
  const trend = trendData(st, 'spent');
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [filters, setFilters] = useState(false);

  const nameOf = (id: number) => {
    const c = st.categoriesById.get(id);
    return c ? categoryLabel(c, s) : '';
  };
  const filter = { query, categoryId };
  const filtering = isFiltering(filter);
  const shown = filterExpenses(st.expenses, filter, nameOf);
  const shownTotal = shown.reduce((t, e) => t + e.amountMinor, 0);
  // Categories that have expenses this month, biggest first (chips and the summary bar).
  const byCat = [...st.expenses.reduce((m, e) => m.set(e.categoryId, (m.get(e.categoryId) ?? 0) + e.amountMinor), new Map<number, number>())].sort((a, b) => b[1] - a[1]);
  const used = byCat.map(([id]) => st.categoriesById.get(id)).filter((c): c is NonNullable<typeof c> => !!c);
  const clear = () => {
    setQuery('');
    setCategoryId(null);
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
  // D-093: colour by rank (byCat is sorted largest first), matching the analytics chart.
  const toneOf = (id: number) => p.data[Math.min(Math.max(byCat.findIndex(([k]) => k === id), 0), p.data.length - 1)];
  const top = byCat.slice(0, BAR_TOP);
  const rest = byCat.slice(BAR_TOP).reduce((a, [, v]) => a + v, 0);
  const segments = [...top.map(([id, v]) => ({ key: String(id), color: toneOf(id), amount: v, label: nameOf(id) })), ...(rest > 0 ? [{ key: 'other', color: p.dataOther, amount: rest, label: s.otherSlice }] : [])];

  /*
   * The rows are virtualised (performance review #23): a month with hundreds
   * of expenses used to mount every row at once. Everything above them is the
   * list header.
   */
  return (
    <KeyboardAware>
      <SectionList<Expense, DaySection>
        testID="expenses"
        style={{ backgroundColor: p.background }}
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
                accessibilityLabel={say(`${s.spentIn(month)}: ${money(total)}${s.listSep}${s.txCount(st.expenses.length)}${s.listSep}${segments.map((x) => `${x.label} ${formatPercent(x.amount / total)}`).join(s.listSep)}`)}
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
                  {trend.daily.length >= 2 && <Sparkline values={trend.daily.map((x) => x.value)} color={k.inkExpense} height={64} testID="expenses.spark" />}
                  {/* Where it went, in one bar: the three biggest categories and the rest. */}
                  {total > 0 && (
                    <View style={{ flexDirection: 'row', height: 8, gap: 2, borderRadius: Radii.pill, overflow: 'hidden' }}>
                      {segments.map((x) => (
                        <View key={x.key} style={{ flex: x.amount, backgroundColor: x.color }} />
                      ))}
                    </View>
                  )}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: Space.lg, rowGap: Space.xs }}>
                    {total > 0 &&
                      segments.map((x) => (
                        <Row key={x.key} gap={Space.xs}>
                          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: x.color }} />
                          <T variant="small">{`${x.label} ${formatPercent(x.amount / total)}`}</T>
                        </Row>
                      ))}
                  </View>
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
              style={({ pressed }) => ({ minHeight: MIN_TAP + 8, justifyContent: 'center', paddingHorizontal: Space.lg, borderRadius: 20, backgroundColor: pressed ? p.surfaceMuted : k.cardTop, borderWidth: 1, borderColor: k.cardBorder })}
            >
              <Row>
                <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: k.circleIncome, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="download" size={IconSize.md} color={k.inkIncome} weight="duotone" />
                </View>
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
                </Row>
                {/* D-136: category filters wait behind one button; search stays in view. */}
                {!filters && categoryId == null ? (
                  <Button size="sm" kind="text" label={s.filterByCategory} onPress={() => setFilters(true)} testID="expenses.filterToggle" style={{ alignSelf: 'flex-start' }} />
                ) : (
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
                minHeight: MIN_TAP,
                paddingHorizontal: Space.lg,
                paddingVertical: Space.md,
                // Glass rows (D-072): one frosted group per day.
                backgroundColor: pressed ? p.surfaceMuted : k.cardTop,
                borderColor: k.cardBorder,
                borderLeftWidth: StyleSheet.hairlineWidth,
                borderRightWidth: StyleSheet.hairlineWidth,
                borderTopWidth: first ? StyleSheet.hairlineWidth : 0,
                borderBottomWidth: last ? StyleSheet.hairlineWidth : 0,
                borderTopLeftRadius: first ? Radii.lg : 0,
                borderTopRightRadius: first ? Radii.lg : 0,
                borderBottomLeftRadius: last ? Radii.lg : 0,
                borderBottomRightRadius: last ? Radii.lg : 0,
              })}
            >
              {!first && <View style={{ position: 'absolute', top: 0, height: StyleSheet.hairlineWidth, backgroundColor: p.outline, ...(rtl ? { right: Space.lg + 40 + Space.sm, left: 0 } : { left: Space.lg + 40 + Space.sm, right: 0 }) }} />}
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
                </View>
                <T variant="amount" color={p.expense} style={{ fontFamily: Fonts.bold }}>
                  {money(e.amountMinor)}
                </T>
              </Row>
            </Pressable>
          );
        }}
      />
    </KeyboardAware>
  );
}
