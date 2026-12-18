import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { isViewingCurrentMonth, spends, upcoming } from '../../state/selectors';
import { useAppState, useUi } from '../../ui/AppContext';
import { Card, Icon, Row, T } from '../../ui/components';
import { bidiIsolate, categoryLabel, formatDayShort, formatPercent } from '../../ui/format';
import { Fonts, IconSize, MIN_TAP, Space } from '../../ui/theme';

/*
 * Home answers four questions, in this order (D-129):
 *   كم أملك؟        → NetWorth   (only once an asset or debt is recorded)
 *   كم تبقى؟        → the hero itself (headline + what it is made of, D-146)
 *   (one chart)      → (none: Home carries no chart, D-150)
 *   ما يحتاج انتباهي؟ → Attention (one item, or nothing)
 * Each part renders nothing when it has nothing real to say: no zeros, no empty cards.
 */

type Attn = { key: string; text: string; tone: 'danger' | 'caution' | 'info'; to: '/budgets' | '/wealth' | '/jamiya' };

/**
 * «يحتاج انتباهك»: the ONE thing most worth a look today, or nothing.
 * Order: a payment due within 3 days, a budget over its limit, a budget at 80 % or more,
 * then a payment due within 10 days. Similar items are not listed one by one:
 * the page behind the row holds the rest.
 */
export function Attention() {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  if (!isViewingCurrentMonth(st)) return null;
  const due = upcoming(st);
  const dueText = (x: (typeof due)[number]) => {
    const c = x.categoryId != null ? st.categoriesById.get(x.categoryId) : undefined;
    const line = s.glanceDueItem(x.name.trim() || (c ? categoryLabel(c, s) : ''), money(x.amountMinor), x.inDays);
    return x.kind === 'expected' ? s.glanceExpected(line) : line;
  };
  const limited = spends(st)
    .filter((x): x is typeof x & { limitMinor: number } => x.limitMinor != null && x.limitMinor > 0)
    .map((x) => ({ x, ratio: x.spentMinor / x.limitMinor }))
    .sort((a, b) => b.ratio - a.ratio);
  const over = limited.find((r) => r.ratio > 1);
  const near = limited.find((r) => r.ratio >= 0.8);
  const soon = due.find((x) => x.inDays <= 3);
  const item: Attn | null = soon
    ? { key: soon.key, text: dueText(soon), tone: 'caution', to: soon.kind === 'debt' ? '/wealth' : soon.kind === 'jamiya' ? '/jamiya' : '/budgets' }
    : over
      ? { key: `over:${over.x.category.id}`, text: s.gOverBudgetTitle(categoryLabel(over.x.category, s), money(over.x.spentMinor - over.x.limitMinor)), tone: 'danger', to: '/budgets' }
      : near
        ? { key: `near:${near.x.category.id}`, text: s.homeAttnNear(categoryLabel(near.x.category, s), formatPercent(near.ratio)), tone: 'caution', to: '/budgets' }
        : due[0]
          ? { key: due[0].key, text: dueText(due[0]), tone: 'info', to: due[0].kind === 'debt' ? '/wealth' : due[0].kind === 'jamiya' ? '/jamiya' : '/budgets' }
          : null;
  if (!item) return null;
  const color = item.tone === 'danger' ? p.negative : item.tone === 'caution' ? p.warning : p.primary;
  // D-228: a loan instalment shows the loan's own figures — only those it really has, nothing made up.
  const dueItem = due.find((x) => x.key === item.key);
  const debt = dueItem?.kind === 'debt' ? st.debts.find((d) => `debt:${d.id}` === dueItem.key) : undefined;
  const facts: { key: string; label: string; value: string; strong?: boolean }[] =
    debt && dueItem
      ? [
          ...(debt.remainingMinor > 0 ? [{ key: 'left', label: s.loanLeft, value: money(debt.remainingMinor), strong: true }] : []),
          ...(dueItem.amountMinor > 0 ? [{ key: 'next', label: s.loanNext, value: money(dueItem.amountMinor) }] : []),
          { key: 'due', label: s.loanDue, value: `${formatDayShort(dueItem.day, st.locale)} · ${dueItem.inDays === 0 ? s.loanToday : dueItem.inDays === 1 ? s.loanTomorrow : s.loanInDays(dueItem.inDays)}` },
        ]
      : [];
  return (
    <Pressable testID="home.attention" accessibilityRole="button" accessibilityLabel={say(`${s.homeAttention}${s.listSep}${debt ? [debt.name, ...facts.map((f) => `${f.label}: ${f.value}`)].join(s.listSep) : item.text}`)} onPress={() => router.push(item.to)}>
      <Card style={{ minHeight: MIN_TAP }}>
        <Row style={{ alignItems: 'flex-start' }}>
          <Icon name={item.tone === 'info' ? 'calendar' : 'warning'} size={IconSize.lg} color={color} />
          {debt ? (
            <View style={{ flex: 1, gap: Space.xs }} testID={`home.attention.${item.key}`}>
              <T style={{ fontFamily: Fonts.bold }}>{bidiIsolate(debt.name)}</T>
              {facts.map((f) => (
                <Row key={f.key} style={{ justifyContent: 'space-between', gap: Space.md }} testID={`home.loan.${f.key}`}>
                  <T variant="small" color={p.onSurfaceMuted}>
                    {f.label}
                  </T>
                  <T variant="small" color={f.key === 'due' ? color : undefined} style={{ fontFamily: f.strong || f.key === 'next' ? Fonts.bold : undefined, fontVariant: ['tabular-nums'] }}>
                    {f.value}
                  </T>
                </Row>
              ))}
            </View>
          ) : (
            <T style={{ flex: 1 }} testID={`home.attention.${item.key}`}>
              {item.text}
            </T>
          )}
          <Icon name="forward" weight="regular" size={IconSize.md} color={p.onSurfaceMuted} />
        </Row>
      </Card>
    </Pressable>
  );
}
