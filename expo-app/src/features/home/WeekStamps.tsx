import { useEffect, useRef, useState } from "react";
import { Animated, View } from "react-native";
import { dayInsight, nextStep, weekStamps } from "../../domain/dailyLoop";
import { recordingStreak } from "../../domain/persona";
import { useAppState, useUi } from "../../ui/AppContext";
import { Card, Icon, T } from "../../ui/components";
import { haptic } from "../../ui/feedback";
import { useReducedMotion } from "../../ui/motion";
import { IconSize, Space } from "../../ui/theme";

const SIZE = 34;

/**
 * D-192 — the daily loop on Home: seven stamps, one per day, that fill as days count. Today's stamp
 * pops (with a light haptic) the moment the day counts; a true line about today and the distance to
 * the next streak step follow. No countdown, no guilt: a missed day is an empty stamp, never a warning.
 */
export function WeekStamps() {
  const st = useAppState();
  const { s, p, money } = useUi();
  const reduced = useReducedMotion();
  const stamps = weekStamps(st.history, st.restDays, st.today);
  const today = stamps[6];
  const streak = recordingStreak(st.history, st.today, st.restDays);
  const next = nextStep(streak);
  const insight = dayInsight(st.history, st.restDays, st.today);
  const [pop] = useState(() => new Animated.Value(1));
  const was = useRef(today.counted);
  useEffect(() => {
    if (today.counted && !was.current) {
      haptic.success();
      if (!reduced)
        Animated.sequence([
          Animated.timing(pop, {
            toValue: 1.35,
            duration: 140,
            useNativeDriver: true,
          }),
          Animated.spring(pop, {
            toValue: 1,
            useNativeDriver: true,
            bounciness: 14,
          }),
        ]).start();
    }
    was.current = today.counted;
  }, [today.counted, reduced, pop]);

  const line = today.counted
    ? insight?.kind === "underAverage"
      ? s.loopUnder(money(insight.savedMinor))
      : insight?.kind === "daysOfWeek"
        ? s.loopDays(insight.n)
        : s.loopCounted
    : streak > 0
      ? s.loopOpen
      : s.loopStart;
  // Weekday initials follow the stamps' dates; Sunday is index 0 in `weekdaysShort`.
  const letter = (key: string) => {
    const [y, m, d] = key.split("-").map(Number);
    return s.weekdaysShort[new Date(y, m - 1, d).getDay()];
  };
  return (
    <Card testID="home.stamps">
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {stamps.map((x) => (
          <View key={x.key} style={{ alignItems: "center", gap: Space.xxs }}>
            <Animated.View
              testID={x.isToday ? "home.stamps.today" : undefined}
              accessibilityLabel={x.counted ? s.loopCounted : undefined}
              style={{
                width: SIZE,
                height: SIZE,
                borderRadius: SIZE / 2,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: x.counted ? p.primary : p.surfaceMuted,
                borderWidth: x.isToday && !x.counted ? 2 : 0,
                borderColor: p.primary,
                transform: x.isToday ? [{ scale: pop }] : undefined,
              }}
            >
              {x.counted ? (
                <Icon name="check" size={IconSize.sm} color={p.onPrimary} />
              ) : null}
            </Animated.View>
            <T variant="small" muted>
              {letter(x.key)}
            </T>
          </View>
        ))}
      </View>
      <T testID="home.stamps.line">{line}</T>
      {next && streak > 0 ? (
        <T variant="small" muted testID="home.stamps.next">
          {s.loopNext(next.left, next.target)}
        </T>
      ) : null}
    </Card>
  );
}
