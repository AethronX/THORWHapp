import { type ComponentRef, useEffect, useRef, useState } from "react";
import * as Sharing from "expo-sharing";
import { Animated, Platform, Pressable, Share, View } from "react-native";
import { captureRef } from "react-native-view-shot";
import { CARD_H, CARD_W, ShareCard } from "./ShareCard";
import {
  dayInsight,
  nextStep,
  STEPS,
  weekStamps,
} from "../../domain/dailyLoop";
import { recordingStreak } from "../../domain/persona";
import { useAppState, useController, useUi } from "../../ui/AppContext";
import { Button, Icon, runGuarded, T } from "../../ui/components";
import { haptic } from "../../ui/feedback";
import { useReducedMotion } from "../../ui/motion";
import { IconSize, Radii, Space } from "../../ui/theme";

const DOT = 38;

/**
 * D-192/D-193 — the daily loop on Home, drawn like the apps people open every day: a big streak number
 * beside a flame, a bar to the next step, seven day stamps with today ringed, one true line about today.
 * When a real step is reached (3, 7, 14, 30 … days) a celebration with «share» sits on top of the card;
 * the shared text carries no money figure. No countdowns and no guilt: a missed day is an empty stamp.
 */
export function WeekStamps() {
  const st = useAppState();
  const c = useController();
  const { s, p, money } = useUi();
  const reduced = useReducedMotion();
  const stamps = weekStamps(st.history, st.restDays, st.today);
  const today = stamps[6];
  const streak = recordingStreak(st.history, st.today, st.restDays);
  const next = nextStep(streak);
  const prev = [...STEPS].reverse().find((x) => x <= streak) ?? 0;
  const insight = dayInsight(st.history, st.restDays, st.today);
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
        padding: Space.lg,
        gap: Space.md,
      }}
    >
      {celebrate && step !== null && (
        <View
          testID="home.stamps.celebrate"
          style={{
            backgroundColor: p.accentContainer,
            borderRadius: Radii.md,
            padding: Space.md,
            gap: Space.sm,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: Space.sm,
            }}
          >
            <Icon name="sparkle" color={p.accentText} />
            <View style={{ flex: 1 }}>
              <T variant="subtitle" color={p.accentText}>
                {s.milestoneTitle(step)}
              </T>
              <T variant="small" color={p.accentText}>
                {s.milestoneBody}
              </T>
            </View>
            <Pressable
              testID="home.stamps.celebrate.close"
              accessibilityRole="button"
              accessibilityLabel={s.cancel}
              hitSlop={12}
              onPress={done}
            >
              <Icon name="close" size={IconSize.sm} color={p.accentText} />
            </Pressable>
          </View>
          <Button
            icon="share"
            label={s.milestoneShare}
            testID="home.stamps.share"
            onPress={() => share(step)}
          />
          {/* Drawn off-screen only to be captured as the shared image. */}
          <View
            pointerEvents="none"
            style={{ position: "absolute", left: -10000, top: 0 }}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          >
            <ShareCard ref={cardRef} streak={step} stamps={stamps} />
          </View>
        </View>
      )}

      <View
        style={{ flexDirection: "row", alignItems: "center", gap: Space.md }}
      >
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: p.accentContainer,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="ciFlame" size={IconSize.xl} color={p.accentText} />
        </View>
        <View style={{ flex: 1 }}>
          <T variant="display" testID="home.stamps.streak">
            {String(streak)}
          </T>
          <T variant="small" muted>
            {s.loopStreakLabel(streak)}
          </T>
        </View>
        {next ? (
          <View
            style={{
              alignItems: "center",
              paddingHorizontal: Space.md,
              paddingVertical: Space.xs,
              borderRadius: Radii.pill,
              backgroundColor: p.surfaceMuted,
            }}
          >
            <T variant="label" testID="home.stamps.target">
              {String(next.target)}
            </T>
          </View>
        ) : null}
      </View>

      {next ? (
        <View style={{ gap: Space.xs }}>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: next.target, now: streak }}
            style={{
              height: 8,
              borderRadius: 4,
              backgroundColor: p.surfaceMuted,
              overflow: "hidden",
            }}
          >
            <View
              style={{
                width: `${Math.round(frac * 100)}%`,
                height: 8,
                borderRadius: 4,
                backgroundColor: p.accentText,
              }}
            />
          </View>
          <T variant="small" muted testID="home.stamps.next">
            {streak > 0 ? s.loopNext(next.left, next.target) : s.loopStart}
          </T>
        </View>
      ) : null}

      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "flex-end",
        }}
      >
        {stamps.map((x) => (
          <View key={x.key} style={{ alignItems: "center", gap: Space.xxs }}>
            <Animated.View
              testID={x.isToday ? "home.stamps.today" : undefined}
              accessibilityLabel={x.counted ? s.loopCounted : undefined}
              style={{
                width: DOT,
                height: DOT,
                borderRadius: DOT / 2,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: x.counted ? p.primary : p.surfaceMuted,
                borderWidth: x.isToday ? 3 : 0,
                borderColor: x.counted ? p.primaryContainer : p.primary,
                transform: x.isToday ? [{ scale: pop }] : undefined,
              }}
            >
              {x.counted ? (
                <Icon name="check" size={IconSize.sm} color={p.onPrimary} />
              ) : null}
            </Animated.View>
            <T
              variant="small"
              color={x.isToday ? p.primary : undefined}
              muted={!x.isToday}
            >
              {letter(x.key)}
            </T>
          </View>
        ))}
      </View>

      <View
        style={{
          backgroundColor: p.primaryContainer,
          borderRadius: Radii.md,
          paddingVertical: Space.sm,
          paddingHorizontal: Space.md,
        }}
      >
        <T testID="home.stamps.line" color={p.onPrimaryContainer}>
          {line}
        </T>
      </View>
    </View>
  );
}
