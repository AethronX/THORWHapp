import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { categoryBreakdown } from '../../domain/analytics';
import { spends } from '../../state/selectors';
import { useAppState, useUi } from '../../ui/AppContext';
import { Donut } from '../../ui/charts';
import { T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { categoryLabel, formatPercent } from '../../ui/format';
import { Radii, Space } from '../../ui/theme';
import { Section } from './Section';

/**
 * Home's one chart (D-150): where this month's money went, as a donut.
 * A donut answers "what share?" — it is the wrong tool for time, so the 7-day bars
 * live elsewhere. Tap a legend row (or the ring's centre) to read one category.
 */
export function SpendDonut() {
  const st = useAppState();
  const { s, p, money } = useUi();
  const slices = categoryBreakdown(spends(st));
  const [sel, setSel] = useState<number | null>(null);
  if (slices.length === 0) return null;
  const total = slices.reduce((a, x) => a + x.amountMinor, 0);
  const color = (i: number) => (slices[i].categoryId == null ? p.dataOther : p.data[Math.min(i, p.data.length - 1)]);
  const name = (i: number) => {
    const id = slices[i].categoryId;
    const c = id == null ? undefined : st.categoriesById.get(id);
    return c ? categoryLabel(c, s) : s.otherSlice;
  };
  const on = sel != null && sel < slices.length ? sel : null;
  return (
    <Section title={s.byCategory} testID="home.spend">
      <View style={{ alignItems: 'center' }}>
        <Donut
          testID="spend.donut"
          slices={slices.map((x, i) => ({ value: x.amountMinor, color: color(i) }))}
          centerTop={on == null ? s.expenses : `${name(on)} · ${formatPercent(slices[on].share)}`}
          centerBottom={money(on == null ? total : slices[on].amountMinor)}
          label={slices.map((x, i) => `${name(i)} ${formatPercent(x.share)}`).join(s.listSep)}
        />
      </View>
      <View style={{ gap: Space.xs }}>
        {slices.map((x, i) => (
          <Pressable
            key={i}
            testID={`spend.row.${i}`}
            accessibilityRole="button"
            accessibilityState={{ selected: on === i }}
            accessibilityLabel={`${name(i)} ${formatPercent(x.share)} ${money(x.amountMinor)}`}
            onPress={() => {
              haptic.tick();
              setSel(on === i ? null : i);
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: Space.sm,
              minHeight: 44,
              paddingHorizontal: Space.sm,
              borderRadius: Radii.md,
              backgroundColor: on === i ? p.surfaceMuted : 'transparent',
            }}
          >
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color(i) }} />
            <View style={{ flex: 1 }}>
              <T>{`${name(i)} · ${formatPercent(x.share)}`}</T>
            </View>
            <T variant="amount">{money(x.amountMinor)}</T>
          </Pressable>
        ))}
      </View>
    </Section>
  );
}
