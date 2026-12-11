import { type ComponentRef, useEffect, useRef, useState } from "react";
import * as Sharing from "expo-sharing";
import { router } from "expo-router";
import { Animated, Platform, Pressable, Share, View } from "react-native";
import { captureRef } from "react-native-view-shot";
import { Celebration } from "./Celebration";
import { CARD_H, CARD_W } from "./ShareCard";
import {
  dayInsight,
  nextStep,
  STEPS,
  weekStamps,
} from "../../domain/dailyLoop";
import { recordingStreak } from "../../domain/persona";
import { bestStreak, challengeProgress } from "../../domain/challenge";
import { useAppState, useController, useUi } from "../../ui/AppContext";
import { Icon, runGuarded, T } from "../../ui/components";
import { haptic } from "../../ui/feedback";
import { useReducedMotion } from "../../ui/motion";
import { FLAME, FlameGlyph } from "../../ui/Flame";
import { dark, IconSize, Radii, Space } from "../../ui/theme";

const DOT = 28;
const BADGE = 40;

/**
 * D-192/D-193 — the daily loop on Home, drawn like the apps people open every day: a big streak number
 * beside a flame, a bar to the next step, seven day stamps with today ringed, one true line about today.
 * When a real step is reached (3, 7, 14, 30 … days) a full-screen celebration opens (D-199) with «share»;
 * the shared image carries no money figure. No countdowns and no guilt: a missed day is an empty stamp.
 */
