import { router } from 'expo-router';
import { View } from 'react-native';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, IconButton, IconChip, Row, runGuarded, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { useGlassCard } from '../../ui/glass';
import { Radii, Space } from '../../ui/theme';

/** Shown from the start of the weekend until this week's review is done or put off. */
export function WeeklyReviewCard() {
  const glass = useGlassCard();
  const st = useAppState();
  const c = useController();
  const { s, p } = useUi();
  return (
    // D-089: one slim row, not a second full card under the next step — a nudge, not a demand.
    <Row testID="home.review" gap={Space.sm} style={{ borderRadius: Radii.lg, paddingVertical: Space.sm, paddingStart: Space.md, paddingEnd: Space.xs, ...glass }}>
      <IconChip icon="calendar" tone="brand" />
      <View style={{ flex: 1 }}>
        <T variant="label">{s.reviewReady}</T>
        {st.reviewLog.streak > 0 && (
          <T variant="small" color={p.primary} testID="home.review.streak">
            {s.reviewStreak(st.reviewLog.streak)}
          </T>
        )}
      </View>
      <Button
        size="sm"
        label={s.reviewStart}
        onPress={() => {
          haptic.tap();
          router.push('/review');
        }}
        testID="home.review.start"
      />
      <IconButton icon="clear" label={s.notNow} onPress={() => runGuarded(() => c.skipWeeklyReview(), s.errGeneric)} testID="home.review.skip" />
    </Row>
  );
}

// -- quick log ----------------------------------------------------------------
