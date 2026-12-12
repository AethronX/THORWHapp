import { View } from 'react-native';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';

import { Fixed, withAlpha } from '../../../ui/theme';

/**
 * D-212 (trial): the hero's decoration — a green wallet with gold coins and a
 * rising arrow, after the owner's mock-up. Pure vector (no image asset), brand
 * colours only, hidden from screen readers. It sits beside the number, never
 * behind it.
 */
export function WalletArt({ size = 112 }: { size?: number }) {
  const coin = (x: number, y: number, key: string) => (
    <G key={key}>
      <Ellipse cx={x} cy={y + 3} rx={15} ry={5} fill={Fixed.goldDeep} />
      <Rect x={x - 15} y={y - 3} width={30} height={6} fill={Fixed.goldDeep} />
      <Ellipse cx={x} cy={y - 3} rx={15} ry={5} fill={Fixed.gold} />
      <Ellipse cx={x} cy={y - 3} rx={9} ry={2.6} fill={Fixed.goldLight} opacity={0.7} />
    </G>
  );
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Defs>
          <LinearGradient id="wBody" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={Fixed.walletLight} />
            <Stop offset="1" stopColor={Fixed.walletMid} />
          </LinearGradient>
        </Defs>
        {/* rising bars and arrow */}
        <Rect x={84} y={40} width={7} height={40} rx={2} fill={withAlpha(Fixed.white, 0.14)} />
        <Rect x={95} y={28} width={7} height={52} rx={2} fill={withAlpha(Fixed.white, 0.18)} />
        <Path d="M60 52 L80 36 L90 42 L108 20" stroke={withAlpha(Fixed.white, 0.55)} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Polygon points="101,18 112,16 110,27" fill={withAlpha(Fixed.white, 0.55)} />
        {/* the card peeking out */}
        <Rect x={22} y={38} width={56} height={16} rx={3} fill={Fixed.gold} transform="rotate(-6 50 46)" />
        {/* wallet body */}
        <Rect x={14} y={46} width={72} height={50} rx={10} fill="url(#wBody)" />
        <Rect x={14} y={46} width={72} height={50} rx={10} fill="none" stroke={withAlpha(Fixed.white, 0.18)} strokeWidth={1.2} />
        {/* flap with clasp */}
        <Path d="M56 60 H86 V82 H56 a11 11 0 0 1 0 -22 Z" fill={Fixed.walletDeep} />
        <Ellipse cx={60} cy={71} rx={4.5} ry={4.5} fill={Fixed.gold} />
        {/* coin stacks */}
        {[0, 1, 2, 3].map((i) => coin(92, 104 - i * 6, `a${i}`))}
        {[0, 1].map((i) => coin(70, 108 - i * 6, `b${i}`))}
      </Svg>
    </View>
  );
}
