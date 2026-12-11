/**
 * D-210: content surfaces are opaque. Glass lives only in the bottom navigation bar, so every card colour must
 * keep text readable on its own solid fill, in both themes, and no transparency setting may change a card.
 */
import { render, screen } from '@testing-library/react-native';

import { Card, Screen } from '../src/ui/components';
import { glassCard } from '../src/ui/glass';
import { composite, contrast, dark, light, type Palette, withAlpha } from '../src/ui/theme';

const mockUi: { p: Palette } = { p: light };
jest.mock('../src/ui/AppContext', () => ({
  useUi: () => ({ p: mockUi.p, rtl: true, s: {}, say: (x: string) => x, money: String, hidden: false, arabicDigits: false }),
  useAppState: () => ({}),
  useController: () => ({}),
}));

const AA = 4.5;
const TEXT = ['onSurface', 'onSurfaceMuted', 'textSubtle', 'primary', 'positive', 'warning', 'negative', 'accentText'] as const;
const flat = (style: unknown) => Object.assign({}, ...[style].flat(Infinity as 1).filter(Boolean));

for (const [name, p] of [
  ['light', light],
  ['dark', dark],
] as const) {
  describe(`${name}: text on opaque surfaces`, () => {
    test.each(TEXT)('%s on a card >= 4.5:1', (k) => {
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

test('a card is a solid colour, in both themes and both variants', () => {
  for (const p of [light, dark]) {
    expect(glassCard(p, 'surface').backgroundColor).toBe(p.surface);
    expect(glassCard(p, 'tonal').backgroundColor).toBe(p.primaryContainer);
    for (const v of ['surface', 'tonal'] as const) expect(String(glassCard(p, v).backgroundColor)).toMatch(/^#[0-9A-Fa-f]{6}$/);
  }
});

describe('components', () => {
  test('Card is opaque and has no sheen layer', () => {
    mockUi.p = light;
    render(
      <Card testID="card">
        <></>
      </Card>,
    );
    expect(flat(screen.getByTestId('card').props.style).backgroundColor).toBe(light.surface);
  });

  test('screens sit on the plain canvas: no colour washes behind the cards', () => {
    mockUi.p = light;
    render(
      <Screen testID="screen">
        <></>
      </Screen>,
    );
    expect(flat(screen.getByTestId('screen').props.style).backgroundColor).toBe(light.background);
    expect(screen.queryByTestId('aurora', { includeHiddenElements: true })).toBeNull();
  });
});
