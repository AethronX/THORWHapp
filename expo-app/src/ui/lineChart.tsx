/**
 * Line charts, drawn like a trading app's (D-214, D-215): a sparkline for a tile and a
 * full chart for a page. Smooth monotone curves (no invented peaks), a soft fill fading
 * to nothing, no grid. At rest the latest point breathes and the high and low are marked;
 * press and drag, and a crosshair follows the finger (a tick per point) while the page's
 * headline shows that point; let go and it returns to now. Time runs with the reading
 * direction (right to left in Arabic), like the week bars. A text equivalent is always given.
 */
import { useId, useState } from 'react';
import { Animated, PanResponder, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useUi } from './AppContext';
import { areaPath, axisTicks, nearestIndex, paddedDomain, placePoints, type Pt, smoothPath } from './chartPath';
import { Icon, Row, T } from './components';
import { haptic } from './feedback';
import { usePulse } from './motion';
import { Fin, Fonts, IconSize, richColors, Space, withAlpha } from './theme';

const flip = (pts: Pt[], w: number, rtl: boolean): Pt[] => (rtl ? pts.map(([x, y]) => [w - x, y] as const) : pts);

/** A small curve of how a figure moved, with a faint line at where it started; the figure itself is the text beside it. */
export function Sparkline({ values, color, height = 40, testID }: { values: readonly number[]; color: string; height?: number; testID?: string }) {
  const { rtl } = useUi();
  const [w, setW] = useState(0);
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const series = values.length === 1 ? [values[0], values[0]] : values;
  const domain = paddedDomain(series, [], 0.08);
  // Inset by the end dot's halo so the latest point is never cut by the tile's edge.
  const place = (v: readonly number[]) => (w > 0 ? flip(placePoints(v, w - 12, height, { top: 4, bottom: 2, domain }).map(([x, y]) => [x + 6, y] as const), w, rtl) : []);
  const pts = place(series);
  const base = place([series[0], series[0]]);
  const end = pts[pts.length - 1];
  return (
    <View testID={testID} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {pts.length >= 2 && (
        <Svg width={w} height={height}>
          <Defs>
            <LinearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.24} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {values.length >= 2 && <Line x1={0} x2={w} y1={base[0][1]} y2={base[0][1]} stroke={color} strokeOpacity={0.35} strokeWidth={1} strokeDasharray="1.5 3.5" />}
          <Path d={areaPath(pts, height)} fill={`url(#s${id})`} />
          <Path d={smoothPath(pts)} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={values.length < 2 ? 0.45 : 1} strokeDasharray={values.length < 2 ? '4 5' : undefined} />
          {values.length >= 2 && <Circle cx={end[0]} cy={end[1]} r={5.5} fill={color} fillOpacity={0.2} />}
          {values.length >= 2 && <Circle cx={end[0]} cy={end[1]} r={2.75} fill={color} />}
        </Svg>
      )}
    </View>
  );
}

const TOP = 34;
const BOTTOM = 26;
const PADX = 18;

/**
 * The page's chart. `active` is the point under the finger (null at rest); the page shows
 * its value in the headline. `reference` is a dashed line (an average, last month's pace).
 */