export function WeekStamps() {
  const st = useAppState();
  const c = useController();
  const { s, p, money } = useUi();
  const reduced = useReducedMotion();
  const fl = p === dark ? FLAME.dark : FLAME.light; // D-202
  const stamps = weekStamps(st.history, st.restDays, st.today);
  const today = stamps[6];
  const streak = recordingStreak(st.history, st.today, st.restDays);
  const next = nextStep(streak);
  const prev = [...STEPS].reverse().find((x) => x <= streak) ?? 0;
  const insight = dayInsight(st.history, st.restDays, st.today);
  // D-200: compete with yourself (your record) and with friends (the 7-day challenge).
  const best = bestStreak(st.history, st.restDays);
  const record =
    best >= 3 && streak > 0 && streak >= best
      ? s.recordOn
      : best >= 3 && best > streak
        ? s.recordBeat(best, best + 1 - streak)
        : null;
  const ch = st.challenge
    ? challengeProgress(st.challenge, st.history, st.restDays, st.today)
    : null;
  const challengeLine = ch
    ? ch.finished
      ? ch.perfect
        ? s.challengeDonePerfect
        : s.challengeDone(ch.score)
      : s.challengeRow(ch.score, ch.dayNo)
    : s.challengeInvite;
  const [pop] = useState(() => new Animated.Value(1));
  const was = useRef(today.counted);
  useEffect(() => {
    if (today.counted && !was.current) {
      haptic.success();
      if (!reduced)
        Animated.sequence([
          Animated.timing(pop, {
            toValue: 1.3,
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

  // A real achievement: today counted and the streak stands exactly on a step.
  const step =
    today.counted && (STEPS as readonly number[]).includes(streak)
      ? streak
      : null;
  const key = step ? `share:${step}` : "";
  const celebrate = step !== null && !st.dismissedGuidance[key];
  const done = () => runGuarded(() => c.dismissGuidance(key), s.errGeneric);
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  // D-194: share an image of the achievement (1080 × 1350); the plain text is the fallback (web, or capture failing).
  const share = async (n: number) => {
    haptic.success();
    try {
      if (
        Platform.OS === "web" ||
        !cardRef.current ||
        !(await Sharing.isAvailableAsync())
      )
        throw new Error("no image share");
      const uri = await captureRef(cardRef, {
        format: "png",
        quality: 1,
        width: CARD_W * 3,
        height: CARD_H * 3,
      });
      await Sharing.shareAsync(uri, {
        mimeType: "image/png",
        UTI: "public.png",
        dialogTitle: s.milestoneShare,
      });
    } catch {
      await Share.share({ message: s.milestoneShareText(n) }).catch(
        () => undefined,
      );
    }
    await done();
  };

  const line = today.counted
    ? insight?.kind === "underAverage"
      ? s.loopUnder(money(insight.savedMinor))
      : insight?.kind === "daysOfWeek"
        ? s.loopDays(insight.n)
        : s.loopCounted
    : streak > 0
      ? s.loopOpen
      : s.loopStart;
  // Fraction of the way from the last step to the next.
  const frac = next
    ? Math.min(1, Math.max(0, (streak - prev) / (next.target - prev)))
    : 1;
  const letter = (k: string) => {
    const [y, m, d] = k.split("-").map(Number);
    return s.weekdaysShort[new Date(y, m - 1, d).getDay()];
  };
  return (
    <View
      testID="home.stamps"
      style={{
        backgroundColor: p.surface,
        borderRadius: Radii.lg,
        padding: Space.md,
        gap: Space.sm,
      }}
    >
      {celebrate && step !== null && (
        <Celebration
          step={step}
          stamps={stamps}
          cardRef={cardRef}
          onShare={() => share(step)}
          onClose={done}
        />
      )}

      {/* D-205: compact — one row (flame, streak, today's line, the next step) over seven small stamps. */}
      <View
        style={{ flexDirection: "row", alignItems: "center", gap: Space.md }}
      >
        <View
          style={{
            width: BADGE,
            height: BADGE,
            borderRadius: BADGE / 2,
            backgroundColor: fl.container,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <FlameGlyph size={IconSize.lg} outer={fl.outer} core={fl.core} />
        </View>
        <View style={{ flex: 1, gap: Space.xxs }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: Space.xs }}>
            <T variant="subtitle" testID="home.stamps.streak">
              {String(streak)}
            </T>
            <T variant="small" muted numberOfLines={1} style={{ flexShrink: 1 }}>
              {s.loopStreakLabel(streak)}
            </T>
          </View>
          <T variant="small" color={p.onSurfaceMuted} numberOfLines={2} testID="home.stamps.line">
            {line}
          </T>
        </View>
        {next ? (
          <View
            testID="home.stamps.next"
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={streak > 0 ? s.loopNext(next.left, next.target) : s.loopStart}
            accessibilityValue={{ min: 0, max: next.target, now: streak }}
            style={{ alignItems: "center", gap: Space.xxs, minWidth: 44 }}
          >
            <T variant="label" testID="home.stamps.target">
              {`${streak}/${next.target}`}
            </T>
            <View style={{ width: 44, height: 4, borderRadius: 2, backgroundColor: p.surfaceMuted, overflow: "hidden" }}>
              <View style={{ width: `${Math.round(frac * 100)}%`, height: 4, borderRadius: 2, backgroundColor: p.accentText }} />
            </View>
          </View>
        ) : null}
      </View>

      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        {stamps.map((x) => (
          <Animated.View
            key={x.key}
            testID={x.isToday ? "home.stamps.today" : undefined}
            accessible
            accessibilityLabel={x.counted ? s.loopCounted : letter(x.key)}
            style={{
              width: DOT,
              height: DOT,
              borderRadius: DOT / 2,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: x.counted ? fl.container : p.surfaceMuted,
              borderWidth: x.isToday ? 2 : 0,
              borderColor: x.counted ? fl.ring : p.primary,
              transform: x.isToday ? [{ scale: pop }] : undefined,
            }}
          >
            {x.counted ? (
              <FlameGlyph size={IconSize.xs} outer={fl.outer} core={fl.core} />
            ) : (
              <T variant="small" muted={!x.isToday} color={x.isToday ? p.primary : undefined}>
                {letter(x.key)}
              </T>
            )}
          </Animated.View>
        ))}
      </View>

      {record ? (
        <T variant="small" muted testID="home.stamps.record">
          {record}
        </T>
      ) : null}

      {/* D-204: the challenge invite is earned — it shows once the user has reached a 3-day streak (or joined one). */}
      {st.challenge || best >= 3 ? (
      <Pressable
        testID="home.challenge"
        accessibilityRole="button"
        onPress={() => router.push("/challenge")}
        hitSlop={Space.xs}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: Space.sm,
          minHeight: 44,
          borderTopWidth: 1,
          borderTopColor: p.outline,
          paddingTop: Space.xs,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Icon name="trophy" size={IconSize.sm} color={p.accentText} />
        <T variant="small" style={{ flex: 1 }} numberOfLines={1} testID="home.challenge.line">
          {challengeLine}
        </T>
        <Icon name="forward" weight="regular" size={IconSize.xs} color={p.onSurfaceMuted} />
      </Pressable>
      ) : null}
    </View>
  );
}
