import { router } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { dayKey } from '../../core/dates';
import { dueToRecord, recentSpending, shortcutCategories } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { ActionChip, Icon, Row, runGuarded, SectionHeader, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { useTourTarget } from '../../ui/tour';
import { showToast } from '../../ui/toast';
import { categoryIcon, categoryLabel } from '../../ui/format';
import { PressScale } from '../../ui/motion';
import { useGlassLook } from '../../ui/glass';
import { iconTone, IconSize, MIN_TAP, Radii, Space } from '../../ui/theme';

/** One-tap logging: the four most used categories in a fixed grid (D-205), every other category behind «المزيد». */
const DISC = 40;
/** Two lines of small text, so every tile in the grid is the same height. */
const LABEL_2_LINES = 40;

export function QuickBar() {
  const st = useAppState();
  const c = useController();
  const { s, p, money, say, textScale } = useUi();
  const tile = useGlassLook('button');
  // D-187/D-205: with large system text the four shortcuts become a 2 × 2 grid, so a label wraps between words, never inside one.
  const scale = useWindowDimensions().fontScale * (textScale ?? 1);
  const cols = scale > 1.3 ? 2 : 4;
  const [busy, setBusy] = useState(false);
  const quickRef = useTourTarget('quick');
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
  const restToday = st.restDays.includes(dayKey(st.today));
  // D-118: an honest day without spending is a recorded day; one tap says so.
  const noSpend = () => {
    void runGuarded(() => c.markNoSpendToday(), s.errGeneric);
  };
  const cats = shortcutCategories(st);
  return (
    <View ref={quickRef} collapsable={false} testID="quickBar" style={{ gap: Space.md }}>
      <SectionHeader
        title={s.quickBarTitle}
        action={
          <PressScale testID="quickBar.more" accessibilityRole="button" accessibilityLabel={s.addExpense} onPress={() => router.push('/quick-add')} hitSlop={Space.sm} style={{ flexDirection: 'row', alignItems: 'center', gap: Space.xxs, minHeight: MIN_TAP, justifyContent: 'center' }}>
            <T variant="label" color={p.primary}>
              {s.quickBarAll}
            </T>
            <Icon name="forward" weight="regular" size={IconSize.xs} color={p.primary} />
          </PressScale>
        }
        sub={
          /*
           * A running streak reads as something worth keeping; two zeros read
           * as failure. So while a streak is running it leads, and an empty
           * day says so in words instead of showing 0.000 (D-051).
           */
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Space.md, rowGap: Space.xxs }}>
            {/* D-204: the streak lives on the stamps card only; saying it twice made the home feel busy. */}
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
              <ActionChip testID="quickBar.noSpend" icon="check" label={s.noSpendToday} onPress={noSpend} />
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
      {/* D-205: a calm 4-up grid instead of a swiping row of big discs; every category stays one tap away behind «المزيد». */}
      <View testID="quickBar.grid" style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: Space.sm, justifyContent: 'space-between' }}>
        {cats.map((c) => {
          const tone = iconTone(p, false);
          return (
            <PressScale
              key={c.id}
              testID={`quickBar.${c.id}`}
              accessibilityRole="button"
              accessibilityLabel={`${s.addExpense}: ${categoryLabel(c, s)}`}
              onPress={() => router.push({ pathname: '/quick-add', params: { cat: String(c.id) } })}
              outerStyle={{ width: cols === 4 ? '23.5%' : '48.5%' }}
              style={{ flex: 1, alignItems: 'center', gap: Space.xs, minHeight: MIN_TAP, paddingVertical: Space.sm, borderRadius: Radii.md, backgroundColor: tile.backgroundColor, borderWidth: 1, borderColor: tile.borderColor, borderTopColor: tile.borderTopColor }}
            >
              <View style={{ width: DISC, height: DISC, borderRadius: DISC / 2, backgroundColor: tone.bg === p.surface ? p.surfaceMuted : tone.bg, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={categoryIcon(c)} size={IconSize.lg} color={tone.fg} />
              </View>
              <T variant="small" center numberOfLines={2} style={{ paddingHorizontal: Space.sm, minHeight: LABEL_2_LINES }}>
                {categoryLabel(c, s)}
              </T>
            </PressScale>
          );
        })}
      </View>
    </View>
  );
}

// -- for you ------------------------------------------------------------------
