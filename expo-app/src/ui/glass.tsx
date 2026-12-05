import { useId, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, type TextStyle, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useUi } from './AppContext';
import { Elevation, glassOf, type Palette, withAlpha } from './theme';

/*
 * The glass look (D-072): a soft aurora behind every main screen, and cards of
 * frosted glass over it. Tokens and their contrast checks live in theme.ts and
 * __tests__/glass.test.tsx.
 *
 * "Reduce transparency" (iOS accessibility) turns all of it off: a plain
 * canvas and the opaque cards from before. One subscription for the whole app.
 */
let reduceTransparency = false;
let started = false;
const listeners = new Set<() => void>();
const publish = (on: boolean) => {
  if (on === reduceTransparency) return;
  reduceTransparency = on;
  listeners.forEach((l) => l());
};
function start() {
  if (started) return;
  started = true;
  try {
    AccessibilityInfo.isReduceTransparencyEnabled?.().then(publish, () => {});
    AccessibilityInfo.addEventListener?.('reduceTransparencyChanged', publish);
  } catch {
    // Not available on this platform: keep the glass.
  }
}
const subscribe = (l: () => void) => {
  start();
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export function useReduceTransparency(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => reduceTransparency,
    () => false,
  );
}

/** The web can frost what is behind a card; native draws the same translucent fill without the blur. */
const frost = (Platform.OS === 'web' ? { backdropFilter: 'blur(18px) saturate(1.25)' } : null) as ViewStyle | null;

/** A card's surface: frosted glass, or the opaque card when transparency is reduced. */
export function glassCard(p: Palette, variant: 'surface' | 'tonal', reduce: boolean): ViewStyle {
  if (reduce) {
    return variant === 'tonal'
      ? { backgroundColor: p.primaryContainer }
      : {
          backgroundColor: p.surface,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: p.outline,
          ...(p.dark ? null : Elevation.raised),
        };
  }
  const g = glassOf(p);
  return {
    backgroundColor: variant === 'tonal' ? withAlpha(p.primaryContainer, g.tintAlpha) : withAlpha(g.fill.color, g.fill.alpha),
    borderWidth: 1,
    borderColor: variant === 'tonal' ? 'transparent' : g.rim,
    borderTopColor: g.rimTop,
    ...(g.shadow ?? null),
    ...frost,
  };
}

/** The card style for the current theme and accessibility setting. */
export function useGlassCard(variant: 'surface' | 'tonal' = 'surface'): ViewStyle {
  const { p } = useUi();
  return glassCard(p, variant, useReduceTransparency());
}

/**
 * The canvas: the theme's background at the top (it meets the header without a
 * seam), a gentle fall to a slightly deeper tone, and three soft orbs of brand
 * colour. Fixed behind the content, which scrolls over it. Decoration only.
 */
export function Aurora() {
  const { p } = useUi();
  const reduce = useReduceTransparency();
  const [size, setSize] = useState({ w: 0, h: 0 });
  // Gradient ids must be unique in the page (web keeps earlier screens mounted).
  const id = `aurora${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const g = glassOf(p);
  return (
    <View
      testID="aurora"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        if (w !== size.w || h !== size.h) setSize({ w, h });
      }}
    >
      {!reduce && size.w > 0 && (
        <Svg width={size.w} height={size.h}>
          <Defs>
            <LinearGradient id={`${id}base`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={p.background} />
              <Stop offset="1" stopColor={g.canvasBottom} />
            </LinearGradient>
            {g.orbs.map((o, i) => (
              <RadialGradient key={i} id={`${id}orb${i}`} cx={o.cx * size.w} cy={o.cy * size.h} r={o.r * size.w} gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor={o.color} stopOpacity={o.opacity} />
                <Stop offset="0.5" stopColor={o.color} stopOpacity={o.opacity * 0.45} />
                <Stop offset="1" stopColor={o.color} stopOpacity={0} />
              </RadialGradient>
            ))}
          </Defs>
          <Rect width={size.w} height={size.h} fill={`url(#${id}base)`} />
          {g.orbs.map((_, i) => (
            <Rect key={i} width={size.w} height={size.h} fill={`url(#${id}orb${i})`} />
          ))}
        </Svg>
      )}
    </View>
  );
}

/**
 * Light catching the top corner of the hero panel: a white sheen that fades out
 * well before the text. It sits on the end side (the eye button's corner); SVG
 * draws in physical coordinates, so the side is picked from the direction.
 */
export function HeroSheen() {
  const { p, rtl } = useUi();
  const reduce = useReduceTransparency();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const id = `sheen${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const peak = glassOf(p).heroSheen;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        if (w !== size.w || h !== size.h) setSize({ w, h });
      }}
    >
      {!reduce && size.w > 0 && (
        <Svg width={size.w} height={size.h}>
          <Defs>
            <RadialGradient id={id} cx={rtl ? 0 : size.w} cy={0} r={size.w * 0.42} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={peak} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={size.w} height={size.h} fill={`url(#${id})`} />
        </Svg>
      )}
    </View>
  );
}

/** The glow around the hero's big number, where the theme has one. */
export function heroGlowText(p: Palette): TextStyle | undefined {
  const glow = glassOf(p).heroTextGlow;
  return glow
    ? {
        textShadowColor: glow,
        textShadowRadius: 18,
        textShadowOffset: { width: 0, height: 0 },
      }
    : undefined;
}
