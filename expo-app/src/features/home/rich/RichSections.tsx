import { router } from 'expo-router';
import { useId } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { cycleLength, paceDay } from '../../../core/cycle';
import { expenseTotal, incomeTotal, isViewingCurrentMonth, netCashFlow, previousMonthTotals, spends } from '../../../state/selectors';
import { useAppState, useUi } from '../../../ui/AppContext';
import { Donut } from '../../../ui/charts';
import { Icon, Row, T } from '../../../ui/components';
import type { IconName } from '../../../ui/icons';
import { bidiIsolate, categoryIcon, categoryLabel, formatDayShort } from '../../../ui/format';
import { Fixed, Fonts, IconSize, richColors, Space, withAlpha } from '../../../ui/theme';
import { pct1 } from './RichHero';

/** A white card with a soft shadow and a title row (icon + words, optional link). */
function RichCard({ title, icon, link, onLink, linkID, testID, children }: { title: string; icon: IconName; link?: string; onLink?: () => void; linkID?: string; testID: string; children: React.ReactNode }) {
  const { p } = useUi();
  const k = richColors(p.dark);
  return (
    <View testID={testID} style={{ backgroundColor: k.cardTop, borderRadius: 24, borderWidth: 1, borderColor: k.cardBorder, padding: Space.lg, gap: Space.md, shadowColor: Fixed.black, shadowOpacity: p.dark ? 0 : 0.06, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 2 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View accessible accessibilityRole="header" accessibilityLabel={title} style={{ flexDirection: 'row', alignItems: 'center', gap: Space.sm }}>
          <Icon name={icon} size={IconSize.md} color={p.primary} weight="duotone" />
          <T variant="subtitle" style={{ fontFamily: Fonts.bold }}>
            {title}
          </T>
        </View>
        {link && onLink ? (
          <Pressable accessibilityRole="link" onPress={onLink} hitSlop={8} testID={linkID}>
            <T variant="label" color={p.primary}>
              {link} ←
            </T>
          </Pressable>
        ) : null}
      </Row>
      {children}
    </View>
  );
}

/**
 * D-213: «ملخص الشهر» as in the owner's mock-up — three tinted tiles (what was
 * kept, income, spending), each with its icon circle, the figure, a coloured
 * change line and a soft wave along the bottom.
 */
export function RichSummary() {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  const k = richColors(p.dark);
  const income = incomeTotal(st);
  const spent = expenseTotal(st);
  const net = netCashFlow(st);
  const prev = previousMonthTotals(st);
  if (income === 0 && spent === 0) return null;
  // A month still running is compared with the same share of last month, not all of it.
  const share = isViewingCurrentMonth(st) ? Math.min(1, paceDay(st.today, st.cycleStart).day / cycleLength(st.month, st.cycleStart)) : 1;
  const change = (now: number, before: number | undefined) => {
    if (!before || before <= 0 || now <= 0) return undefined;
    const d = (now - before) / before;
    return { up: d >= 0, text: pct1(Math.abs(d)) };
  };
  const tiles = [
    { key: 'saved', icon: 'ciPiggyBank' as IconName, bg: k.tileSaved, ink: k.inkSaved, circle: k.circleSaved, label: s.richSaved, value: Math.max(0, net), delta: income > 0 && net > 0 ? { up: true, text: pct1(net / income) } : undefined, sub: s.richOfMonthlyIncome },
    { key: 'income', icon: 'download' as IconName, bg: k.tileIncome, ink: k.inkIncome, circle: k.circleIncome, label: s.richIncome, value: income, delta: change(income, prev?.incomeMinor), sub: s.richVsLastShort },
    { key: 'spent', icon: 'expense' as IconName, bg: k.tileExpense, ink: k.inkExpense, circle: k.circleExpense, label: s.richSpent, value: spent, delta: change(spent, prev ? Math.round(prev.expensesMinor * share) : undefined), sub: s.richVsLastShort },
  ];
  return (
    <RichCard title={s.richSummary} icon="bars" testID="rich.summary" link={s.richDetails} onLink={() => router.push('/summary')} linkID="rich.summary.more">
      <Row gap={Space.sm} style={{ alignItems: 'stretch' }}>
        {tiles.map(({ key, value, ...t }) => (
          <Tile key={key} testID={`rich.${key}`} {...t} a11y={say(`${t.label}: ${money(value)}${t.delta ? `. ${t.delta.up ? '↑' : '↓'} ${t.delta.text} ${t.sub}` : ''}`)} amount={money(value)} />
        ))}
      </Row>
    </RichCard>
  );
}

function Tile({ icon, bg, ink, circle, label, amount, delta, sub, testID, a11y }: { icon: IconName; bg: string; ink: string; circle: string; label: string; amount: string; delta?: { up: boolean; text: string }; sub: string; testID: string; a11y: string }) {
  const { p } = useUi();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View accessible accessibilityLabel={a11y} testID={testID} style={{ flex: 1, minWidth: 0, borderRadius: 18, overflow: 'hidden', backgroundColor: bg, paddingHorizontal: Space.xs, paddingTop: Space.md, paddingBottom: Space.xl, alignItems: 'center', gap: 4 }}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 100 160" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`t${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={p.dark ? bg : Fixed.white} stopOpacity={p.dark ? 1 : 0.55} />
            <Stop offset="1" stopColor={bg} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={100} height={160} fill={`url(#t${id})`} />
        <Path d="M0 138 C 22 124, 40 150, 62 138 S 90 126, 100 134 L 100 160 L 0 160 Z" fill={circle} opacity={0.55} />
        <Path d="M0 148 C 25 138, 45 158, 70 148 S 92 140, 100 146 L 100 160 L 0 160 Z" fill={circle} opacity={0.8} />
      </Svg>
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: circle, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={IconSize.md} color={ink} weight="duotone" />
      </View>
      <T variant="small" center numberOfLines={1} color={p.onSurface} style={{ fontFamily: Fonts.bold }}>
        {label}
      </T>
      <T variant="subtitle" center numberOfLines={1} fit style={{ fontFamily: Fonts.bold, fontVariant: ['tabular-nums'] }}>
        {amount}
      </T>
      {delta ? (
        <>
          <Row gap={2}>
            <Icon name={delta.up ? 'arrowUp' : 'arrowDown'} size={12} color={ink} weight="regular" />
            <T variant="small" color={ink} style={{ fontSize: 12, lineHeight: 16, fontFamily: Fonts.bold }}>
              {delta.text}
            </T>
          </Row>
          <T variant="small" center color={p.onSurfaceMuted} style={{ fontSize: 11, lineHeight: 15 }}>
            {sub}
          </T>
        </>
      ) : null}
    </View>
  );
}

/** «فئات الإنفاق»: the donut with the total in its middle, and the top three plus «أخرى» in soft pills beside it. */
export function RichCategories() {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  const k = richColors(p.dark);
  const list = spends(st).filter((x) => x.spentMinor > 0);
  const total = list.reduce((a, x) => a + x.spentMinor, 0);
  if (total === 0) return null;
  const top = list.slice(0, 3);
  const rest = total - top.reduce((a, x) => a + x.spentMinor, 0);
  const rows = [
    ...top.map((x, i) => ({ key: String(x.category.id), color: k.donut[i], icon: categoryIcon(x.category), label: categoryLabel(x.category, s), value: x.spentMinor })),
    ...(rest > 0 ? [{ key: 'other', color: k.donut[4], icon: 'dots' as IconName, label: s.richOther, value: rest }] : []),
  ];
  return (
    <RichCard title={s.richCategories} icon="pie" testID="rich.categories" link={s.richDetails} onLink={() => router.push('/analytics')} linkID="rich.categories.more">
      <Row gap={Space.md} style={{ alignItems: 'center' }}>
        <Donut
          size={140}
          thickness={16}
          slices={rows.map((r) => ({ value: r.value, color: r.color }))}
          centerTop={money(total)}
          centerBottom={s.richTotal}
          label={say(`${s.richCategories}: ${rows.map((r) => `${r.label} ${pct1(r.value / total)}`).join(s.listSep)}`)}
          testID="rich.donut"
        />
        <View style={{ flex: 1, minWidth: 0, gap: Space.sm }}>
          {rows.map((r) => (
            <Row key={r.key} gap={Space.sm} testID={`rich.cat.${r.key}`} style={{ backgroundColor: k.rowPill, borderRadius: 14, paddingHorizontal: Space.sm, minHeight: 38 }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: withAlpha(r.color, 0.18), alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={r.icon} size={15} color={r.color} weight="duotone" />
              </View>
              <T variant="small" numberOfLines={1} style={{ flex: 1 }}>
                {r.label}
              </T>
              <T variant="label" style={{ fontFamily: Fonts.bold }}>
                {pct1(r.value / total)}
              </T>
            </Row>
          ))}
        </View>
      </Row>
    </RichCard>
  );
}

/** «آخر العمليات»: the latest three records, a mint icon circle, title and date, the amount on the far side. */
export function RichRecent() {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  const k = richColors(p.dark);
  const key = (d: { year: number; month: number; day: number }) => d.year * 10000 + d.month * 100 + d.day;
  const recent = [...st.expenses].sort((a, b) => (key(b.date) === key(a.date) ? b.id - a.id : key(b.date) - key(a.date))).slice(0, 3);
  if (recent.length === 0) return null;
  return (
    <RichCard title={s.recentTitle} icon="history" testID="home.recent" link={s.richSeeAll} onLink={() => router.push('/expenses')} linkID="home.recent.all">
      <View>
        {recent.map((e, i) => {
          const cat = st.categoriesById.get(e.categoryId);
          const title = e.note.trim() || (cat ? categoryLabel(cat, s) : '');
          const when = formatDayShort(e.date, st.locale);
          return (
            <Pressable
              key={e.id}
              testID={`home.recent.${e.id}`}
              accessibilityRole="button"
              accessibilityLabel={say(`${title}${s.listSep}${money(e.amountMinor)}${s.listSep}${when}`)}
              onPress={() => router.push({ pathname: '/expense/[id]', params: { id: String(e.id) } })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: Space.md, minHeight: 62, borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth, borderTopColor: k.cardBorder }}
            >
              <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: k.iconMint }}>
                <Icon name={cat ? categoryIcon(cat) : 'expense'} size={IconSize.md} color={k.onIconMint} weight="duotone" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T numberOfLines={1} style={{ fontFamily: Fonts.bold }}>
                  {bidiIsolate(title)}
                </T>
                <T variant="small" muted numberOfLines={1}>
                  {when}
                </T>
              </View>
              <T variant="amount" style={{ fontFamily: Fonts.bold }}>
                {money(e.amountMinor)}
              </T>
            </Pressable>
          );
        })}
      </View>
    </RichCard>
  );
}
