import { router } from "expo-router";
import { Pressable } from "react-native";
import { recordingStreak } from "../../domain/persona";
import { lifecycle } from "../../domain/growth";
import type { Segment } from "../../domain/profile";
import { isViewingCurrentMonth } from "../../state/selectors";
import { useAppState, useController, useUi } from "../../ui/AppContext";
import { Card, Icon, Row, runGuarded, T } from "../../ui/components";
import { haptic } from "../../ui/feedback";
import { IconSize, Radii, Space } from "../../ui/theme";

/** Where the first tip points: the page that does the thing it suggests. */
const TIP_ROUTE: Record<Segment | "any", string> = {
  student: "/quick-add",
  employee: "/goals",
  selfEmployed: "/goals",
  retired: "/budgets",
  homemaker: "/budgets",
  seeking: "/quick-add",
  any: "/quick-add",
};

/** One tip for this person on Home; «not now» hides it for the month. */
export function YourSituation() {
  const st = useAppState();
  const c = useController();
  const { s, p } = useUi();
  const seg = st.profile?.segment;
  // D-157: the situation tip is for people still finding their feet; once the habit is
  // there the home stops coaching and only celebrates.
  const stage = lifecycle({
    expenseCount: st.history.length,
    hasIncome: st.incomes.length > 0 || st.carryOverMinor > 0,
    streak: recordingStreak(st.history, st.today, st.restDays),
    activeMonths: st.trend.filter(
      (m) => m.expensesMinor > 0 || m.incomeMinor > 0,
    ).length,
  });
  if (
    !seg ||
    !isViewingCurrentMonth(st) ||
    st.dismissedGuidance.you ||
    stage === "loyal"
  )
    return null;
  return (
    <Card testID="home.you">
      <Row style={{ alignItems: "flex-start" }}>
        <Icon name="smart" color={p.primary} />
        <Pressable
          style={{ flex: 1, gap: Space.xxs }}
          accessibilityRole="button"
          testID="home.you.open"
          onPress={() => {
            haptic.tap();
            router.push(TIP_ROUTE[seg] as never);
          }}
        >
          <T variant="small" muted>
            {`${s.understoodHome} · ${s.understoodNowWhat}`}
          </T>
          <T>{s.understand[seg].tip}</T>
        </Pressable>
        <Pressable
          testID="home.you.dismiss"
          accessibilityRole="button"
          accessibilityLabel={s.cancel}
          hitSlop={12}
          onPress={() =>
            runGuarded(() => c.dismissGuidance("you"), s.errGeneric)
          }
          style={{ padding: Space.xs, borderRadius: Radii.pill }}
        >
          <Icon name="close" size={IconSize.sm} color={p.textSubtle} />
        </Pressable>
      </Row>
    </Card>
  );
}
