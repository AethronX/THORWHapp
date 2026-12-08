import { type ReactNode, useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useUi } from './AppContext';
import { ScreenHeader } from './components';
import { Space } from './theme';

/**
 * How far the first card reaches up into the band (D-093). The band ends in a
 * clean curved edge instead of a long fade: a fade from green into a light grey
 * canvas passes through a muddy grey-green, which is what made the screens look cheap.
 */
export const FADE = 72;
const CURVE = 28;

/** The deep-green wallpaper behind the header: brand green lit from the top, ending in a curved edge. */
export function Wallpaper() {
  const { p } = useUi();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { borderBottomLeftRadius: CURVE, borderBottomRightRadius: CURVE, overflow: 'hidden' }]}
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
          </Defs>
          <Rect width={size.w} height={size.h} fill={`url(#base${id})`} />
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
export function HeroHeader({ title, month = true, action, children, overlap = true }: { title: string; month?: boolean; action?: ReactNode; children?: ReactNode; /** false when what follows is not a card (an empty state): the band then ends just below the title. */ overlap?: boolean }) {
  const tail = overlap ? FADE : Space.xl;
  return (
    <View style={{ marginHorizontal: -Space.gutter, marginTop: -Space.gutter, marginBottom: overlap ? -FADE + Space.sm : 0, paddingHorizontal: Space.gutter, paddingTop: Space.gutter, paddingBottom: tail, gap: Space.lg }}>
      <Wallpaper />
      {/* D-095: the Hijri line stays on home only; on the tabs it was one more line of small print. */}
      <ScreenHeader title={title} month={month} action={action} hijri={false} onHero />
      {children}
    </View>
  );
}
