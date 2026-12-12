import { useSyncExternalStore } from 'react';
import { AccessibilityInfo, StyleSheet, type ViewStyle } from 'react-native';

import { useUi } from './AppContext';
import { type Palette } from './theme';

/*
 * D-210: content surfaces are OPAQUE. Glass (D-072 .. D-166) lives only in the bottom navigation bar (tabBar.tsx);
 * cards, sheets, hero and every number sit on solid colour, so nothing behind a figure can change its contrast.
 * This file keeps the card style and the "reduce transparency" subscription the tab bar still reads.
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

/** A card's surface: solid colour and a hairline (D-217: no shadow). */
export function glassCard(p: Palette, variant: 'surface' | 'tonal'): ViewStyle {
  return variant === 'tonal'
    ? { backgroundColor: p.primaryContainer }
    : // D-217: flat — a line, no shadow (the fintech system's one card).
      { backgroundColor: p.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: p.outline };
}

/** The card style for the current theme. */
export function useGlassCard(variant: 'surface' | 'tonal' = 'surface'): ViewStyle {
  const { p } = useUi();
  return glassCard(p, variant);
}
