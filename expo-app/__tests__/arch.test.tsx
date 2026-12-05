/**
 * Home plan H2: the Omani-arch signature on the hero, the one-line Hijri header
 * and the direction-isolated Ask example.
 */
import { render, screen } from '@testing-library/react-native';

import { ARCH_OPACITY, ArchMotif, archPath, crownPath, splitCubic } from '../src/ui/ArchMotif';
import { bidiIsolate } from '../src/ui/format';
import { contrast, dark, light, type Palette } from '../src/ui/theme';

const mockUi: { p: Palette; rtl: boolean } = { p: light, rtl: true };
jest.mock('../src/ui/AppContext', () => ({
  useUi: () => ({ p: mockUi.p, rtl: mockUi.rtl, s: {}, say: (x: string) => x, money: String, hidden: false }),
  useAppState: () => ({}),
  useController: () => ({}),
}));

/** The x y pairs of a path (M and C points; the V legs carry a y only and are skipped). */
const points = (d: string) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
const xsOf = (d: string) => points(d).map(([x]) => x);
const ysOf = (d: string) => points(d).map(([, y]) => y);
const flat = (style: unknown) => Object.assign({}, ...[style].flat(Infinity as 1).filter(Boolean));

describe('the arch geometry', () => {
  test('splitting a curve keeps its ends and meets in one point', () => {
    const c = [
      [0, 230],
      [0, 114],
      [86, 42],
      [180, 0],
    ] as const;
    const [a, b] = splitCubic(c, 0.5);
    expect(a[0]).toEqual([0, 230]);
    expect(b[3]).toEqual([180, 0]);
    expect(a[3]).toEqual(b[0]);
  });

  test('the outline is symmetric: every x on one side has its mirror on the other', () => {
    const xs = xsOf(archPath());
    const mirrored = xs.map((x) => Math.round((360 - x) * 10) / 10);
    expect([...new Set(mirrored)].sort((x, y) => x - y)).toEqual([...new Set(xs)].sort((x, y) => x - y));
  });

  test('the outline starts and ends below any panel, so the legs run off the bottom edge', () => {
    const d = archPath();
    expect(d.startsWith('M0 1400')).toBe(true);
    expect(d.endsWith('V1400')).toBe(true);
  });

  test('the inner frame sits inside the outer one', () => {
    const outer = xsOf(archPath());
    const inner = xsOf(archPath(30));
    expect(Math.min(...inner)).toBeGreaterThan(Math.min(...outer));
    expect(Math.max(...inner)).toBeLessThan(Math.max(...outer));
    expect(Math.min(...ysOf(archPath(30)))).toBeGreaterThan(Math.min(...ysOf(archPath()))); // its point is lower too
  });

  test('the gold crown covers the point of the arch and stops above the spring line', () => {
    const ys = ysOf(crownPath());
    expect(Math.min(...ys)).toBe(0); // passes through the point
    expect(Math.max(...ys)).toBeLessThan(230);
  });
});

for (const [name, p] of [
  ['light', light],
  ['dark', dark],
] as const) {
  test(`${name}: the gold crown reads on the hero as a non-text line (>= 3:1)`, () => {
    expect(contrast(p.brandGold, p.hero)).toBeGreaterThanOrEqual(3);
  });
}

test('the outline stays quiet: well under the text it sits behind', () => {
  for (const o of [ARCH_OPACITY.light, ARCH_OPACITY.dark]) {
    expect(o.outer).toBeLessThanOrEqual(0.1);
    expect(o.inner).toBeLessThan(o.outer);
  }
});

describe('ArchMotif', () => {
  beforeEach(() => {
    mockUi.p = light;
    mockUi.rtl = true;
  });

  test('decoration: hidden from screen readers and never touchable', () => {
    render(<ArchMotif testID="arch" />);
    expect(screen.queryByTestId('arch')).toBeNull();
    const arch = screen.getByTestId('arch', { includeHiddenElements: true });
    expect(arch.props.accessibilityElementsHidden).toBe(true);
    expect(arch.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(arch.props.pointerEvents).toBe('none');
  });

  test('sits on the end side of the panel (native resolves end from the reading direction)', () => {
    render(<ArchMotif testID="arch" width={120} />);
    const style = flat(screen.getByTestId('arch', { includeHiddenElements: true }).props.style);
    expect(style).toMatchObject({ position: 'absolute', width: 120 });
    expect(style.end).toBeDefined();
  });

  test.each([
    ['light', light],
    ['dark', dark],
  ] as const)('%s: the crown is drawn in brand gold', (_n, p) => {
    mockUi.p = p;
    const { toJSON } = render(<ArchMotif testID="arch" />);
    expect(JSON.stringify(toJSON())).toContain(`"payload":${0xff000000 + parseInt(p.brandGold.slice(1), 16)}`);
  });
});

describe('Ask example: user text keeps its own direction', () => {
  test('wraps the text in first-strong isolate … pop directional isolate', () => {
    expect(bidiIsolate('قهوة')).toBe('⁨قهوة⁩');
    expect(`How much did I spend on ${bidiIsolate('قهوة')} this month?`).toContain('on ⁨قهوة⁩ this');
  });
});

// eslint-disable-next-line import/first
import { IconButton } from '../src/ui/components';

describe('the compact month arrows (the pill hugs its content)', () => {
  test('draw smaller but keep a 48 × 48 pt touch target', () => {
    render(<IconButton compact icon="back" label="Previous month" onPress={jest.fn()} testID="prev" />);
    const b = screen.getByTestId('prev');
    const style = flat(typeof b.props.style === 'function' ? b.props.style({ pressed: false }) : b.props.style);
    const slop = b.props.hitSlop;
    expect(style.width + slop.left + slop.right).toBe(48);
    expect(style.height + slop.top + slop.bottom).toBe(48);
    expect(style.width).toBeLessThan(48);
  });
});
