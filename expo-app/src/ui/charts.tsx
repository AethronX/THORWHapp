/**
 * Lightweight charts drawn with react-native-svg (bundled in Expo Go).
 * Rules (dataviz best practice + docs/DESIGN_SYSTEM.md):
 * - Every chart has a text equivalent (accessibilityLabel + visible legend
 *   with values) — colour is never the only carrier of meaning.
 * - Clear gaps between donut slices so adjacent colours never touch.
 * - Bars start at zero. The one exception to "no gradients": the donut's soft tube light (D-218, owner's
 *   reference), which never changes a slice's hue.
 */
import { useId, useState } from 'react';
import { Animated, I18nManager, PanResponder, Pressable, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Amount } from './amount';
import { useUi } from './AppContext';
import { T } from './components';
import { useCountUp, useDrawIn, useReducedMotion } from './motion';
import { Fixed, heatFill, heatText, Radii, Space } from './theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// -----------------------------------------------------------------------------
// Donut
// -----------------------------------------------------------------------------

/**
 * D-218: how much of the ring each slice gets. Slices keep their true share, except that one too small to
 * see is raised to `minLen` (a round bead) and the others shrink in proportion to make room. The exact
 * shares stay in the legend and the screen-reader label, so nothing is lost.
 */
export function ringLengths(values: number[], circumference: number, minLen: number): number[] {
  const total = values.reduce((a, v) => a + Math.max(0, v), 0);
  if (values.length === 0 || total <= 0) return [];
  if (values.length * minLen >= circumference) return values.map(() => circumference / values.length);
  const raised = new Set<number>();
  let out = values.map((v) => (Math.max(0, v) / total) * circumference);
  for (let pass = 0; pass < values.length; pass++) {
    const small = out.map((l, i) => (l < minLen && !raised.has(i) ? i : -1)).filter((i) => i >= 0);
    if (small.length === 0) break;
    small.forEach((i) => raised.add(i));
    const free = circumference - raised.size * minLen;
    const freeTotal = values.reduce((a, v, i) => (raised.has(i) ? a : a + Math.max(0, v)), 0);
    out = values.map((v, i) => (raised.has(i) ? minLen : freeTotal > 0 ? (Math.max(0, v) / freeTotal) * free : 0));
  }
  return out;
}

/**
 * D-218 (owner's reference): a thick ring of rounded segments with clear gaps between them, each lit like
 * a soft tube, and the total in the middle. A slice too small to draw as an arc becomes a round bead.
 */
