/**
 * D-221: glass everywhere. Cards are translucent panes over a coloured aurora, so text must stay readable on the
 * worst case — every aurora blob stacked at full strength under the pane — in both themes. When the phone asks
 * to reduce transparency the cards go solid and the aurora disappears.
 */
import { render, screen } from '@testing-library/react-native';

import { Card, Screen } from '../src/ui/components';
import { glassCard } from '../src/ui/glass';
import { composite, contrast, dark, glassTokens, light, type Palette, withAlpha } from '../src/ui/theme';

const mockUi: { p: Palette } = { p: light };
jest.mock('../src/ui/AppContext', () => ({
  useUi: () => ({ p: mockUi.p, rtl: true, s: {}, say: (x: string) => x, money: String, hidden: false, arabicDigits: false }),
  useAppState: () => ({}),
  useController: () => ({}),
}));

const AA = 4.5;
const TEXT = ['onSurface', 'onSurfaceMuted', 'textSubtle', 'primary', 'positive', 'warning', 'negative', 'accentText'] as const;
const flat = (style: unknown) => Object.assign({}, ...[style].flat(Infinity as 1).filter(Boolean));

/** The canvas where every aurora blob peaks at once — darker or more coloured than any real spot on screen. */
const worstCanvas = (p: Palette) => glassTokens(p.dark).aurora.reduce((under, b) => composite(b.color, b.alpha, under), p.background);
const paneOver = (p: Palette, under: string) => {
  const g = glassTokens(p.dark);
  return composite(g.pane, g.paneAlpha, under);
};

for (const [name, p] of [
  ['light', light],
  ['dark', dark],
] as const) {
  describe(`${name}: text on glass`, () => {
    test.each(TEXT)('%s on a pane over the plain canvas >= 4.5:1', (k) => {
      expect(contrast(p[k], paneOver(p, p.background))).toBeGreaterThanOrEqual(AA);
    });
    test.each(TEXT)('%s on a pane over the strongest aurora >= 4.5:1', (k) => {
      expect(contrast(p[k], paneOver(p, worstCanvas(p)))).toBeGreaterThanOrEqual(AA);
    });
    test.each(['onSurface', 'onSurfaceMuted'] as const)('%s straight on the strongest aurora >= 4.5:1', (k) => {
      expect(contrast(p[k], worstCanvas(p))).toBeGreaterThanOrEqual(AA);
    });
    test.each(TEXT)('%s on the solid fallback card >= 4.5:1', (k) => {
      expect(contrast(p[k], p.surface)).toBeGreaterThanOrEqual(AA);
    });
    test.each(['onSurface', 'onSurfaceMuted', 'primary', 'onPrimaryContainer'] as const)('%s on the tonal card >= 4.5:1', (k) => {
      expect(contrast(p[k], p.primaryContainer)).toBeGreaterThanOrEqual(AA);
    });
  });
}

test('composite and withAlpha do the arithmetic', () => {
  expect(composite('#FFFFFF', 0.5, '#000000')).toBe('#808080');
  expect(composite('#123456', 1, '#FFFFFF')).toBe('#123456');
  expect(withAlpha('#0F513F', 0.5)).toBe('rgba(15,81,63,0.5)');
});

test('a card is a translucent pane with a rim; reduce transparency makes it solid', () => {
  for (const p of [light, dark]) {
    const g = glassCard(p, 'surface');
    expect(String(g.backgroundColor)).toMatch(/^rgba\(/);
    expect(g.borderTopColor).toBeDefined();
    expect(glassCard(p, 'surface', true).backgroundColor).toBe(p.surface);
    expect(glassCard(p, 'tonal').backgroundColor).toBe(p.primaryContainer);
  }
});

describe('components', () => {
  test('Card is a glass pane', () => {
    mockUi.p = light;
    render(
      <Card testID="card">
        <></>
      </Card>,
    );
    expect(String(flat(screen.getByTestId('card').props.style).backgroundColor)).toMatch(/^rgba\(/);
  });

  test('screens draw the aurora behind the content', () => {
    mockUi.p = light;
    render(
      <Screen testID="screen">
        <></>
      </Screen>,
    );
    expect(screen.getByTestId('aurora', { includeHiddenElements: true })).toBeTruthy();
  });
});
