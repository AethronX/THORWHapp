import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import type { Strings } from '../../ui/i18n';
import { useUi } from '../../ui/AppContext';
import { Button, Card, Screen, SectionHeader, T } from '../../ui/components';
import { Space } from '../../ui/theme';
import { GUIDE_TOPICS, type GuideTopic } from '../../ui/guideTopics';

/** What each topic says: the explanations that used to sit on the pages themselves (D-116). */
const TEXTS: Record<GuideTopic, (s: Strings) => string[]> = {
  start: (s) => s.guideStart,
  why: (s) => [s.whyIntro, s.whyNote],
  analytics: (s) => [s.calendarNote],
  budgets: (s) => [s.budgetsScreenHint],
  money: (s) => [s.moneyIntro, s.moneyNote],
  wealth: (s) => [s.wealthGoalsNote, s.payoffAssumption],
  freedom: (s) => [s.freedomHow, s.freedomShareNote],
  persona: (s) => [s.personaIntro],
  principles: (s) => [s.principlesIntro],
  plan: (s) => [s.calcIntro],
  ask: (s) => [s.askIntro],
  invest: (s) => [s.investIntro, s.ledgerIntro, s.holdingsNote, s.ledgerNoMixing, s.lcIntro, s.learnNote],
};

/**
 * «طريقة الاستخدام» (D-116). Pages show only what is needed to act; how a
 * figure is worked out lives here. Opened from a page's «?» it shows that
 * topic; from «ملفك» it shows them all.
 */
export default function GuideScreen() {
  const { topic } = useLocalSearchParams<{ topic?: string }>();
  const { s } = useUi();
  const one = GUIDE_TOPICS.find((x) => x === topic);
  const shown = one ? [one] : GUIDE_TOPICS;
  return (
    <Screen testID="guide">
      {shown.map((k) => (
        <View key={k} style={{ gap: Space.md }} testID={`guide.${k}`}>
          <SectionHeader title={s.guideTopics[k]} />
          <Card>
            {TEXTS[k](s).map((line, i) => (
              <T key={i}>{line}</T>
            ))}
          </Card>
        </View>
      ))}
      {one && <Button kind="text" label={s.guideAll} onPress={() => router.setParams({ topic: '' })} testID="guide.all" />}
    </Screen>
  );
}