export function Donut({
  slices,
  size = 200,
  thickness,
  label,
  caption,
  amount,
  testID,
  flat = false,
}: {
  slices: { value: number; color: string }[];
  /** D-228: plain segments — no tube light, square ends, thin gaps — so each slice shows its own colour at its true share. */
  flat?: boolean;
  size?: number;
  thickness?: number;
  /** Full text description for screen readers. */
  label: string;
  /** Small muted line in the middle (what the total is). */
  caption?: string;
  /** The total, already formatted with `money()`. */
  amount?: string;
  testID?: string;
}) {
  const { p } = useUi();
  const t = thickness ?? Math.round(size * 0.13);
  const r = (size - t) / 2;
  const c = 2 * Math.PI * r;
  const mid = size / 2;
  const parts = slices.filter((x) => x.value > 0);
  const gap = parts.length > 1 ? (flat ? 2 : Math.max(4, t * 0.42)) : 0;
  const lengths = parts.length > 1 ? ringLengths(parts.map((x) => x.value), c, flat ? gap + 3 : t + gap) : parts.map(() => c);
  // One id per ring so two rings on a screen never share a gradient.
  const id = `tube${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const inner = (r - t / 2) / mid;
  const draw = useDrawIn(700);
  const whole = parts.length === 1;
  const arcs = parts.map((x, i) => {
    const start = lengths.slice(0, i).reduce((a, l) => a + l, 0);
    // Round caps add t/2 at each end, so the dash is shorter by t (plus the gap); a tiny one is a bead.
    const cap = flat ? 0 : t;
    const dash = whole ? c : Math.max(0.1, lengths[i] - gap - cap);
    const offset = whole ? 0 : start + gap / 2 + cap / 2;
    return { key: i, color: x.color, dash, offset };
  });
  const ring = (stroke: string, key: string) =>
    arcs.map((a) => (
      <Circle
        key={`${key}${a.key}`}
        cx={mid}
        cy={mid}
        r={r}
        stroke={stroke === 'own' ? a.color : stroke}
        strokeWidth={t}
        fill="none"
        strokeDasharray={`${a.dash} ${c - a.dash}`}
        strokeDashoffset={-a.offset}
        strokeLinecap={whole || flat ? 'butt' : 'round'}
      />
    ));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} testID={testID} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute',
          opacity: draw,
          transform: [{ rotate: draw.interpolate({ inputRange: [0, 1], outputRange: ['-24deg', '0deg'] }) }, { scale: draw.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
        }}
      >
        <Svg width={size} height={size}>
          <Defs>
            {/* Across the band: a little darker at both edges and lighter just inside the middle, so each segment reads as raised. */}
            <RadialGradient id={`${id}a`} cx={mid} cy={mid} r={mid} fx={mid} fy={mid} gradientUnits="userSpaceOnUse">
              <Stop offset={inner} stopColor={Fixed.black} stopOpacity={p.dark ? 0.28 : 0.14} />
              <Stop offset={inner + (1 - inner) * 0.42} stopColor={Fixed.white} stopOpacity={p.dark ? 0.2 : 0.26} />
              <Stop offset={1} stopColor={Fixed.black} stopOpacity={p.dark ? 0.32 : 0.18} />
            </RadialGradient>
            {/* Light from above: the ring is turned -90°, so local +x points up on screen. */}
            <LinearGradient id={`${id}b`} x1={size} y1={mid} x2={0} y2={mid} gradientUnits="userSpaceOnUse">
              <Stop offset={0} stopColor={Fixed.white} stopOpacity={0.16} />
              <Stop offset={0.55} stopColor={Fixed.white} stopOpacity={0} />
              <Stop offset={1} stopColor={Fixed.black} stopOpacity={p.dark ? 0.18 : 0.1} />
            </LinearGradient>
          </Defs>
          <G rotation={-90} origin={`${mid}, ${mid}`}>
            {parts.length === 0 ? <Circle cx={mid} cy={mid} r={r} stroke={p.surfaceMuted} strokeWidth={t} fill="none" /> : null}
            {ring('own', 'c')}
            {flat ? null : ring(`url(#${id}a)`, 'a')}
            {flat ? null : ring(`url(#${id}b)`, 'b')}
          </G>
        </Svg>
      </Animated.View>
      {/* The label stays inside the hole — a large total shrinks (native) or wraps (web) instead of running over the ring. */}
      <View style={{ maxWidth: (r - t / 2) * 2 * 0.84, alignItems: 'center', gap: 2 }}>
        {caption ? (
          <T variant="small" muted center numberOfLines={1}>
            {caption}
          </T>
        ) : null}
        {amount ? <Amount text={amount} size={size >= 180 ? 'section' : 'row'} /> : null}
      </View>
    </View>
  );
}

// -----------------------------------------------------------------------------
// Score ring (0..100)
// -----------------------------------------------------------------------------

export function ScoreRing({ score, color, size = 112, label }: { score: number; color: string; size?: number; label: string }) {
  const { p } = useUi();
  const thickness = 10;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const len = (Math.min(100, Math.max(0, score)) / 100) * c;
  const draw = useDrawIn(900);
  const shown = useCountUp(score, 900);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={p.surfaceMuted} strokeWidth={thickness} fill="none" />
          {len > 0 && (
            <AnimatedCircle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={color}
              strokeWidth={thickness}
              fill="none"
              strokeDasharray={`${c} ${c}`}
              strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [c, c - len] })}
              strokeLinecap="round"
            />
          )}
        </G>
      </Svg>
      <T variant="headline" center>
        {String(shown)}
      </T>
    </View>
  );
}

/** Progress as a ring with the percentage inside (goals). */
export function ProgressRing({ value, color, size = 64, text, label }: { value: number; color: string; size?: number; text: string; label: string }) {
  const { p } = useUi();
  const thickness = 6;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const len = Math.min(1, Math.max(0, value)) * c;
  const draw = useDrawIn(800);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={p.surfaceMuted} strokeWidth={thickness} fill="none" />
          {len > 0 && (
            <AnimatedCircle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={color}
              strokeWidth={thickness}
              fill="none"
              strokeDasharray={`${c} ${c}`}
              strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [c, c - len] })}
              strokeLinecap="round"
            />
          )}
        </G>
      </Svg>
      <T variant="label" center>
        {text}
      </T>
    </View>
  );
}

