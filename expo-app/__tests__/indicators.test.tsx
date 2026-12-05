/**
 * Home plan H1 foundations: the `surfaceTonal` layer, the one ProgressBar and
 * the four-tone IconChip. Contrast rules first, then the components.
 */
import { render, screen } from '@testing-library/react-native';

import { chipColors, type ChipTone, IconChip, LabeledProgress, ProgressBar } from '../src/ui/components';
import { contrast, dark, light, type Palette } from '../src/ui/theme';

const mockUi: { p: Palette } = { p: light };
jest.mock('../src/ui/AppContext', () => ({
  useUi: () => ({ p: mockUi.p, rtl: true, s: { listSep: '، ' }, say: (x: string) => x, money: String, hidden: false }),
  useAppState: () => ({}),
  useController: () => ({}),
}));

const AA_TEXT = 4.5;
const AA_UI = 3;
const TONES: ChipTone[] = ['brand', 'positive', 'warning', 'neutral'];

for (const [name, p] of [
  ['light', light],
  ['dark', dark],
] as const) {
  describe(`${name}: surfaceTonal and the indicators`, () => {
    test.each([
      ['onSurface', p.onSurface],
      ['onSurfaceMuted', p.onSurfaceMuted],
      ['textSubtle', p.textSubtle],
      ['primary', p.primary],
      ['positive', p.positive],
      ['warning', p.warning],
      ['negative', p.negative],
    ])('text %s on surfaceTonal >= 4.5:1', (_n, fg) => {
      expect(contrast(fg, p.surfaceTonal)).toBeGreaterThanOrEqual(AA_TEXT);
    });

    test.each([
      ['progress', p.progress],
      ['near the limit', p.cautionBar],
      ['over the limit', p.dangerBar],
      ['primary (quiz)', p.primary],
    ])('bar fill %s on its surfaceTonal track >= 3:1', (_n, fill) => {
      expect(contrast(fill, p.surfaceTonal)).toBeGreaterThanOrEqual(AA_UI);
    });

    test.each(TONES)('icon chip "%s": icon on its circle >= 3:1', (tone) => {
      const c = chipColors(p, tone);
      expect(contrast(c.fg, c.bg)).toBeGreaterThanOrEqual(AA_UI);
    });

    test('the four chip tones are four different looks', () => {
      const looks = new Set(TONES.map((t) => JSON.stringify(chipColors(p, t))));
      expect(looks.size).toBe(4);
    });
  });
}

// H3: the Next-step card is a filled tonal panel (primaryContainer) instead of a
// white card with a green line. Everything drawn on it must still read.
for (const [name, p] of [
  ['light', light],
  ['dark', dark],
] as const) {
  describe(`${name}: the tonal Next-step card`, () => {
    test.each([
      ['title (onSurface)', p.onSurface],
      ['secondary text (onSurfaceMuted)', p.onSurfaceMuted],
      ['links and labels (primary)', p.primary],
      ['onPrimaryContainer', p.onPrimaryContainer],
    ])('text %s on primaryContainer >= 4.5:1', (_n, fg) => {
      expect(contrast(fg, p.primaryContainer)).toBeGreaterThanOrEqual(AA_TEXT);
    });

    test('the filled action button stands out from the panel (>= 3:1)', () => {
      expect(contrast(p.primary, p.primaryContainer)).toBeGreaterThanOrEqual(AA_UI);
    });

    test('the panel is told apart from the canvas', () => {
      expect(contrast(p.primaryContainer, p.background)).toBeGreaterThan(1.05);
    });
  });
}

test('dark (H6): a card is a tonal step above the canvas, and the layers keep their order', () => {
  const lum = (c: string) => contrast(c, '#000000');
  expect(contrast(dark.surface, dark.background)).toBeGreaterThanOrEqual(1.12);
  expect(lum(dark.background)).toBeLessThan(lum(dark.surface));
  expect(lum(dark.surface)).toBeLessThan(lum(dark.surfaceMuted));
  expect(lum(dark.surfaceMuted)).toBeLessThan(lum(dark.surfaceTonal));
});

test('light screens keep their look: surfaceTonal equals the old track colour', () => {
  expect(light.surfaceTonal).toBe(light.surfaceMuted);
});

test('dark: a track now shows on a card and on the canvas (it was 1.1:1 on a card)', () => {
  expect(contrast(dark.surfaceMuted, dark.surface)).toBeLessThan(1.15); // the old track
  expect(contrast(dark.surfaceTonal, dark.surface)).toBeGreaterThanOrEqual(1.25);
  expect(contrast(dark.surfaceTonal, dark.background)).toBeGreaterThanOrEqual(1.25);
});

