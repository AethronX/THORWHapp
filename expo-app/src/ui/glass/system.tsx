import type { ReactNode } from 'react';
import { useSyncExternalStore } from 'react';
import { BlurView } from 'expo-blur';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { AccessibilityInfo, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useUi } from '../AppContext';
import { Border, glassTokens, type Palette, withAlpha } from '../theme';
import { GLASS_RADIUS, GLASS_SHADOW, GLASS_LEVELS, paneAlpha, type GlassLevel } from './tokens';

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

/** True only on an iOS version that can actually draw the system's Liquid Glass material (D-057). */
export function liquidGlass(): boolean {
  try {
    return Platform.OS === 'ios' && isLiquidGlassAvailable();
  } catch {
    return false;
  }
}

/**
 * Where a real blur layer is drawn: iOS (UIVisualEffectView) and the web (backdrop-filter). Android blurs only what it
 * is explicitly pointed at, so there the floating bar keeps its own method (D-221) and every other surface takes the
 * near-opaque frost of `paneAlpha` — a graceful fallback, never a see-through fake.
 */
export function canBlur(level: GlassLevel): boolean {
  return Platform.OS === 'ios' || Platform.OS === 'web' || (Platform.OS === 'android' && level === 'bar');
}

/** The look of one glass level: a pane, a cool/white hairline with a bright top rim, an ambient shadow. Solid when transparency is reduced. */
export function glassLook(p: Palette, level: GlassLevel, solid = false): ViewStyle {
  if (solid) return { backgroundColor: p.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: p.outline };
  const g = glassTokens(p.dark);
  const spec = GLASS_LEVELS[level];
  const sh = spec.shadow === 'none' ? null : GLASS_SHADOW[spec.shadow];
  return {
    backgroundColor: withAlpha(level === 'bar' ? g.bar : g.pane, paneAlpha(level, p.dark, canBlur(level))),
    borderWidth: Border.hairline,
    borderColor: withAlpha(g.edge, g.edgeAlpha),
    borderTopColor: withAlpha(g.rim, g.rimAlpha),
    // iOS draws the soft ambient shadow; Android elevation would shade through the translucent fill, so none there.
    ...(Platform.OS === 'ios' && sh ? { shadowColor: g.shadow, shadowOpacity: p.dark ? sh.opacity.dark : sh.opacity.light, shadowRadius: sh.radius, shadowOffset: { width: 0, height: sh.y } } : null),
  };
}

/** A card's surface: a frosted pane (compat helper for `glassLook('card')`); `tonal` is the filled brand panel. */
export function glassCard(p: Palette, variant: 'surface' | 'tonal', solid = false): ViewStyle {
  return variant === 'tonal' ? { backgroundColor: p.primaryContainer } : glassLook(p, 'card', solid);
}

/** The card style for the current theme. */
export function useGlassCard(variant: 'surface' | 'tonal' = 'surface'): ViewStyle {
  const { p } = useUi();
  return glassCard(p, variant, useReduceTransparency());
}

/** The look of one glass level for the current theme (reads the reduce-transparency setting). */
export function useGlassLook(level: GlassLevel): ViewStyle {
  const { p } = useUi();
  return glassLook(p, level, useReduceTransparency());
}

/**
 * The one glass surface. `level` picks how much glass (see tokens.ts); the blur layer is drawn only for levels that
 * sit over content, and never when the phone asks to reduce transparency. Text and figures are placed ON the pane,
 * never inside the blur layer, so they stay sharp.
 */
export function GlassSurface({
  level = 'card',
  radius = GLASS_RADIUS.card,
  style,
  children,
  testID,
  accessibilityLabel,
  accessibilityRole,
}: {
  level?: GlassLevel;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  testID?: string;
  /** A card that reads as one item to a screen reader (a stat) gives its sentence here. */
  accessibilityLabel?: string;
  accessibilityRole?: 'tablist';
}) {
  const { p } = useUi();
  const solid = useReduceTransparency();
  const blur = !solid && GLASS_LEVELS[level].blur > 0 && canBlur(level);
  const g = glassTokens(p.dark);
  return (
    <View testID={testID} accessible={accessibilityLabel != null ? true : undefined} accessibilityLabel={accessibilityLabel} accessibilityRole={accessibilityRole} style={[glassLook(p, level, solid), { borderRadius: radius }, style]}>
      {blur && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
          <BlurView intensity={GLASS_LEVELS[level].blur} tint={g.tint} experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined} style={StyleSheet.absoluteFill} />
        </View>
      )}
      {children}
    </View>
  );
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
