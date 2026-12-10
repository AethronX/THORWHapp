import { useId, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useUi } from './AppContext';
import { Elevation, glassOf, type Palette, withAlpha } from './theme';

/*
 * The glass look (D-072, D-073): cards of frosted glass on the plain canvas,
 * and a glow on the hero. Tokens and their contrast checks live in theme.ts and
 * __tests__/glass.test.tsx.
 *
 * "Reduce transparency" (iOS accessibility) turns it off: the opaque cards
 * from before. One subscription for the whole app.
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

/**
 * The soft light behind the hero's big number, where the theme has one (D-162).
 * A radial gradient that fades to nothing at its edge, drawn behind the text.
 * It replaces a `textShadow`: Android clips a text shadow to the text's box, so a
 * wide blur showed as a lighter rectangle around the figure in the dark theme.
 */
export function HeroGlow() {
  const { p } = useUi();
  const reduce = useReduceTransparency();
  const glow = glassOf(p).heroTextGlow;
  const id = `hglow${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  if (!glow || reduce) return null;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: -20, right: -20, top: -26, bottom: -26 }}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={glow} stopOpacity={0.55} />
            <Stop offset="0.6" stopColor={glow} stopOpacity={0.14} />
            <Stop offset="1" stopColor={glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/**
 * D-088: the gloss of clear glass — white light across the top of a card,
 * fading out by its middle. Decoration only: hidden from screen readers and
 * from touches, and not drawn when transparency is reduced.
 */
export function GlassSheen({ radius }: { radius: number }) {
  const { p } = useUi();
  const id = useId().replace(/:/g, '');
  const reduce = useReduceTransparency();
  if (reduce) return null;
  const a = glassOf(p).cardSheen;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '60%', borderTopLeftRadius: radius, borderTopRightRadius: radius, overflow: 'hidden' }}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={`sheen${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={a} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#sheen${id})`} />
      </Svg>
    </View>
  );
}
