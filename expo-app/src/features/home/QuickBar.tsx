import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { dayKey } from '../../core/dates';
import { recordingStreak } from '../../domain/persona';
import { dueToRecord, recentSpending, shortcutCategories } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Icon, Row, runGuarded, SectionHeader, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { showToast } from '../../ui/toast';
import { categoryIcon, categoryLabel } from '../../ui/format';
import { PressScale } from '../../ui/motion';
import { iconTone, IconSize, MIN_TAP, Radii, Space } from '../../ui/theme';

/** One-tap logging: the most used categories as round shortcuts in a swipeable row, with today / last 7 days. */
export function QuickBar() {
  const st = useAppState();
  const c = useController();
  const { s, p, money, say } = useUi();
  const [busy, setBusy] = useState(false);
  const r = recentSpending(st);
  const due = dueToRecord(st).slice(0, 2);
  const nameOf = (x: (typeof due)[number]) => {
    const cat = st.categoriesById.get(x.categoryId);
    return x.label || (cat ? categoryLabel(cat, s) : '');
  };
  // D-103: a known monthly bill is one tap — same amount, category and note as last time, dated today, with undo.
  const record = async (x: (typeof due)[number]) => {
    if (busy) return;
    setBusy(true);
    let id: number | null = null;
    const ok = await runGuarded(async () => {
      id = await c.addExpense({ amountMinor: x.amountMinor, categoryId: x.categoryId, date: st.today, note: x.label });
    }, s.errGeneric);
    setBusy(false);
    if (!ok) return;
    haptic.success();
    const newId = id;
    const cat = st.categoriesById.get(x.categoryId);
    showToast({
      message: s.toastExpenseAdded(money(x.amountMinor), cat ? categoryLabel(cat, s) : ''),
      actionLabel: s.undo,
      onAction: newId == null ? undefined : () => runGuarded(() => c.deleteExpense(newId), s.errGeneric),
    });
  };
  const streak = recordingStreak(st.history, st.today, st.restDays);
  const restToday = st.restDays.includes(dayKey(st.today));
  // D-118: an honest day without spending is a recorded day; one tap says so.
  const noSpend = () => {
    haptic.tick();
    void runGuarded(() => c.markNoSpendToday(), s.errGeneric);
  };
  const cats = shortcutCategories(st);
  return (
    <View testID="quickBar" style={{ gap: Space.md }}>
      <SectionHeader
        title={s.quickBarTitle}
        sub={
          /*
           * A running streak reads as something worth keeping; two zeros read
           * as failure. So while a streak is running it leads, and an empty
           * day says so in words instead of showing 0.000 (D-051).
           */
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Space.md, rowGap: Space.xxs }}>
            {streak >= 2 ? (
              <Row gap={Space.xs}>
                <Icon name="sparkle" size={IconSize.xs} color={p.primary} />
                <T variant="small" color={p.primary} testID="quickBar.streak">
                  {s.streakDays(streak)}
                </T>
              </Row>
            ) : null}
            {r.todayMinor > 0 ? (
              <T variant="small" muted testID="quickBar.today">{`${s.todayLabel} ${money(r.todayMinor)}`}</T>
            ) : restToday ? (
              <Row gap={Space.xs} testID="quickBar.restDay">
                <Icon name="check" size={IconSize.xs} color={p.positive} />
                <T variant="small" color={p.positive}>
                  {s.restDayDone}
                </T>
              </Row>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={noSpend}
                hitSlop={Space.sm}
                testID="quickBar.noSpend"
                style={{ flexDirection: 'row', alignItems: 'center', gap: Space.xs, borderRadius: Radii.pill, borderWidth: 1, borderColor: p.outline, paddingHorizontal: Space.sm, paddingVertical: Space.xxs }}
              >
                <Icon name="check" size={IconSize.xs} color={p.textSubtle} />
                <T variant="small" muted>
                  {s.noSpendToday}
                </T>
              </Pressable>
            )}
          </View>
        }
      />
      {due.map((x, i) => {
        const cat = st.categoriesById.get(x.categoryId);
        const name = nameOf(x);
        return (
          <PressScale
            key={`${x.categoryId}:${x.label}`}
            testID={`quickBar.due.${i}`}
            accessibilityRole="button"
            accessibilityLabel={say(s.recordDue(name, money(x.amountMinor)))}
            accessibilityHint={s.recordDueHint}
            accessibilityState={{ disabled: busy }}
            onPress={() => record(x)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: Space.md, minHeight: MIN_TAP, paddingVertical: Space.sm, paddingHorizontal: Space.md, borderRadius: Radii.lg, backgroundColor: p.primaryContainer }}
          >
            <Icon name={cat ? categoryIcon(cat) : 'calendar'} size={IconSize.lg} color={p.primary} />
            <View style={{ flex: 1 }}>
              <T variant="label" color={p.onPrimaryContainer} numberOfLines={1}>
                {s.recordDue(name, money(x.amountMinor))}
              </T>
              <T variant="small" muted numberOfLines={1}>
                {s.recordDueWhy}
              </T>
            </View>
            <Icon name="add" size={IconSize.lg} color={p.primary} />
          </PressScale>
        );
      })}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -Space.gutter }} contentContainerStyle={{ paddingHorizontal: Space.gutter, gap: Space.md }}>
        {[...cats, null].map((c) => {
          const tone = c ? iconTone(p, false) : null;
          return (
            <PressScale
              key={c?.id ?? 'more'}
              testID={`quickBar.${c?.id ?? 'more'}`}
              accessibilityRole="button"
              accessibilityLabel={c ? `${s.addExpense}: ${categoryLabel(c, s)}` : s.addExpense}
              onPress={() => router.push(c ? { pathname: '/quick-add', params: { cat: String(c.id) } } : '/quick-add')}
              style={{ width: 86, alignItems: 'center', gap: Space.xs }}
            >
              {/* A plain white disc with an ink icon (D-086), as wallet apps draw them. */}
              <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: tone ? tone.bg : p.surface, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={c ? categoryIcon(c) : 'add'} size={IconSize.xl} color={tone ? tone.fg : p.primary} />
              </View>
              <T variant="small" center numberOfLines={2}>
                {c ? categoryLabel(c, s) : s.moreCategories}
              </T>
            </PressScale>
          );
        })}
      </ScrollView>
    </View>
  );
}

// -- for you ------------------------------------------------------------------
