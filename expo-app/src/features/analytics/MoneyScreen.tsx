import { router } from 'expo-router';
import { View } from 'react-native';

import { minorToEditable } from '../../core/amountParser';
import type { Leak } from '../../domain/moneyMachine';
import { FREE_LIMITS, hasPlus } from '../../domain/plus';
import { moneyMachine } from '../../state/selectors';
import { useAppState, useUi } from '../../ui/AppContext';
import { Button, Card, CategoryBadge, CurrentMonthOnly, EmptyState, HeroPanel, Row, Screen, T } from '../../ui/components';
import { categoryLabel } from '../../ui/format';
import { Radii, Space } from '../../ui/theme';

/**
 * Money leaks (تسريبات المال). Small repeats — subscriptions and habits — priced
 * over a year at the user's own rate, each with its multiplication shown and
 * two ways to act: turn half of it into a goal, or put a limit on its category.
 * Figures come from `domain/moneyMachine.ts`; nothing here is a promise.
 */
export default function Money() {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  const m = moneyMachine(st);
  if (!m) return <Screen testID="money">{<CurrentMonthOnly />}</Screen>;
  if (m.leaks.length === 0)
    return (
      <Screen testID="money">
        <EmptyState icon="repeat" title={s.moneyEmptyTitle} body={s.moneyEmptyBody} testID="money.empty" />
      </Screen>
    );

  // Free keeps the total (the proof of value) and the first line; Tharwati+ itemises the rest (domain/plus.ts).
  const plus = hasPlus(st.plus);
  const shown = plus ? m.leaks : m.leaks.slice(0, FREE_LIMITS.moneyLeaks);
  const locked = plus ? [] : m.leaks.slice(FREE_LIMITS.moneyLeaks);

  return (
    <Screen testID="money">
      <HeroPanel testID="money.hero">
        <T variant="label" color={p.heroAccent}>
          {s.moneyTitle}
        </T>
        <T variant="display" color={p.onHero} testID="money.total">
          {money(m.annualMinor)}
        </T>
        <T color={p.onHero}>{s.moneyHeadline}</T>
        <T variant="small" color={p.onHeroMuted}>
          {s.moneyIntro}
        </T>
        <T variant="small" color={p.onHeroMuted} testID="money.data">
          {s.moneyData(m.basedOn)}
        </T>
      </HeroPanel>
      {shown.map((l, i) => (
        <LeakCard key={`${l.kind}.${l.categoryId}.${l.label}`} leak={l} index={i} />
      ))}
      {locked.length > 0 && (
        <Card testID="money.locked">
          <T variant="subtitle">{s.plusMoreLeaks(locked.length, money(locked.reduce((t, l) => t + l.annualMinor, 0)))}</T>
          <Button kind="tonal" icon="sparkle" label={s.plusUnlock} onPress={() => router.push('/plus')} testID="money.unlock" />
        </Card>
      )}
      <T variant="small" muted testID="money.note">
        {s.moneyNote}
      </T>
    </Screen>
  );

  function LeakCard({ leak, index }: { leak: Leak; index: number }) {
    const cat = st.categoriesById.get(leak.categoryId);
    const half = Math.floor(leak.annualMinor / 2);
    const tag = leak.kind === 'subscription' ? `${s.moneySub} · ${s.moneySubSeen(leak.count)}` : s.moneyHabit(leak.count);
    return (
      <Card testID={`money.leak.${index}`}>
        <View accessible accessibilityLabel={say(`${leak.label}: ${money(leak.annualMinor)}${s.listSep}${s.moneyMath(money(leak.monthlyMinor), money(leak.annualMinor))}`)} style={{ gap: Space.sm }}>
          <Row gap={Space.md}>
            <CategoryBadge category={cat} />
            <View style={{ flex: 1, gap: Space.xxs }}>
              <T variant="subtitle">{leak.label}</T>
              <T variant="small" muted>
                {cat ? `${categoryLabel(cat, s)} · ${tag}` : tag}
              </T>
            </View>
            <T variant="amount">{money(leak.annualMinor)}</T>
          </Row>
          <View style={{ backgroundColor: p.surfaceMuted, borderRadius: Radii.sm, padding: Space.md, gap: Space.xs }}>
            <T variant="small" testID={`money.leak.${index}.math`}>
              {s.moneyMath(money(leak.monthlyMinor), money(leak.annualMinor))}
            </T>
            <T variant="small" color={p.positive}>
              {s.moneyHalf(money(half))}
            </T>
          </View>
        </View>
        <Row gap={Space.sm} style={{ flexWrap: 'wrap' }}>
          <Button
            size="sm"
            kind="tonal"
            icon="target"
            label={s.moneyGoal}
            testID={`money.leak.${index}.goal`}
            onPress={() => router.push({ pathname: '/goal/[id]', params: { id: 'new', name: s.moneyGoalName(leak.label), target: minorToEditable(half, st.currency) } })}
          />
          <Button size="sm" kind="text" label={s.moneyLimit} testID={`money.leak.${index}.limit`} onPress={() => router.push({ pathname: '/budgets', params: { focus: String(leak.categoryId) } })} />
        </Row>
      </Card>
    );
  }
}
