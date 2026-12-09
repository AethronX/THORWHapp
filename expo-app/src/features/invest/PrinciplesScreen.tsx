import { router } from 'expo-router';
import { View } from 'react-native';

import { principleScore, PrincipleResult } from '../../domain/principles';
import { isViewingCurrentMonth, principles } from '../../state/selectors';
import { useAppState, useUi } from '../../ui/AppContext';
import { Button, Card, CurrentMonthOnly, HeroPanel, Icon, Row, Screen, StatusChip, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { categoryLabel } from '../../ui/format';
import { principleText } from './principlesText';
import { IconSize, Radii, Space } from '../../ui/theme';

/**
 * "Wealth principles": six well-known ideas from popular money books, each
 * checked against the user's own data, with a clear status and one action
 * (src/domain/principles.ts, D-040).
 */
const ORDER: Record<PrincipleResult['status'], number> = { opportunity: 0, needsData: 1, good: 2 };

export default function Principles() {
  const st = useAppState();
  const { s, p } = useUi();
  const results = principles(st);
  const score = principleScore(results);
  if (!isViewingCurrentMonth(st))
    return (
      <Screen testID="principles">
        <CurrentMonthOnly />
      </Screen>
    );

  return (
    <Screen testID="principles">
      <HeroPanel>
        <Row gap={Space.xs}>
          <Icon name="book" size={IconSize.lg} color={p.heroAccent} />
          <T variant="label" color={p.heroAccent}>
            {s.principlesTitle}
          </T>
        </Row>
        <T variant="title" color={p.onHero} testID="principles.score">
          {score.judged === 0 ? s.principleStatus.needsData : s.principlesScore(score.good, score.judged)}
        </T>
      </HeroPanel>
      {/* D-126: what to act on first; ideas already applied sit last, as short rows without a button. */}
      {[...results]
        .sort((a, b) => ORDER[a.status] - ORDER[b.status])
        .map((r) => (
          <PrincipleCard key={r.key} r={r} />
        ))}
      <T variant="small" muted testID="principles.disclaimer">
        {s.principlesDisclaimer}
      </T>
    </Screen>
  );
}


function PrincipleCard({ r }: { r: PrincipleResult }) {
  const st = useAppState();
  const { s, p, money } = useUi();
  const catName = (id: number) => {
    const c = st.categoriesById.get(id);
    return c ? categoryLabel(c, s) : s.otherSlice;
  };
  const text = principleText(r, s, money, catName);

  const act = () => {
    haptic.tap();
    const a = r.action;
    switch (a.type) {
      case 'openGoals':
        return router.navigate('/goals');
      case 'openWealth':
        return router.push('/wealth');
      case 'addIncome':
        return router.push('/income');
      case 'reviewBudgets':
        return router.push('/budgets');
      case 'setBudget':
        return router.push({ pathname: '/budgets', params: { focus: String(a.categoryId) } });
    }
  };
  const actLabel = { openGoals: s.pActGoals, openWealth: s.pActWealth, addIncome: s.pActIncome, reviewBudgets: s.pActBudgets, setBudget: s.pActLimit }[r.action.type];

  return (
    // D-131: title, one idea, the user's own numbers (the example), one action; the book last, in small print.
    <Card testID={`principle.${r.key}`}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: Space.xxs }}>
          <T variant="subtitle">{s.principleName[r.key]}</T>
          <T muted>{s.principleIdea[r.key]}</T>
        </View>
        <StatusChip status={r.status} testID={`principle.${r.key}.status`} />
      </Row>
      <View style={r.status === 'good' ? { gap: Space.xxs } : { backgroundColor: p.surfaceMuted, borderRadius: Radii.md, padding: Space.md, gap: Space.xxs }}>
        <T variant="label" muted>
          {s.principleYours}
        </T>
        <T variant="small" testID={`principle.${r.key}.text`}>
          {text}
        </T>
      </View>
      {r.status !== 'good' && <Button kind={r.status === 'opportunity' ? 'tonal' : 'text'} label={actLabel} onPress={act} testID={`principle.${r.key}.act`} style={{ alignSelf: 'flex-start' }} />}
      <Row gap={Space.xs}>
        <Icon name="book" size={IconSize.xs} color={p.textSubtle} />
        <View style={{ flex: 1 }}>
          <T variant="small" muted>
            {s.principleBook[r.key]}
          </T>
        </View>
      </Row>
    </Card>
  );
}
