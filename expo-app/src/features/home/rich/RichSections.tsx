import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { TrendKind } from '../../../domain/series';
import { expenseTotal, incomeTotal, spends } from '../../../state/selectors';
import { useAppState, useUi } from '../../../ui/AppContext';
import { Donut } from '../../../ui/charts';
import { Icon, Row, T } from '../../../ui/components';
import type { IconName } from '../../../ui/icons';
import { bidiIsolate, categoryIcon, categoryLabel, formatDayShort } from '../../../ui/format';
import { Fin, Fonts, IconSize, richColors, Space } from '../../../ui/theme';
import { useGlassCard } from '../../../ui/glass';
import { ACCOUNT_KIND_ICONS } from '../../../ui/accountKinds';
import { pct1 } from './RichHero';
import { sharesTenths } from '../../../domain/monthReport';
import { kindColors, trendData, valuesFor } from '../../../ui/trendData';

/** A white card with a soft shadow and a title row (icon + words, optional link). */
export function RichCard({ title, icon, link, onLink, linkID, testID, children }: { title: string; icon: IconName; link?: string; onLink?: () => void; linkID?: string; testID: string; children: React.ReactNode }) {
  const { p } = useUi();
  // D-222: the same glass pane as every other screen's cards.
  const pane = useGlassCard();
  return (
    <View testID={testID} style={{ ...pane, borderRadius: Fin.radius, padding: Space.lg, gap: Space.md }}>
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
 * D-213/D-214: «ملخص الشهر» as in the owner's mock-up — three tinted tiles (what was
 * kept, income, spending), each with its icon circle, the figure, a coloured change
 * line and, along the bottom, a small curve of how it moved. A tap opens its trend page.
 */
export function RichSummary() {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  if (incomeTotal(st) === 0 && expenseTotal(st) === 0) return null;
  const tiles: { kind: TrendKind; icon: IconName; label: string }[] = [
    // D-224: in the order the sum reads — what came in, what went out, what stayed.
    { kind: 'income', icon: 'download', label: s.richIncome },
    { kind: 'spent', icon: 'expense', label: s.richSpent },
    { kind: 'saved', icon: 'handCoins', label: s.richSaved },
  ];
  return (
    <RichCard title={s.richSummary} icon="bars" testID="rich.summary" link={s.richDetails} onLink={() => router.push('/summary')} linkID="rich.summary.more">
      <Row gap={Space.sm} style={{ alignItems: 'stretch' }}>
        {tiles.map((t) => {
          const d = trendData(st, t.kind);
          const c = kindColors(p.dark, t.kind);
          // D-228: net saved is income − expenses as it is — a month in deficit shows its minus, not a zero.
          const value = d.value;
          // A share of income is a ratio, not a change: no arrow, and the calm brand ink rather than a warning colour.
          const delta = d.delta ? { up: d.delta.up, text: pct1(d.delta.fraction), ratio: d.delta.ofIncome } : undefined;
          // D-228: the change is coloured by what it means — spending down and income up are good news.
          const good = delta && !delta.ratio ? (t.kind === 'spent' ? !delta.up : delta.up) : true;
          const tone = good ? p.positive : p.negative;
          const sub = t.kind === 'saved' && value < 0 ? s.richDeficit : !delta ? s.richNoCompare : d.delta?.ofIncome ? s.richOfMonthlyIncome : s.richVsLastShort;
          return (
            <Tile
              key={t.kind}
              compact={st.homeLayout.compact}
              testID={`rich.${t.kind}`}
              icon={t.icon}
              label={t.label}
              {...c}
              ink={tone}
              amount={money(value)}
              amountColor={value < 0 ? p.negative : undefined}
              delta={delta}
              sub={sub}
              spark={valuesFor(d, d.preferred)}
              onPress={() => router.push({ pathname: '/trend', params: { kind: t.kind } })}
              a11y={say(`${t.label}: ${money(value)}${delta ? `. ${delta.ratio ? '' : delta.up ? s.a11yUp : s.a11yDown}${delta.text} ${sub}` : ''}`)}
            />
          );
        })}
      </Row>
    </RichCard>
  );
}

function Tile({ compact = false, icon, ink, label, amount, amountColor, delta, sub, onPress, testID, a11y }: { compact?: boolean; icon: IconName; tile: string; ink: string; circle: string; label: string; amount: string; amountColor?: string; delta?: { up: boolean; text: string; ratio: boolean }; sub: string; spark: readonly number[]; onPress: () => void; testID: string; a11y: string }) {
  const { p, s } = useUi();
  const k = richColors(p.dark);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} accessibilityHint={s.trendOpen} testID={testID} onPress={onPress} style={({ pressed }) => ({ flex: 1, minWidth: 44, borderRadius: 18, backgroundColor: k.rowPill, paddingVertical: Space.md, alignItems: 'center', gap: 4, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      {/* D-222: neutral tiles, one green icon — colour is kept for the change line only. */}
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: k.iconMint, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={IconSize.md} color={k.onIconMint} weight="duotone" />
      </View>
      <T variant="small" center numberOfLines={1} color={p.onSurface} style={{ fontFamily: Fonts.bold, paddingHorizontal: Space.xs }}>
        {label}
      </T>
      <T variant="subtitle" center numberOfLines={1} fit color={amountColor} style={{ fontFamily: Fonts.bold, fontVariant: ['tabular-nums'], paddingHorizontal: Space.xs }}>
        {amount}
      </T>
      {/* D-228: every tile keeps the same two lines, so the three figures sit on one baseline. */}
      {!compact && (
      <>
      <Row gap={2} testID={`${testID}.delta`}>
        {delta && !delta.ratio ? <Icon name={delta.up ? 'arrowUp' : 'arrowDown'} size={12} color={ink} weight="regular" /> : null}
        <T variant="small" color={!delta ? p.onSurfaceMuted : delta.ratio ? p.primary : ink} style={{ fontSize: 12, lineHeight: 16, fontFamily: Fonts.bold }}>
          {delta ? delta.text : '—'}
        </T>
      </Row>
      <T variant="small" center color={p.onSurfaceMuted} style={{ fontSize: 11, lineHeight: 15, paddingHorizontal: Space.xs }}>
        {sub}
      </T>
      </>
      )}
    </Pressable>
  );
}

/** «فئات الإنفاق»: the donut with the total in its middle, and the top three plus «أخرى» in soft pills beside it. */
export function RichCategories() {
  const st = useAppState();
  const { s, p, money, say, rtl } = useUi();
  const k = richColors(p.dark);
  const list = spends(st).filter((x) => x.spentMinor > 0);
  const total = list.reduce((a, x) => a + x.spentMinor, 0);
  if (total === 0) return null;
  const top = list.slice(0, 3);
  const rest = total - top.reduce((a, x) => a + x.spentMinor, 0);
  const base = [
    ...top.map((x, i) => ({ key: String(x.category.id), color: k.donut[i], icon: categoryIcon(x.category), label: categoryLabel(x.category, s), value: x.spentMinor })),
    ...(rest > 0 ? [{ key: 'other', color: k.donut[4], icon: 'dots' as IconName, label: s.richOther, value: rest }] : []),
  ];
  // D-228: one list feeds the ring, the rows and the spoken label; shares add up to exactly 100.0%.
  const tenths = sharesTenths(base.map((r) => r.value));
  const rows = base.map((r, i) => ({ ...r, share: `‎${(tenths[i] / 10).toFixed(1)}%‎` }));
  return (
    <RichCard title={s.richCategories} icon="pie" testID="rich.categories" link={s.richDetails} onLink={() => router.push('/analytics')} linkID="rich.categories.more">
      {/* D-224: the ring above, the rows full width under it — names never cut, and each row shows its amount as well as its share. */}
      <View style={{ alignItems: 'center' }}>
        <Donut
          size={156}
          thickness={18}
          flat
          slices={rows.map((r) => ({ value: r.value, color: r.color }))}
          caption={s.richTotalShort}
          amount={money(total)}
          label={say(`${s.richCategories}, ${s.richTotalShort} ${money(total)}: ${rows.map((r) => `${r.label} ${money(r.value)} ${r.share}`).join(s.listSep)}`)}
          testID="rich.donut"
        />
      </View>
      <View style={{ gap: Space.xs }}>
        {rows.map((r) => (
          <Row key={r.key} gap={Space.sm} testID={`rich.cat.${r.key}`} style={{ backgroundColor: k.rowPill, borderRadius: 14, paddingHorizontal: Space.sm, minHeight: 44, paddingVertical: Space.xs }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: r.color }} />
            <Icon name={r.icon} size={16} color={p.onSurfaceMuted} weight="duotone" />
            <T variant="small" numberOfLines={2} style={{ flex: 1, minWidth: 0 }}>
              {r.label}
            </T>
            <T variant="small" numberOfLines={1} style={{ minWidth: 84, textAlign: rtl ? 'left' : 'right', fontFamily: Fonts.bold, fontVariant: ['tabular-nums'] }}>
              {money(r.value)}
            </T>
            <T variant="small" muted testID={`rich.cat.${r.key}.share`} style={{ minWidth: 52, textAlign: rtl ? 'left' : 'right', fontVariant: ['tabular-nums'] }}>
              {r.share}
            </T>
          </Row>
        ))}
      </View>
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

/**
 * D-223 «حساباتك» on the dashboard: up to four accounts with their balances, owed balances in the
 * liability colour, and a link to all of them. Nothing at all until an account exists.
 */
export function RichAccounts() {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  const k = richColors(p.dark);
  if (st.accounts.length === 0) return null;
  const shown = [...st.accounts].sort((a, b) => Math.abs(b.balanceMinor) - Math.abs(a.balanceMinor)).slice(0, 4);
  const kindName = (kind: string) => (s as unknown as Record<string, string>)[`accKind_${kind}`] ?? '';
  return (
    <RichCard title={s.navAccounts} icon="wallet" testID="home.accounts" link={s.richSeeAll} onLink={() => router.push('/accounts')} linkID="home.accounts.all">
      <View>
        {shown.map((a, i) => {
          // D-228: an owed balance (a card) reads as a debt at a glance — red figure, «عليك» under it, a rose icon circle.
          const owed = a.balanceMinor < 0;
          return (
            <Pressable
              key={a.id}
              testID={`home.account.${a.id}`}
              accessibilityRole="button"
              accessibilityLabel={say(`${a.name}${s.listSep}${kindName(a.kind)}${s.listSep}${owed ? `${s.accOwed} ` : ''}${money(a.balanceMinor)}`)}
              onPress={() => router.push('/accounts')}
              style={{ flexDirection: 'row', alignItems: 'center', gap: Space.md, minHeight: 62, borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth, borderTopColor: k.cardBorder }}
            >
              <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: owed ? k.circleExpense : k.iconMint }}>
                <Icon name={ACCOUNT_KIND_ICONS[a.kind]} size={IconSize.md} color={owed ? k.inkExpense : k.onIconMint} weight="duotone" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T numberOfLines={1} style={{ fontFamily: Fonts.bold }}>
                  {bidiIsolate(a.name)}
                </T>
                <T variant="small" muted numberOfLines={1}>
                  {kindName(a.kind)}
                </T>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <T variant="amount" color={owed ? p.negative : undefined} testID={`home.account.${a.id}.balance`} style={{ fontFamily: Fonts.bold, fontVariant: ['tabular-nums'] }}>
                  {money(a.balanceMinor)}
                </T>
                {owed ? (
                  <T variant="small" color={p.negative} testID={`home.account.${a.id}.owed`}>
                    {s.accOwed}
                  </T>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </RichCard>
  );
}
