/** Geometry for line charts (D-214): pure, so it is unit-tested without rendering. */
export type Pt = readonly [number, number];

/**
 * Places values evenly across `w` and scales them into `h` (y grows downward).
 * `zero` keeps 0 inside the range, so an area under the line starts at a real baseline;
 * without it the shape fills the height (a sparkline shows movement, not size).
 * A flat series sits on the middle line.
 */
export function placePoints(values: readonly number[], w: number, h: number, { top = 0, bottom = 0, zero = false, domain }: { top?: number; bottom?: number; zero?: boolean; domain?: readonly [number, number] } = {}): Pt[] {
  const n = values.length;
  if (n === 0) return [];
  // `domain` fixes the range, so a second line (a reference) shares the main line's scale.
  let lo = domain ? domain[0] : Math.min(...values);
  let hi = domain ? domain[1] : Math.max(...values);
  if (zero) {
    lo = Math.min(0, lo);
    hi = Math.max(0, hi);
  }
  const inner = Math.max(1, h - top - bottom);
  const y = (v: number) => (hi === lo ? top + inner / 2 : top + ((hi - v) / (hi - lo)) * inner);
  return values.map((v, i) => [n === 1 ? w / 2 : (i / (n - 1)) * w, y(v)] as const);
}

/** The y of the value 0 for the same placement (the area's floor). */
export function zeroLine(values: readonly number[], h: number, { top = 0, bottom = 0 }: { top?: number; bottom?: number } = {}): number {
  if (values.length === 0) return h - bottom;
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  return hi === lo ? top + (h - top - bottom) / 2 : top + (hi / (hi - lo)) * (h - top - bottom);
}

/**
 * A smooth curve through every point that never overshoots them (monotone cubic,
 * Fritsch–Carlson): the curve shows no dip or peak that is not in the data.
 */
export function smoothPath(pts: readonly Pt[]): string {
  const n = pts.length;
  if (n === 0) return '';
  const f = (v: number) => Math.round(v * 100) / 100;
  if (n === 1) return `M${f(pts[0][0])} ${f(pts[0][1])}`;
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(pts[i + 1][0] - pts[i][0]);
    m.push(dx[i] === 0 ? 0 : (pts[i + 1][1] - pts[i][1]) / dx[i]);
  }
  const t: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) t.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2);
  t.push(m[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / m[i];
    const b = t[i + 1] / m[i];
    const s = a * a + b * b;
    if (s > 9) {
      const k = 3 / Math.sqrt(s);
      t[i] = k * a * m[i];
      t[i + 1] = k * b * m[i];
    }
  }
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${f(pts[i][0] + h)} ${f(pts[i][1] + t[i] * h)} ${f(pts[i + 1][0] - h)} ${f(pts[i + 1][1] - t[i + 1] * h)} ${f(pts[i + 1][0])} ${f(pts[i + 1][1])}`;
  }
  return d;
}

/** The same curve closed down to `floor`, for the soft fill under it. */
export function areaPath(pts: readonly Pt[], floor: number): string {
  if (pts.length < 2) return '';
  const r = (v: number) => Math.round(v * 100) / 100;
  return `${smoothPath(pts)} L${r(pts[pts.length - 1][0])} ${r(floor)} L${r(pts[0][0])} ${r(floor)} Z`;
}

/** Which point a touch at `x` is nearest to (points evenly spaced across `w`). */
export const nearestIndex = (x: number, w: number, n: number) => (n <= 1 || w <= 0 ? 0 : Math.min(n - 1, Math.max(0, Math.round((x / w) * (n - 1)))));

/**
 * A trading-chart range: the data's low to high (plus any reference values) with a
 * little air above and below, so the line uses the height and its ends are never clipped.
 */
export function paddedDomain(values: readonly number[], extra: readonly number[] = [], air = 0.12): [number, number] {
  const all = [...values, ...extra];
  if (all.length === 0) return [0, 1];
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const span = hi - lo || Math.max(1, Math.abs(hi));
  return [lo - span * air, hi + span * air];
}

/**
 * D-217: the value axis — up to four round values inside the domain (steps of 1, 2 or 5 × 10ⁿ),
 * so the scale reads like a trading chart's without crowding a phone-sized plot.
 */
export function axisTicks([lo, hi]: readonly [number, number], want = 3): number[] {
  const span = hi - lo;
  if (!(span > 0) || !Number.isFinite(span)) return [];
  const raw = span / want;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((x) => x >= raw) ?? 10 * mag;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi && out.length < 4; v += step) out.push(v);
  return out;
}
