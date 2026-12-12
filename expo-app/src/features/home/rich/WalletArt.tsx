import { View } from 'react-native';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { Fixed } from '../../../ui/theme';

/**
 * D-213: the mock-up's green leather wallet with gold notes and two coin stacks.
 * Pure vector with soft gradients for depth; decoration only, hidden from screen
 * readers, and it sits beside the number, never behind it.
 */
export function WalletArt({ size = 120 }: { size?: number }) {
  const coin = (x: number, y: number, key: string) => (
    <G key={key}>
      <Rect x={x - 16} y={y - 2} width={32} height={7} fill="url(#coinSide)" />
      <Ellipse cx={x} cy={y + 5} rx={16} ry={5} fill={Fixed.goldDeep} />
      <Ellipse cx={x} cy={y - 2} rx={16} ry={5} fill="url(#coinTop)" />
      <Ellipse cx={x} cy={y - 2} rx={10} ry={2.8} fill="none" stroke={Fixed.goldDeep} strokeWidth={0.8} opacity={0.6} />
    </G>
  );
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 130 130">
        <Defs>
          <LinearGradient id="wl" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={Fixed.walletLight} />
            <Stop offset="0.55" stopColor={Fixed.walletMid} />
            <Stop offset="1" stopColor={Fixed.walletDeep} />
          </LinearGradient>
          <LinearGradient id="flap" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={Fixed.walletMid} />
            <Stop offset="1" stopColor={Fixed.walletDeep} />
          </LinearGradient>
          <LinearGradient id="note" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={Fixed.goldLight} />
            <Stop offset="1" stopColor={Fixed.gold} />
          </LinearGradient>
          <LinearGradient id="coinTop" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={Fixed.goldLight} />
            <Stop offset="1" stopColor={Fixed.gold} />
          </LinearGradient>
          <LinearGradient id="coinSide" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={Fixed.gold} />
            <Stop offset="1" stopColor={Fixed.goldDeep} />
          </LinearGradient>
        </Defs>
        {/* soft ground shadow */}
        <Ellipse cx={66} cy={118} rx={54} ry={7} fill={Fixed.black} opacity={0.18} />
        {/* gold notes peeking out */}
        <Rect x={30} y={22} width={66} height={30} rx={3} fill="url(#note)" transform="rotate(-4 63 37)" />
        <Rect x={34} y={26} width={62} height={28} rx={3} fill={Fixed.gold} opacity={0.85} />
        {/* wallet body, seen slightly from the side */}
        <Path d="M22 40 Q22 32 30 32 L98 30 Q108 30 108 40 L108 104 Q108 112 100 112 L30 114 Q22 114 22 106 Z" fill="url(#wl)" />
        {/* stitched edge */}
        <Path d="M28 40 L102 38 L102 104 L28 106 Z" fill="none" stroke={Fixed.white} strokeOpacity={0.14} strokeWidth={1} strokeDasharray="3 3" />
        {/* clasp tab */}
        <Path d="M78 58 L112 56 Q118 56 118 62 L118 80 Q118 86 112 86 L78 88 Q70 88 70 80 L70 66 Q70 58 78 58 Z" fill="url(#flap)" />
        <Ellipse cx={82} cy={73} rx={6} ry={6} fill="url(#coinTop)" />
        <Ellipse cx={82} cy={73} rx={2.4} ry={2.4} fill={Fixed.goldDeep} />
        {/* coin stacks */}
        {[0, 1, 2, 3, 4].map((i) => coin(104, 116 - i * 7, `a${i}`))}
        {[0, 1, 2].map((i) => coin(78, 120 - i * 7, `b${i}`))}
      </Svg>
    </View>
  );
}
