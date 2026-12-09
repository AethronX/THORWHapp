import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAppState, useUi } from '../../ui/AppContext';
import { Button, Card, Icon, SectionHeader, T } from '../../ui/components';
import { bidiIsolate, categoryIcon, categoryLabel, formatDayShort } from '../../ui/format';
import { iconTone, IconSize, Space } from '../../ui/theme';

/** The latest records of the month, newest first: a tap opens one. */
export function RecentCard() {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  const recent = [...st.expenses].sort((a, b) => (dayKeyOf(b.date) === dayKeyOf(a.date) ? b.id - a.id : dayKeyOf(b.date) < dayKeyOf(a.date) ? -1 : 1)).slice(0, 4);
  if (recent.length === 0) return null;
  return (
    <View style={{ gap: Space.md }} testID="home.recent">
      <SectionHeader title={s.recentTitle} action={<Button size="sm" kind="text" label={s.seeAll} onPress={() => router.push('/expenses')} testID="home.recent.all" />} />
      <Card style={{ paddingVertical: Space.sm, gap: 0 }}>
        {recent.map((e, i) => {
          const cat = st.categoriesById.get(e.categoryId);
          const tone = cat ? iconTone(p) : null;
          const title = e.note.trim() || (cat ? categoryLabel(cat, s) : '');
          const when = formatDayShort(e.date, st.locale);
          return (
            <Pressable
              key={e.id}
              testID={`home.recent.${e.id}`}
              accessibilityRole="button"
              accessibilityLabel={say(`${title}${s.listSep}${money(e.amountMinor)}${s.listSep}${when}`)}
              onPress={() => router.push({ pathname: '/expense/[id]', params: { id: String(e.id) } })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: Space.md, minHeight: 60, borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth, borderTopColor: p.outline }}
            >
              <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: tone ? tone.bg : p.surfaceMuted }}>
                <Icon name={cat ? categoryIcon(cat) : 'expense'} size={IconSize.lg} color={tone ? tone.fg : p.onSurfaceMuted} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T numberOfLines={1}>{bidiIsolate(title)}</T>
                <T variant="small" muted numberOfLines={1}>
                  {/* The date first: it is short and always fits; a long category name is what gets clipped. */}
                  {cat && e.note.trim() ? `${when} · ${categoryLabel(cat, s)}` : when}
                </T>
              </View>
              <T variant="amount" color={p.expense}>
                {money(e.amountMinor)}
              </T>
            </Pressable>
          );
        })}
      </Card>
    </View>
  );
}

const dayKeyOf = (d: { year: number; month: number; day: number }) => d.year * 10000 + d.month * 100 + d.day;
