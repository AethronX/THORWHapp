/**
 * The glass look (D-072): the aurora canvas and frosted cards must keep every
 * piece of text as readable as on the plain canvas, and turn off entirely when
 * the system asks for reduced transparency.
 */
import { AccessibilityInfo } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';

import { Card } from '../src/ui/components';
import { Aurora, glassCard } from '../src/ui/glass';
import { composite, contrast, dark, GLASS, glassOf, light, type Palette, withAlpha } from '../src/ui/theme';

const mockUi: { p: Palette } = { p: light };
jest.mock('../src/ui/AppContext', () => ({
  useUi: () => ({ p: mockUi.p, rtl: true, s: {}, say: (x: string) => x, money: String, hidden: false, arabicDigits: false }),
  useAppState: () => ({}),
  useController: () => ({}),
}));

// Capture the system's "reduce transparency" listener before the first render subscribes to it.
let notifyReduce: ((on: boolean) => void) | undefined;
jest.spyOn(AccessibilityInfo, 'isReduceTransparencyEnabled').mockResolvedValue(false);
jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((event: string, fn: (on: boolean) => void) => {
  if (event === 'reduceTransparencyChanged') notifyReduce = fn;
  return { remove: () => {} };
}) as never);

const AA = 4.5;
const TEXT = ['onSurface', 'onSurfaceMuted', 'textSubtle', 'primary', 'positive', 'warning', 'negative', 'accentText'] as const;
const flat = (style: unknown) => Object.assign({}, ...[style].flat(Infinity as 1).filter(Boolean));

for (const [name, p] of [
  ['light', light],
  ['dark', dark],
] as const) {
  const g = glassOf(p);
  // Every point the canvas can take: plain, the bottom of its fall, and the centre of each orb (where it is strongest).
  const canvases = [p.background, g.canvasBottom, ...g.orbs.map((o) => composite(o.color, o.opacity, p.background)), ...g.orbs.map((o) => composite(o.color, o.opacity, g.canvasBottom))];

  describe(`${name}: text stays readable on the glass`, () => {
    test.each(TEXT)('%s on every point of the aurora >= 4.5:1', (k) => {
      for (const c of canvases) expect(contrast(p[k], c)).toBeGreaterThanOrEqual(AA);
    });

    test.each(TEXT)('%s on a glass card over every point of the aurora >= 4.5:1', (k) => {
      for (const c of canvases) expect(contrast(p[k], composite(g.fill.color, g.fill.alpha, c))).toBeGreaterThanOrEqual(AA);
    });

    test.each(['onSurface', 'onSurfaceMuted', 'primary', 'onPrimaryContainer'] as const)('%s on the tinted Next-step glass >= 4.5:1', (k) => {
      for (const c of canvases) expect(contrast(p[k], composite(p.primaryContainer, g.tintAlpha, c))).toBeGreaterThanOrEqual(AA);
    });

    test('the filled button still stands out on the tinted glass (>= 3:1)', () => {
      for (const c of canvases) expect(contrast(p.primary, composite(p.primaryContainer, g.tintAlpha, c))).toBeGreaterThanOrEqual(3);
    });

    test('the orbs stay soft: at its strongest each is a wash of colour, not a block', () => {
      for (const o of g.orbs) expect(contrast(composite(o.color, o.opacity, p.background), p.background)).toBeLessThanOrEqual(1.4);
    });
  });
}

test('composite and withAlpha do the arithmetic', () => {
  expect(composite('#FFFFFF', 0.5, '#000000')).toBe('#808080');
  expect(composite('#123456', 1, '#FFFFFF')).toBe('#123456');
  expect(withAlpha('#0F513F', 0.5)).toBe('rgba(15,81,63,0.5)');
});

test('a glass card is translucent with a brighter top rim; reduced transparency gives the opaque card back', () => {
  const glassy = glassCard(light, 'surface', false);
  expect(glassy.backgroundColor).toBe(withAlpha('#FFFFFF', GLASS.light.fill.alpha));
  expect(glassy.borderTopColor).toBe(GLASS.light.rimTop);
  expect(glassCard(light, 'surface', true).backgroundColor).toBe(light.surface);
  expect(glassCard(dark, 'tonal', true).backgroundColor).toBe(dark.primaryContainer);
  expect(glassCard(dark, 'tonal', false).backgroundColor).toBe(withAlpha(dark.primaryContainer, GLASS.dark.tintAlpha));
});

describe('components', () => {
  beforeEach(() => {
    mockUi.p = light;
  });

  test('Card draws glass by default', () => {
    render(
      <Card testID="card">
        <></>
      </Card>,
    );
    expect(flat(screen.getByTestId('card').props.style).backgroundColor).toBe(withAlpha('#FFFFFF', GLASS.light.fill.alpha));
  });

  test('the aurora is decoration: hidden from screen readers and never touchable', () => {
    render(<Aurora />);
    expect(screen.queryByTestId('aurora')).toBeNull();
    const a = screen.getByTestId('aurora', { includeHiddenElements: true });
    expect(a.props.pointerEvents).toBe('none');
    expect(a.props.accessibilityElementsHidden).toBe(true);
  });

  test('turning on Reduce Transparency switches every card back to opaque', async () => {
    render(
      <Card testID="card">
        <></>
      </Card>,
    );
    expect(notifyReduce).toBeDefined();
    await act(async () => notifyReduce!(true));
    expect(flat(screen.getByTestId('card').props.style).backgroundColor).toBe(light.surface);
    await act(async () => notifyReduce!(false));
    expect(flat(screen.getByTestId('card').props.style).backgroundColor).toBe(withAlpha('#FFFFFF', GLASS.light.fill.alpha));
  });
});
