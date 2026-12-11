import { Platform, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useUi } from './AppContext';
import { Space } from './theme';

/**
 * The Omani arch: the original app icon's shape (D-025; the icon is a money
 * bag since D-195) kept as the
 * hero's signature (home plan H2, issue I6). It replaces the generic rings.
 *
 * - A quiet outline of the arch with a recessed inner frame, in `onHero` at a
 *   low, per-theme opacity. Its legs run past the bottom edge of the panel.
 * - The gold edge: the old floating gold rule becomes the arch's pointed crown, in
 *   `brandGold` (4.4:1 on the light hero, 5.7:1 on the dark one; a non-text
 *   line needs 3:1).
 *
 * Decoration only: hidden from screen readers and never touchable. The arch is
 * symmetric, so it is not mirrored in RTL; only its side of the panel follows
 * the reading direction (the end side, away from the headline number).
 */

/** The icon's arch, moved to the origin: 360 wide, crown at y 0, spring line at y 230. */
const W = 360;
const SPRING = 230;
/** Legs run well past any panel height; the panel clips them. */
const LEG = 1400;

type Pt = readonly [number, number];
type Cubic = readonly [Pt, Pt, Pt, Pt];

const START: Cubic = [
  [0, SPRING],
  [0, 114],
  [86, 42],
  [180, 0],
];
const END: Cubic = [
  [180, 0],
  [274, 42],
  [360, 114],
  [360, SPRING],
];

const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Splits a cubic Bézier at `t` (de Casteljau); returns the part before and the part after. */
export function splitCubic(c: Cubic, t: number): [Cubic, Cubic] {
  const [p0, p1, p2, p3] = c;
  const a = lerp(p0, p1, t);
  const b = lerp(p1, p2, t);
  const d = lerp(p2, p3, t);
  const e = lerp(a, b, t);
  const f = lerp(b, d, t);
  const m = lerp(e, f, t);
  return [
    [p0, a, e, m],
    [m, f, d, p3],
  ];
}

const n = (v: number) => Math.round(v * 10) / 10;
const pt = (p: Pt) => `${n(p[0])} ${n(p[1])}`;
const curve = (c: Cubic) => `C${pt(c[1])} ${pt(c[2])} ${pt(c[3])}`;

/** The outline: up the start leg, over the crown, down the end leg. `inset` draws the inner frame. */
export function archPath(inset = 0): string {
  const k = (W - 2 * inset) / W;
  const map = (p: Pt): Pt => [inset + p[0] * k, inset * 1.6 + p[1] * k];
  const s = START.map(map) as unknown as Cubic;
  const e = END.map(map) as unknown as Cubic;
  return `M${pt([s[0][0], LEG])} V${n(s[0][1])} ${curve(s)} ${curve(e)} V${LEG}`;
}

/** The gold crown: the top of the arch on both sides of its point. `share` is how much of each curve it covers. */
export function crownPath(share = 0.3): string {
  const [, startTop] = splitCubic(START, 1 - share);
  const [endTop] = splitCubic(END, share);
  return `M${pt(startTop[0])} ${curve(startTop)} ${curve(endTop)}`;
}

/** Outline opacity per theme: the dark hero is deeper, so white reads stronger there. */
export const ARCH_OPACITY = { light: { outer: 0.09, inner: 0.055 }, dark: { outer: 0.075, inner: 0.045 } } as const;

const OUTER = archPath();
const INNER = archPath(30);
const CROWN = crownPath();

/**
 * `inset` is the distance from the panel's end edge. The home hero sets it so the
 * gold crown clears the eye (hide amounts) button in that corner.
 */
export function ArchMotif({ width = 156, top = Space.xl, inset = Space.lg, testID = 'archMotif' }: { width?: number; top?: number; inset?: number; testID?: string }) {
  const { p, rtl } = useUi();
  const k = width / W;
  const o = p.dark ? ARCH_OPACITY.dark : ARCH_OPACITY.light;
  // Strokes are set in screen points, whatever the width.
  const px = (v: number) => v / k;
  // react-native-web maps start/end to physical sides; native resolves them from `direction`.
  const side = Platform.OS === 'web' ? (rtl ? { left: inset } : { right: inset }) : { end: inset };
  return (
    <View
      testID={testID}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', top, width, height: LEG * k, ...side }}
    >
      <Svg width={width} height={LEG * k} viewBox={`-${px(2)} -${px(2)} ${W + px(4)} ${LEG}`}>
        <Path d={OUTER} fill="none" stroke={p.onHero} strokeOpacity={o.outer} strokeWidth={px(2.5)} />
        <Path d={INNER} fill="none" stroke={p.onHero} strokeOpacity={o.inner} strokeWidth={px(1.5)} />
        <Path testID={`${testID}.crown`} d={CROWN} fill="none" stroke={p.brandGold} strokeWidth={px(1.75)} strokeLinecap="round" />
      </Svg>
    </View>
  );
}