export function TrendChart({
  values,
  names,
  edges,
  color,
  active,
  onActive,
  format,
  label,
  reference,
  marks = true,
  height = 250,
  axis,
  testID,
}: {
  values: readonly number[];
  /** Spoken, and shown above the crosshair. */
  names: readonly string[];
  /** The first and last point's short labels, under the two ends. */
  edges: readonly [string, string];
  color: string;
  active: number | null;
  onActive: (i: number | null) => void;
  format: (v: number) => string;
  label: string;
  reference?: { values: readonly number[]; label: string } | null;
  /** Mark the high and the low at rest (not for a running total, whose low is just its start). */
  marks?: boolean;
  height?: number;
  /** D-217: a light value axis — gridlines at round values, labelled with this (short, no currency sign). */
  axis?: (v: number) => string;
  testID?: string;
}) {
  const { p, rtl } = useUi();
  const [w, setW] = useState(0);
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const pulse = usePulse();
  const n = values.length;
  const inner = Math.max(0, w - PADX * 2);
  const domain = paddedDomain(values, reference?.values ?? []);
  const place = (v: readonly number[]) => (w > 0 && v.length > 0 ? flip(placePoints(v, inner, height, { top: TOP, bottom: BOTTOM, domain }).map(([x, y]) => [x + PADX, y] as const), w, rtl) : []);
  const pts = place(values);
  const ticks = axis && n >= 2 && w > 0 ? axisTicks(domain).map((v) => ({ v, y: place([v, v])[0][1] })).filter((t) => t.y > TOP - 10 && t.y < height - BOTTOM + 4) : [];
  const ref = reference && reference.values.length === n && n >= 2 ? place(reference.values) : [];
  const sel = active === null ? null : Math.min(Math.max(0, active), n - 1);
  const at = sel === null ? null : pts[sel];
  const end = pts[n - 1];
  const hi = n >= 3 ? values.indexOf(Math.max(...values)) : -1;
  const lo = n >= 3 ? values.indexOf(Math.min(...values)) : -1;
  const showMarks = marks && sel === null && hi >= 0 && values[hi] !== values[lo];

  // A touch anywhere on the chart picks the nearest point; letting go returns to now.
  const pick = (x: number) => {
    if (inner <= 0 || n === 0) return;
    const col = nearestIndex(Math.min(inner, Math.max(0, x - PADX)), inner, n);
    const i = rtl ? n - 1 - col : col;
    if (i !== active) {
      haptic.tick();
      onActive(i);
    }
  };
  const pan = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => true,
    onPanResponderGrant: (e) => pick(e.nativeEvent.locationX),
    onPanResponderMove: (e) => pick(e.nativeEvent.locationX),
    onPanResponderRelease: () => onActive(null),
    onPanResponderTerminate: () => onActive(null),
  });

  // The part of the line after the finger is dimmed, as in a trading app: what came later is set aside.
  const pastClip = at ? (rtl ? { x: at[0], width: w - at[0] } : { x: 0, width: at[0] }) : null;
  const label10 = { fontSize: 10, lineHeight: 13 } as const;
  const clampX = (x: number, half: number) => Math.min(Math.max(0, x - half), Math.max(0, w - half * 2));
  const current = sel ?? n - 1;

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: n > 0 ? `${names[current]}: ${format(values[current])}` : '' }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onActive(Math.min(n - 1, Math.max(0, current + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ height }}
    >
      {pts.length > 0 && (
        <Svg width={w} height={height}>
          <Defs>
            <LinearGradient id={`a${id}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={p.dark ? 0.34 : 0.26} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </LinearGradient>
            {pastClip && (
              <ClipPath id={`c${id}`}>
                <Rect x={pastClip.x} y={0} width={pastClip.width} height={height} />
              </ClipPath>
            )}
          </Defs>
          {ticks.map((t) => (
            <Line key={t.v} x1={0} x2={w} y1={t.y} y2={t.y} stroke={p.outline} strokeWidth={Fin.axisStroke} />
          ))}
          {ref.length >= 2 && <Path d={smoothPath(ref)} stroke={p.onSurfaceMuted} strokeOpacity={0.55} strokeWidth={Fin.refStroke} strokeDasharray="2 5" strokeLinecap="round" fill="none" />}
          {pts.length >= 2 && (
            <>
              <G opacity={pastClip ? 0.3 : 1}>
                <Path d={areaPath(pts, height)} fill={`url(#a${id})`} />
                <Path d={smoothPath(pts)} stroke={color} strokeWidth={Fin.stroke} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </G>
              {pastClip && (
                <G clipPath={`url(#c${id})`}>
                  <Path d={areaPath(pts, height)} fill={`url(#a${id})`} />
                  <Path d={smoothPath(pts)} stroke={color} strokeWidth={Fin.stroke} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                </G>
              )}
            </>
          )}
          {at && <Line x1={at[0]} x2={at[0]} y1={TOP - 8} y2={height} stroke={p.onSurface} strokeOpacity={0.35} strokeWidth={1.25} />}
          {at && <Circle cx={at[0]} cy={at[1]} r={11} fill={withAlpha(color, 0.18)} />}
          {at && <Circle cx={at[0]} cy={at[1]} r={6} fill={color} stroke={p.surface} strokeWidth={2.5} />}
          {!at && end && (
            <>
              <Circle cx={end[0]} cy={end[1]} r={9} fill={withAlpha(color, 0.18)} />
              <Circle cx={end[0]} cy={end[1]} r={4.5} fill={color} stroke={p.surface} strokeWidth={2} />
            </>
          )}
        </Svg>
      )}
      {/*
        The latest point breathes. D-216: a plain view grows and fades on the native driver; animating the
        SVG circle's radius (D-215) raised an error on every frame on Android ("Error while updating property 'r'").
      */}
      {pts.length > 0 && !at && end && (
        <Animated.View
          pointerEvents="none"
          style={{ position: 'absolute', left: end[0] - 16, top: end[1] - 16, width: 32, height: 32, borderRadius: 16, backgroundColor: color, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }}
        />
      )}
      {/* D-217: the axis labels sit at the reading start (right in Arabic), away from the latest point. */}
      {ticks.map((t) => (
        // On a chip of the card's own surface, so the line passing under a label never cuts through its digits.
        <View key={t.v} pointerEvents="none" style={{ position: 'absolute', top: t.y - 7, [rtl ? 'right' : 'left']: 4, backgroundColor: richColors(p.dark).cardTop, borderRadius: 4, paddingHorizontal: 4 }}>
          <T variant="small" color={p.onSurfaceMuted} numberOfLines={1} style={label10}>
            {axis ? axis(t.v) : ''}
          </T>
        </View>
      ))}
      {/* At rest: the high and the low, written at their points. */}
      {showMarks && pts[hi] && (
        <View pointerEvents="none" style={{ position: 'absolute', top: Math.max(0, pts[hi][1] - 22), left: clampX(pts[hi][0], 50), width: 100, alignItems: 'center' }}>
          <Row gap={Space.xxs}>
            <Icon name="arrowUp" size={IconSize.xs} color={p.onSurfaceMuted} />
            <T variant="small" color={p.onSurfaceMuted} numberOfLines={1} style={[label10, { fontFamily: Fonts.bold, fontVariant: ['tabular-nums'] }]}>
              {format(values[hi])}
            </T>
          </Row>
        </View>
      )}
      {showMarks && pts[lo] && (
        <View pointerEvents="none" style={{ position: 'absolute', top: Math.min(height - 14, pts[lo][1] + 9), left: clampX(pts[lo][0], 50), width: 100, alignItems: 'center' }}>
          <Row gap={Space.xxs}>
            <Icon name="arrowDown" size={IconSize.xs} color={p.onSurfaceMuted} />
            <T variant="small" color={p.onSurfaceMuted} numberOfLines={1} style={[label10, { fontFamily: Fonts.bold, fontVariant: ['tabular-nums'] }]}>
              {format(values[lo])}
            </T>
          </Row>
        </View>
      )}
      {/* Under the finger: the point's name above the crosshair. */}
      {at && sel !== null && (
        <View pointerEvents="none" testID={testID ? `${testID}.cross` : undefined} style={{ position: 'absolute', top: 2, left: clampX(at[0], 70), width: 140, alignItems: 'center' }}>
          <T variant="small" color={p.onSurface} numberOfLines={1} style={{ fontFamily: Fonts.bold, fontSize: 12, lineHeight: 16 }}>
            {names[sel]}
          </T>
        </View>
      )}
      {ref.length >= 2 && reference && sel === null && (
        <View pointerEvents="none" style={{ position: 'absolute', top: Math.max(0, ref[0][1] - 17), [rtl ? 'right' : 'left']: ticks.length > 0 ? 44 : PADX - 4, maxWidth: 160, backgroundColor: richColors(p.dark).cardTop, borderRadius: 4, paddingHorizontal: 4 }}>
          <T variant="small" color={p.onSurfaceMuted} numberOfLines={1} style={label10}>
            {reference.label}
          </T>
        </View>
      )}
      {/* The two ends' labels, in the reading direction. */}
      {n >= 2 && (
        <View pointerEvents="none" style={{ position: 'absolute', bottom: 2, left: PADX, right: PADX, flexDirection: 'row', justifyContent: 'space-between' }}>
          <T variant="small" color={p.onSurfaceMuted} style={label10}>
            {edges[0]}
          </T>
          <T variant="small" color={p.onSurfaceMuted} style={label10}>
            {edges[1]}
          </T>
        </View>
      )}
      <View testID={testID ? `${testID}.touch` : undefined} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} {...pan.panHandlers} />
    </View>
  );
}