// -- components ---------------------------------------------------------------

const fill = (id = 'bar') => screen.getByTestId(`${id}.fill`, { includeHiddenElements: true });
const flat = (style: unknown) => Object.assign({}, ...[style].flat(Infinity as 1).filter(Boolean));

describe('ProgressBar', () => {
  beforeEach(() => {
    mockUi.p = light;
  });

  test.each([
    [0.456, '46%'],
    [-0.2, '0%'],
    [1.7, '100%'],
    [Number.NaN, '0%'],
    [Infinity, '0%'],
  ])('value %p fills %s', (value, width) => {
    render(<ProgressBar value={value} testID="bar" />);
    expect(flat(fill().props.style).width).toBe(width);
  });

  test.each([
    ['progress', light.progress],
    ['caution', light.cautionBar],
    ['danger', light.dangerBar],
    ['primary', light.primary],
    ['onHero', light.heroAccent],
  ] as const)('tone %s fills with its token', (tone, colour) => {
    render(<ProgressBar value={0.5} tone={tone} testID="bar" />);
    expect(flat(fill().props.style).backgroundColor).toBe(colour);
  });

  test('a rounded fill on the surfaceTonal track; on the hero, no track colour of its own', () => {
    const { rerender } = render(<ProgressBar value={0.5} testID="bar" />);
    const track = () => screen.getByTestId('bar', { includeHiddenElements: true });
    expect(flat(track().props.style).backgroundColor).toBe(light.surfaceTonal);
    expect(flat(fill().props.style).borderRadius).toBeGreaterThan(100);
    rerender(<ProgressBar value={0.5} tone="onHero" testID="bar" />);
    expect(flat(track().props.style).backgroundColor).toBeUndefined();
  });

  test('dark mode uses the dark track', () => {
    mockUi.p = dark;
    render(<ProgressBar value={0.5} testID="bar" />);
    expect(flat(screen.getByTestId('bar', { includeHiddenElements: true }).props.style).backgroundColor).toBe(dark.surfaceTonal);
  });

  test('decoration by default: hidden from screen readers', () => {
    render(<ProgressBar value={0.5} testID="bar" />);
    expect(screen.queryByTestId('bar')).toBeNull();
    expect(screen.getByTestId('bar', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true);
  });

  test('with a label: announced as a progress bar with its percentage', () => {
    render(<ProgressBar value={0.25} label="Saved" testID="bar" />);
    const bar = screen.getByRole('progressbar');
    expect(bar.props.accessibilityLabel).toBe('Saved');
    expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 25 });
  });
});

describe('LabeledProgress keeps its budget thresholds', () => {
  test.each([
    [0.79, light.progress],
    [0.8, light.cautionBar],
    [1, light.cautionBar],
    [1.01, light.dangerBar],
  ])('budget at %p of the limit → %s', (value, colour) => {
    mockUi.p = light;
    const { toJSON } = render(<LabeledProgress value={value} label="Food" budget />);
    expect(JSON.stringify(toJSON())).toContain(`"backgroundColor":"${colour}"`);
  });

  test('not a budget: always the progress colour, even past 100%', () => {
    const { toJSON } = render(<LabeledProgress value={1.4} label="Done" />);
    const json = JSON.stringify(toJSON());
    expect(json).toContain(light.progress);
    expect(json).not.toContain(light.dangerBar);
  });
});

describe('IconChip', () => {
  test.each(TONES)('tone %s paints its circle and icon from chipColors', (tone) => {
    mockUi.p = light;
    const { toJSON } = render(<IconChip icon="calendar" tone={tone} testID="chip" />);
    const chip = screen.getByTestId('chip', { includeHiddenElements: true });
    const c = chipColors(light, tone);
    expect(flat(chip.props.style).backgroundColor).toBe(c.bg);
    // react-native-svg encodes the icon colour as an opaque ARGB integer.
    expect(JSON.stringify(toJSON())).toContain(`"payload":${0xff000000 + parseInt(c.fg.slice(1), 16)}`);
  });

  test('decorative: hidden from screen readers; 40 pt by default', () => {
    render(<IconChip icon="calendar" testID="chip" />);
    expect(screen.queryByTestId('chip')).toBeNull();
    const chip = screen.getByTestId('chip', { includeHiddenElements: true });
    expect(flat(chip.props.style)).toMatchObject({ width: 40, height: 40, borderRadius: 20 });
  });
});
