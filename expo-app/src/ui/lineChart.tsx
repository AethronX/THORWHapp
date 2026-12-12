/**
 * Line charts (D-214): a sparkline for a tile and a full trend chart for a page.
 * Smooth monotone curves (no invented peaks), a soft fill fading to nothing,
 * one highlighted point with its value in a bubble, and a text equivalent for
 * screen readers. Time runs with the reading direction (right to left in Arabic),
 * like the week bars.
 */
import { useId, useState } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { useUi } from './AppContext';
import { areaPath, nearestIndex, placePoints, type Pt, smoothPath, zeroLine } from './chartPath';
import { T } from './components';
import { Fixed, Fonts, Radii, Space, withAlpha } from './theme';

const flip = (pts: Pt[], w: number, rtl: boolean): Pt[] => (rtl ? pts.map(([x, y]) => [w - x, y] as const) : pts);

/** A small curve of how a figure moved; decoration for the eye, the figure itself is the text beside it. */
export function Sparkline({ values, color, height = 40, testID }: { values: readonly number[]; color: string; height?: number; testID?: string }) {
  const { rtl } = useUi();
  const [w, setW] = useState(0);
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const pad = 3;
  // Inset by the end dot's radius so the latest point is never cut by the tile's edge.
  const pts = w > 0 ? flip(placePoints(values.length === 1 ? [values[0], values[0]] : values, w - 8, height, { top: pad + 2, bottom: pad }).map(([x, y]) => [x + 4, y] as const), w, rtl) : [];
  return (
    <View testID={testID} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {pts.length >= 2 && (
        <Svg width={w} height={height}>
          <Defs>
            <LinearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.22} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={areaPath(pts, height)} fill={`url(#s${id})`} />
          <Path d={smoothPath(pts)} stroke={color} strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={values.length < 2 ? 0.45 : 1} strokeDasharray={values.length < 2 ? '4 5' : undefined} />
          {values.length >= 2 && <Circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={3.5} fill={color} />}
        </Svg>
      )}
    </View>
  );
}

const TOP = 46;
const BOTTOM = 10;
const PADX = 14;
const AXIS = 26;

/**
 * The page's chart: drag or tap to move the highlight; the bubble names the value.
 * `labels` go under the axis (thinned when there are many); `names` are spoken.
 */
export function TrendChart({
  values,
  labels,
  names,
  color,
  selected,
  onSelect,
  format,
  label,
  height = 220,
  testID,
}: {
  values: readonly number[];
  labels: readonly string[];
  names: readonly string[];
  color: string;
  selected: number;
  onSelect: (i: number) => void;
  format: (v: number) => string;
  label: string;
  height?: number;
  testID?: string;
}) {
  const { p, rtl } = useUi();
  const [w, setW] = useState(0);
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const n = values.length;
  const sel = Math.min(Math.max(0, selected), Math.max(0, n - 1));
  const inner = Math.max(0, w - PADX * 2);
  const pts = w > 0 && n > 0 ? flip(placePoints(values, inner, height, { top: TOP, bottom: BOTTOM, zero: true }).map(([x, y]) => [x + PADX, y] as const), w, rtl) : [];
  const floor = zeroLine(values, height, { top: TOP, bottom: BOTTOM });
  const step = Math.max(1, Math.ceil(n / 6));
  const pick = (x: number) => {
    if (inner <= 0) return;
    const col = nearestIndex(Math.min(inner, Math.max(0, x - PADX)), inner, n);
    const i = rtl ? n - 1 - col : col;
    if (i !== sel) onSelect(i);
  };
  const pan = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 4 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderTerminationRequest: () => true,
    onPanResponderGrant: (e) => pick(e.nativeEvent.locationX),
    onPanResponderMove: (e) => pick(e.nativeEvent.locationX),
  });
  const at = pts[sel];
  const BW = 132;
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: n > 0 ? `${names[sel]}: ${format(values[sel])}` : '' }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onSelect(Math.min(n - 1, Math.max(0, sel + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
    >
      <View style={{ height }}>
        {pts.length > 0 && (
          <Svg width={w} height={height}>
            <Defs>
              <LinearGradient id={`a${id}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={p.dark ? 0.32 : 0.24} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {[0.5, 0].map((f) => (
              <Line key={f} x1={0} x2={w} y1={TOP + f * (height - TOP - BOTTOM)} y2={TOP + f * (height - TOP - BOTTOM)} stroke={p.outline} strokeWidth={1} strokeDasharray="3 6" />
            ))}
            <Line x1={0} x2={w} y1={floor} y2={floor} stroke={p.outline} strokeWidth={1} />
            {pts.length >= 2 && <Path d={areaPath(pts, floor)} fill={`url(#a${id})`} />}
            {pts.length >= 2 && <Path d={smoothPath(pts)} stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
            {at && <Line x1={at[0]} x2={at[0]} y1={at[1]} y2={floor} stroke={color} strokeOpacity={0.4} strokeWidth={1.5} strokeDasharray="4 4" />}
            {n <= 12 && pts.map(([x, y], i) => (i === sel ? null : <Circle key={i} cx={x} cy={y} r={3.5} fill={p.surface} stroke={color} strokeWidth={2} />))}
            {at && <Circle cx={at[0]} cy={at[1]} r={10} fill={withAlpha(color, 0.18)} />}
            {at && <Circle cx={at[0]} cy={at[1]} r={6} fill={color} stroke={p.surface} strokeWidth={2.5} />}
          </Svg>
        )}
        {at && (
          <View pointerEvents="none" testID={testID ? `${testID}.bubble` : undefined} style={{ position: 'absolute', top: Math.max(0, at[1] - 44), left: Math.min(Math.max(0, at[0] - BW / 2), Math.max(0, w - BW)), width: BW, alignItems: 'center' }}>
            <View style={{ backgroundColor: color, borderRadius: Radii.pill, paddingHorizontal: Space.md, paddingVertical: 4 }}>
              <T variant="small" color={p.dark ? p.background : Fixed.white} numberOfLines={1} style={{ fontFamily: Fonts.bold, fontVariant: ['tabular-nums'] }}>
                {format(values[sel])}
              </T>
            </View>
          </View>
        )}
        {/* The touch layer: its own box, so a touch's position is measured against the whole chart. */}
        <View testID={testID ? `${testID}.touch` : undefined} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} {...pan.panHandlers} />
      </View>
      <View style={{ height: AXIS }}>
        {pts.map(([x], i) =>
          i % step === 0 || i === n - 1 ? (
            <Pressable key={i} accessible={false} onPress={() => onSelect(i)} hitSlop={6} style={{ position: 'absolute', top: 6, left: x - 28, width: 56, alignItems: 'center' }}>
              <T variant="small" numberOfLines={1} color={i === sel ? color : p.onSurfaceMuted} style={{ fontSize: 11, lineHeight: 15, fontFamily: i === sel ? Fonts.bold : undefined }}>
                {labels[i]}
              </T>
            </Pressable>
          ) : null,
        )}
      </View>
    </View>
  );
}
