import { useSyncExternalStore } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useUi } from './AppContext';
import { glassTokens, type Palette, withAlpha } from './theme';

/*
 * D-221: glass everywhere (owner's request, replacing D-210's opaque cards). The aurora below sits behind every
 * screen; cards are frosted panes over it with a bright top rim. When the phone asks to reduce transparency,
 * everything falls back to the solid surfaces of D-217, and the aurora goes.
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
    // Not available on this platform.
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

/** A card's surface: a frosted pane with a bright top rim, or (reduce transparency) the solid D-217 card. */
export function glassCard(p: Palette, variant: 'surface' | 'tonal', solid = false): ViewStyle {
  if (variant === 'tonal') return { backgroundColor: p.primaryContainer };
  if (solid) return { backgroundColor: p.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: p.outline };
  const g = glassTokens(p.dark);
  return {
    backgroundColor: withAlpha(g.pane, g.paneAlpha),
    borderWidth: 1,
    borderColor: withAlpha(g.edge, g.edgeAlpha),
    borderTopColor: withAlpha(g.rim, g.rimAlpha),
    // A soft brand-tinted lift on iOS; Android draws elevation through a translucent fill, so none there.
    ...(Platform.OS === 'ios' ? { shadowColor: p.primary, shadowOpacity: p.dark ? 0.25 : 0.1, shadowRadius: 22, shadowOffset: { width: 0, height: 10 } } : null),
  };
}

/** The card style for the current theme. */
export function useGlassCard(variant: 'surface' | 'tonal' = 'surface'): ViewStyle {
  const { p } = useUi();
  return glassCard(p, variant, useReduceTransparency());
}

/** The coloured light behind the glass: fixed to the screen, never behind text without a pane in between. */
export function Aurora() {
  const { p } = useUi();
  const solid = useReduceTransparency();
  if (solid) return null;
  const g = glassTokens(p.dark);
  return (
    <View testID="aurora" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          {g.aurora.map((b, i) => (
            <RadialGradient key={i} id={`aurora${i}`} cx={`${b.cx * 100}%`} cy={`${b.cy * 100}%`} rx={`${b.r * 100}%`} ry={`${b.r * 70}%`} fx={`${b.cx * 100}%`} fy={`${b.cy * 100}%`}>
              <Stop offset="0" stopColor={b.color} stopOpacity={b.alpha} />
              <Stop offset="1" stopColor={b.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {g.aurora.map((_, i) => (
          <Rect key={i} x="0" y="0" width="100%" height="100%" fill={`url(#aurora${i})`} />
        ))}
      </Svg>
    </View>
  );
}
