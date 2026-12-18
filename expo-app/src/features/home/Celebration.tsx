import { type ComponentRef, type RefObject, useEffect, useState } from "react";
import { Animated, Easing, Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { nextStep, type Stamp } from "../../domain/dailyLoop";
import { useUi } from "../../ui/AppContext";
import { TONE } from "../../ui/brandTone";
import { haptic } from "../../ui/feedback";
import { PhIcon } from "../../ui/icons";
import { useReducedMotion } from "../../ui/motion";
import { Fixed, Fonts, Motion, Radii, Space, withAlpha } from "../../ui/theme";
import { ShareCard } from "./ShareCard";

const GOLD = Fixed.gold;
const INK = TONE.deep;
const BURST = 12;

/**
 * Full-screen celebration on a real streak step (3, 7, 14, 30 … 365 days). It uses the share
 * card's flat brand green and gold, whatever the theme. One idea: the big number. A ring of gold
 * dots bursts once and the number springs in; with reduced motion both appear still. «Share» sends
 * the image card (D-194) and «Continue» closes. Either action hides this step for good. No money
 * figure, no countdown, no pressure.
 */
export function Celebration({
  step,
  stamps,
  cardRef,
  onShare,
  onClose,
}: {
  step: number;
  stamps: Stamp[];
  cardRef: RefObject<ComponentRef<typeof View> | null>;
  onShare: () => Promise<void>;
  onClose: () => unknown;
}) {
  const { s, rtl } = useUi();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [t] = useState(() => new Animated.Value(reduced ? 1 : 0));
  const [busy, setBusy] = useState(false);
  const next = nextStep(step);
  const dir = rtl ? "rtl" : "ltr";

  useEffect(() => {
    haptic.success();
    if (reduced) return;
    Animated.timing(t, {
      toValue: 1,
      duration: Motion.celebrate,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [reduced, t]);

  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onShare();
    } finally {
      setBusy(false);
    }
  };

  const numberScale = t.interpolate({
    inputRange: [0, 0.6, 1],
    outputRange: [0.5, 1.12, 1],
  });
  const text = (size: number, color: string, bold = false) => ({
    fontFamily: bold ? Fonts.bold : Fonts.regular,
    fontSize: size,
    color,
    textAlign: "center" as const,
    writingDirection: dir as "rtl" | "ltr",
  });

  return (
    <Modal
      visible
      transparent
      animationType={reduced ? "none" : "fade"}
      statusBarTranslucent
      onRequestClose={() => { onClose(); }}
    >
      <View
        testID="home.stamps.celebrate"
        accessibilityViewIsModal
        style={{
          flex: 1,
          direction: dir,
          backgroundColor: INK,
          paddingTop: insets.top + Space.xl,
          paddingBottom: insets.bottom + Space.lg,
          paddingHorizontal: Space.xl,
          justifyContent: "space-between",
        }}
      >
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: Space.md }}>
          <View style={{ width: 220, height: 220, alignItems: "center", justifyContent: "center" }}>
            {/* One burst of gold dots around the flame. */}
            {Array.from({ length: BURST }, (_, i) => {
              const a = (i / BURST) * 2 * Math.PI;
              const r = t.interpolate({ inputRange: [0, 1], outputRange: [40, 100] });
              return (
                <Animated.View
                  key={i}
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    width: i % 2 ? 8 : 12,
                    height: i % 2 ? 8 : 12,
                    borderRadius: 6,
                    backgroundColor: i % 3 ? GOLD : Fixed.white,
                    opacity: t.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 0.85] }),
                    transform: [
                      { translateX: Animated.multiply(r, Math.cos(a)) },
                      { translateY: Animated.multiply(r, Math.sin(a)) },
                    ],
                  }}
                />
              );
            })}
            <Animated.View
              style={{
                width: 128,
                height: 128,
                borderRadius: 64,
                backgroundColor: GOLD,
                alignItems: "center",
                justifyContent: "center",
                transform: [{ scale: numberScale }],
              }}
            >
              <PhIcon name="ciFlame" size={72} color={INK} weight="duotone" />
            </Animated.View>
          </View>

          <Animated.Text
            testID="celebrate.number"
            style={[text(88, Fixed.white, true), { lineHeight: 100, transform: [{ scale: numberScale }] }]}
          >
            {String(step)}
          </Animated.Text>
          <Text style={text(20, GOLD, true)}>{s.loopStreakLabel(step)}</Text>
          <Text accessibilityRole="header" style={[text(26, Fixed.white, true), { marginTop: Space.sm }]}>
            {s.celebrateHeadline}
          </Text>
          <Text style={[text(16, withAlpha(Fixed.white, 0.82)), { lineHeight: 26, maxWidth: 340 }]}>
            {s.milestoneBody}
          </Text>
          <View
            style={{
              marginTop: Space.sm,
              paddingHorizontal: Space.md,
              paddingVertical: Space.xs,
              borderRadius: Radii.pill,
              borderWidth: 1,
              borderColor: withAlpha(Fixed.gold, 0.55),
            }}
          >
            <Text testID="celebrate.next" style={text(14, GOLD)}>
              {next ? s.celebrateNext(next.target) : s.celebrateTop}
            </Text>
          </View>
        </View>

        <View style={{ gap: Space.sm }}>
          <Pressable
            testID="home.stamps.share"
            accessibilityRole="button"
            accessibilityState={{ busy, disabled: busy }}
            onPress={share}
            style={({ pressed }) => ({
              minHeight: 54,
              borderRadius: Radii.pill,
              backgroundColor: GOLD,
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "row",
              gap: Space.sm,
              opacity: pressed || busy ? 0.8 : 1,
            })}
          >
            <PhIcon name="share" size={22} color={INK} weight="regular" />
            <Text style={text(17, INK, true)}>{s.milestoneShare}</Text>
          </Pressable>
          <Pressable
            testID="home.stamps.celebrate.close"
            accessibilityRole="button"
            onPress={() => onClose()}
            style={{ minHeight: 48, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={text(16, Fixed.white, true)}>{s.celebrateContinue}</Text>
          </Pressable>
        </View>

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
    </Modal>
  );
}