// -----------------------------------------------------------------------------
// Grouped bars: income vs expenses per month
// -----------------------------------------------------------------------------

export function PairedBars({
  data,
  colorA,
  colorB,
  height = 140,
  label,
  testID,
}: {
  /** Oldest first. In RTL the chart reads right-to-left like the text. */
  data: { label: string; a: number; b: number; highlight?: boolean }[];
  colorA: string;
  colorB: string;
  height?: number;
  label: string;
  testID?: string;
}) {
  const { p, rtl } = useUi();
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b]));
  const barW = 10;
  const groupGap = 4;
  const ordered = rtl ? [...data].reverse() : data;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} testID={testID} style={{ gap: Space.xs }}>
      <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        {ordered.map((d, i) => (
          <View key={i} style={{ alignItems: 'center', flex: 1 }}>
            <Svg width={barW * 2 + groupGap} height={height}>
              <Line x1={0} x2={barW * 2 + groupGap} y1={height - 0.5} y2={height - 0.5} stroke={p.outline} strokeWidth={1} />
              <Rect x={0} y={height - (d.a / max) * height} width={barW} height={(d.a / max) * height} rx={3} fill={colorA} opacity={d.highlight ? 1 : 0.55} />
              <Rect x={barW + groupGap} y={height - (d.b / max) * height} width={barW} height={(d.b / max) * height} rx={3} fill={colorB} opacity={d.highlight ? 1 : 0.55} />
            </Svg>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {ordered.map((d, i) => (
          <View key={i} style={{ flex: 1 }}>
            <T variant="small" muted={!d.highlight} center>
              {d.label}
            </T>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Legend row: swatch + label + value (+ optional share bar). */
export function LegendRow({ color, label, value, share }: { color: string; label: string; value: string; share?: number }) {
  const { p } = useUi();
  return (
    <View style={{ gap: Space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Space.sm }}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
        <View style={{ flex: 1 }}>
          <T>{label}</T>
        </View>
        <T variant="amount">{value}</T>
      </View>
      {share != null && (
        <View style={{ height: 4, borderRadius: Radii.pill, backgroundColor: p.surfaceMuted, overflow: 'hidden' }}>
          <View style={{ width: `${Math.round(share * 100)}%`, height: 4, backgroundColor: color }} />
        </View>
      )}
    </View>
  );
}

// -----------------------------------------------------------------------------
// Spending calendar (heat map)
// -----------------------------------------------------------------------------

/**
 * Month grid, week starting Sunday (the Gulf work week), five intensity steps
 * by share of the month's biggest day. Future days are blank, no-spend days
 * get a small dot. One text summary for screen readers.
 */
export function SpendCalendar({
  totals,
  firstWeekday,
  todayDay,
  weekdayLabels,
  label,
  testID,
}: {
  /** Spending per day (index 0 = day 1). */
  totals: number[];
  /** Weekday of day 1 (0 = Sunday). */
  firstWeekday: number;
  /** Days after this are in the future (null = whole month is past). */
  todayDay: number | null;
  weekdayLabels: string[];
  label: string;
  testID?: string;
}) {
  const { p } = useUi();
  const max = Math.max(1, ...totals);
  const cells: (number | null)[] = [...Array(firstWeekday).fill(null), ...totals.map((_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const level = (v: number) => (v <= 0 ? 0 : v / max > 0.75 ? 4 : v / max > 0.45 ? 3 : v / max > 0.2 ? 2 : 1);
  const fills = [0, 1, 2, 3, 4].map((lv) => heatFill(p, lv));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} testID={testID} style={{ gap: Space.xs }}>
      <View style={{ flexDirection: 'row', gap: Space.xs }}>
        {weekdayLabels.map((w, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center' }}>
            <T variant="small" muted center>
              {w}
            </T>
          </View>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={{ flexDirection: 'row', gap: Space.xs }}>
          {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
            if (d == null) return <View key={i} style={{ flex: 1, aspectRatio: 1 }} />;
            const future = todayDay != null && d > todayDay;
            const lv = future ? 0 : level(totals[d - 1]);
            return (
              <View
                key={i}
                style={{
                  flex: 1,
                  aspectRatio: 1,
                  borderRadius: Radii.sm,
                  backgroundColor: fills[lv],
                  borderWidth: lv === 0 ? 1 : 0,
                  borderColor: future ? 'transparent' : p.outline,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <T variant="small" center color={future ? p.textSubtle : heatText(p, lv)}>
                  {String(d)}
                </T>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** Small legend: less → more. */
export function HeatLegend({ less, more }: { less: string; more: string }) {
  const { p } = useUi();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: Space.xs, justifyContent: 'center' }}>
      <T variant="small" muted>
        {less}
      </T>
      {[1, 2, 3, 4].map((lv) => (
        <View key={lv} style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: heatFill(p, lv) }} />
      ))}
      <T variant="small" muted>
        {more}
      </T>
    </View>
  );
}

// -----------------------------------------------------------------------------
// Week bars (interactive): tap a day to see its total and number of entries
// -----------------------------------------------------------------------------

export function WeekBars({
  days,
  selected,
  onSelect,
  dayLabel,
  dayName,
  testID,
  barHeight = 96,
  avgLabel,
}: {
  days: { totalMinor: number; count: number }[];
  selected: number;
  onSelect: (i: number) => void;
  /** Short label under each bar (e.g. «ح»). */
  dayLabel: (i: number) => string;
  /** Full spoken label for screen readers. */
  dayName: (i: number) => string;
  testID?: string;
  /** Tallest bar, in points. The home week strip uses 56 (home plan H5). */
  barHeight?: number;
  /** Caption for the dashed average line; omit to hide the line. */
  avgLabel?: string;
}) {
  const { p } = useUi();
  const reduced = useReducedMotion();
  const grow = useDrawIn(600);
  const [width, setWidth] = useState(0);
  const max = Math.max(1, ...days.map((d) => d.totalMinor));
  const H = barHeight;
  const LABEL = 28;
  const n = days.length;
  const today = n - 1;
  const total = days.reduce((a, d) => a + d.totalMinor, 0);
  const avgY = total > 0 ? (total / n / max) * H : -1;
  // Scrub: drag a finger across the chart and the selection follows it, with a tick per day.
  // Built per render (React Compiler forbids refs in render); the handlers read live props.
  const pick = (x: number) => {
    if (width <= 0) return;
    const col = Math.min(n - 1, Math.max(0, Math.floor((x / width) * n)));
    const i = I18nManager.isRTL ? n - 1 - col : col;
    if (i !== selected) onSelect(i);
  };
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => pick(e.nativeEvent.locationX),
    onPanResponderMove: (e) => pick(e.nativeEvent.locationX),
  });
  return (
    <View
      testID={testID}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      {...pan.panHandlers}
      style={{ position: 'relative' }}
    >
      {avgY >= 0 ? (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, right: 0, bottom: LABEL + avgY, zIndex: 1, flexDirection: 'row', alignItems: 'center', gap: Space.xs }}
        >
          <View style={{ flex: 1, borderTopWidth: 1, borderStyle: 'dashed', borderColor: p.borderStrong }} />
          {avgLabel ? (
            <T variant="small" color={p.onSurfaceMuted}>
              {avgLabel}
            </T>
          ) : null}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: Space.xs }}>
        {days.map((d, i) => {
          // A day with no spending is a dot, not a stub of a bar: "nothing" should look like nothing.
          const zero = d.totalMinor === 0;
          const h = zero ? 6 : Math.max(8, (d.totalMinor / max) * H);
          const on = i === selected;
          return (
            <Pressable
              key={i}
              testID={`week.bar.${i}`}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={dayName(i)}
              onPress={() => onSelect(i)}
              style={{ flex: 1, alignItems: 'center' }}
            >
              <View style={{ height: H, width: '100%', justifyContent: 'flex-end', alignItems: 'center' }}>
                <Animated.View
                  style={{
                    width: zero ? 6 : '72%',
                    maxWidth: 30,
                    height: zero ? h : reduced ? h : grow.interpolate({ inputRange: [0, 1], outputRange: [2, h] }),
                    borderRadius: zero ? 3 : Radii.sm,
                    backgroundColor: on ? p.primary : zero ? p.borderStrong : p.progress,
                    opacity: on || zero ? 1 : 0.5,
                  }}
                />
              </View>
              <View style={{ height: LABEL, justifyContent: 'flex-start', alignItems: 'center' }}>
                <T variant="small" center color={on ? p.primary : i === today ? p.onSurface : p.onSurfaceMuted}>
                  {dayLabel(i)}
                </T>
                {i === today ? (
                  <View style={{ position: 'absolute', bottom: 0, width: 4, height: 4, borderRadius: 2, backgroundColor: on ? p.primary : p.onSurfaceMuted }} />
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
