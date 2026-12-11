import { type ComponentRef, forwardRef } from "react";
import { Image, Text, View } from "react-native";
import type { Stamp } from "../../domain/dailyLoop";
import { useAppSelector, useUi } from "../../ui/AppContext";
import { TONE } from "../../ui/brandTone";
import { PhIcon } from "../../ui/icons";
import { FLAME, FlameGlyph } from "../../ui/Flame";
import { Fixed, Fonts, withAlpha } from "../../ui/theme";

/** Logical size; captured at 3× → 1080 × 1350, the 4:5 portrait that Instagram, WhatsApp status and X all show uncropped. */
export const CARD_W = 360;
export const CARD_H = 450;
const GOLD = Fixed.gold;
const INK = TONE.deep;
const ICON = require("../../../assets/brand/icon.png");

/**
 * D-194 — the image people share when they reach a real streak step. One idea per card: a big number.
 * Flat brand green, one gold accent, a quiet oversized flame as texture, the week as proof, the brand at
 * the foot. No money figure ever appears on it. Always drawn in the brand colours, whatever the theme.
 */
export const ShareCard = forwardRef<
  ComponentRef<typeof View>,
  { streak: number; stamps: Stamp[] }
>(function ShareCard({ streak, stamps }, ref) {
  const { s, rtl } = useUi();
  // D-203: the tagline speaks to the goal chosen in the first questionnaire (default: «know where my money goes»).
  const goal = useAppSelector((x) => x.profile?.goal ?? "track");
  const dir = rtl ? "rtl" : "ltr";
  return (
    <View
      ref={ref}
      collapsable={false}
      testID="shareCard"
      style={{
        width: CARD_W,
        height: CARD_H,
        backgroundColor: INK,
        overflow: "hidden",
        padding: 28,
        justifyContent: "space-between",
      }}
    >
      {/* Texture: one oversized flame, barely there. */}
      <View
        style={{ position: "absolute", bottom: -70, end: -80, opacity: 0.07 }}
      >
        <PhIcon name="ciFlame" size={340} color={Fixed.white} weight="regular" />
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Image
          source={ICON}
          style={{ width: 30, height: 30, borderRadius: 8 }}
        />
        <Text
          style={{
            fontFamily: Fonts.bold,
            fontSize: 17,
            color: Fixed.white,
            writingDirection: dir,
          }}
        >
          {s.appTitle}
        </Text>
      </View>

      <View style={{ alignItems: "center" }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: GOLD,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 6,
          }}
        >
          <PhIcon name="ciFlame" size={36} color={INK} />
        </View>
        <Text
          testID="shareCard.number"
          style={{
            fontFamily: Fonts.bold,
            fontSize: 116,
            lineHeight: 132,
            color: Fixed.white,
            fontVariant: ["tabular-nums"],
          }}
        >
          {String(streak)}
        </Text>
        <Text
          style={{
            fontFamily: Fonts.medium,
            fontSize: 21,
            color: GOLD,
            writingDirection: dir,
            marginTop: -6,
          }}
        >
          {s.loopStreakLabel(streak)}
        </Text>
        <View style={{ flexDirection: "row", gap: 10, marginTop: 22 }}>
          {stamps.map((x) => (
            <View
              key={x.key}
              style={{
                width: 26,
                height: 26,
                borderRadius: 13,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "transparent",
                borderWidth: x.counted ? 0 : 1.5,
                borderColor: withAlpha(Fixed.white, 0.28),
              }}
            >
              {x.counted ? (
                <FlameGlyph size={24} outer={FLAME.dark.outer} core={FLAME.dark.core} />
              ) : null}
            </View>
          ))}
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <View style={{ height: 1, backgroundColor: withAlpha(Fixed.gold, 0.45) }} />
        <Text
          testID="shareCard.tagline"
          style={{
            fontFamily: Fonts.medium,
            fontSize: 16,
            color: Fixed.white,
            writingDirection: dir,
            textAlign: rtl ? "right" : "left",
          }}
        >
          {s.shareCardTagline[goal]}
        </Text>
        <Text
          style={{
            fontFamily: Fonts.regular,
            fontSize: 12,
            color: withAlpha(Fixed.white, 0.62),
            writingDirection: dir,
            textAlign: rtl ? "right" : "left",
          }}
        >
          {s.shareCardFoot}
        </Text>
      </View>
    </View>
  );
});
