import { type ReactNode, useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useUi } from './AppContext';
import { ScreenHeader } from './components';
import { Space } from './theme';

/** Height of the band's soft fade into the canvas; the first card sits on it. */
export const FADE = 96;

/** The deep-green wallpaper behind the header: brand green lit from the top, fading into the canvas. */
export function Wallpaper() {
  const { p } = useUi();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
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
      {size.w > 0 && (
        <Svg width={size.w} height={size.h}>
          <Defs>
            <LinearGradient id={`base${id}`} x1="0" y1="0" x2="0" y2={size.h} gradientUnits="userSpaceOnUse">
              {/* D-086: one clean vertical light on the brand green — no coloured glows. */}
              {/* D-087: deep emerald, lit from the top — the depth of a premium card, not a flat fill. */}
              <Stop offset="0" stopColor={p.dark ? '#0F4B3B' : '#17694F'} />
              <Stop offset="0.55" stopColor={p.dark ? '#093F31' : '#0F513F'} />
              <Stop offset="1" stopColor={p.dark ? '#062A20' : '#0B4334'} />
            </LinearGradient>
            <LinearGradient id={`fade${id}`} x1="0" y1={size.h - FADE} x2="0" y2={size.h} gradientUnits="userSpaceOnUse">
              {/* Eased, not linear: a straight blend of green into cream reads as a grey band. */}
              <Stop offset="0" stopColor={p.background} stopOpacity={0} />
              <Stop offset="0.45" stopColor={p.background} stopOpacity={0.3} />
              <Stop offset="0.75" stopColor={p.background} stopOpacity={0.75} />
              <Stop offset="1" stopColor={p.background} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width={size.w} height={size.h} fill={`url(#base${id})`} />
          <Rect width={size.w} height={size.h} fill={`url(#fade${id})`} />
        </Svg>
      )}
    </View>
  );
}


/**
 * D-092: the brand band on every main tab — the same deep green as home, so
 * the tabs read as one app and the first glass card sits on colour, where
 * glass actually shows. Expects to be the first child of a gutter-padded screen.
 */
export function HeroHeader({ title, month = true, action, children }: { title: string; month?: boolean; action?: ReactNode; children?: ReactNode }) {
  return (
    <View style={{ marginHorizontal: -Space.gutter, marginTop: -Space.gutter, marginBottom: -FADE + Space.sm, paddingHorizontal: Space.gutter, paddingTop: Space.gutter, paddingBottom: FADE, gap: Space.lg }}>
      <Wallpaper />
      <ScreenHeader title={title} month={month} action={action} onHero />
      {children}
    </View>
  );
}
