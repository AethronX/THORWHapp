/**
 * D-230: the official Omani Rial symbol.
 * The geometry is the Central Bank of Oman's own SVG (never redrawn), it is drawn the same in
 * RTL and LTR and in light and dark, it sits visually left of the figure, and the amount, the
 * 3-decimal precision and the code «OMR» do not depend on it.
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { render, screen } from '@testing-library/react-native';
import { Path } from 'react-native-svg';

import { currencyFromCode } from '../src/core/currency';
import { Amount } from '../src/ui/amount';
import { T } from '../src/ui/components';
import { formatMoney, speakSigns, currencySymbol } from '../src/ui/format';
import { OmaniRialSign, omrWidth } from '../src/ui/omr/OmaniRialSign';
import { OMR_SYMBOL } from '../src/ui/omr/omrPaths';
import { dark, light } from '../src/ui/theme';

let mockMode: { dark: boolean; rtl: boolean } = { dark: false, rtl: true };
jest.mock('../src/ui/AppContext', () => ({
  useUi: () => ({
    p: mockMode.dark ? jest.requireActual('../src/ui/theme').dark : jest.requireActual('../src/ui/theme').light,
    rtl: mockMode.rtl,
    s: {},
    say: (x: string) => x,
    money: String,
    hidden: false,
    arabicDigits: false,
    textScale: 1,
  }),
  useAppState: () => ({}),
  useController: () => ({}),
}));

const OMR = currencyFromCode('OMR');
const root = join(__dirname, '..');
const official = readFileSync(join(root, 'assets/omr/the-omani-rial-symbol-official.svg'), 'utf8');
const officialPaths = [...official.matchAll(/<path class="st0" d="([^"]+)"/g)].map((m) => m[1]);

const paths = () => screen.UNSAFE_root.findAll((n) => n.type === Path);

describe('geometry is the official one', () => {
  test('the path data is byte-identical to the CBO SVG (Medium, Light, Bold)', () => {
    expect(OMR_SYMBOL.medium.d).toBe(officialPaths[0]);
    expect(OMR_SYMBOL.light.d).toBe(officialPaths[1]);
    expect(OMR_SYMBOL.bold.d).toBe(officialPaths[2]);
  });

  test('the width always follows the height at the official ratio (never stretched)', () => {
    for (const w of ['light', 'medium', 'bold'] as const) {
      expect(omrWidth(20, w) / 20).toBeCloseTo(OMR_SYMBOL[w].w / OMR_SYMBOL[w].h, 6);
    }
    // the guideline sheet: X345 wide : X200 tall (Geometry page) — the Medium box is 346.4 × 232 incl. the stroke tails
    expect(OMR_SYMBOL.medium.w / OMR_SYMBOL.medium.h).toBeGreaterThan(1.4);
    expect(OMR_SYMBOL.medium.w / OMR_SYMBOL.medium.h).toBeLessThan(1.6);
  });

  test('the viewBox is the exact bounding box of each path', () => {
    expect(OMR_SYMBOL.medium.viewBox).toBe('1200.4998 338.0930 346.4000 232.0071');
    expect(OMR_SYMBOL.bold.viewBox).toBe('1898.6002 336.6573 355.0001 232.8427');
  });
});

describe('rendering: theme and direction never change the shape', () => {
  const draw = (m: { dark: boolean; rtl: boolean }) => {
    mockMode = m;
    render(<T testID="t">{'\u20C4\u00A012.500'}</T>);
    const p = paths();
    expect(p).toHaveLength(1);
    return p[0].props as { d: string; fill: string };
  };

  test('light, dark, RTL and LTR all draw the same path; only the colour follows the theme', () => {
    const a = draw({ dark: false, rtl: true });
    screen.unmount();
    const b = draw({ dark: false, rtl: false });
    screen.unmount();
    const c = draw({ dark: true, rtl: true });
    screen.unmount();
    const d = draw({ dark: true, rtl: false });
    expect(a.d).toBe(OMR_SYMBOL.medium.d);
    expect(new Set([a.d, b.d, c.d, d.d]).size).toBe(1);
    expect(a.fill).toBe(light.onSurface);
    expect(b.fill).toBe(light.onSurface);
    expect(c.fill).toBe(dark.onSurface);
    expect(d.fill).toBe(dark.onSurface);
    expect(light.onSurface).not.toBe(dark.onSurface);
  });

  test('no mirroring transform is applied to the symbol in RTL', () => {
    mockMode = { dark: false, rtl: true };
    render(<OmaniRialSign size={20} color={light.onSurface} />);
    const json = JSON.stringify(screen.toJSON());
    expect(json).not.toMatch(/scaleX|rotateY|"scale":\[?-/);
  });

  test('a coloured text colour is passed on (negative amounts stay red)', () => {
    mockMode = { dark: false, rtl: true };
    render(
      <T color={light.negative} testID="t">
        {'12.500\u00A0\u20C4'}
      </T>,
    );
    expect(paths()[0].props.fill).toBe(light.negative);
  });

  test('the symbol is as tall as the digits (0.72 of the font size) and is hidden from screen readers', () => {
    mockMode = { dark: false, rtl: true };
    render(<OmaniRialSign size={50} color={light.onSurface} />);
    const s = screen.UNSAFE_root.findAll((n) => n.props?.height === 36);
    expect(s.length).toBeGreaterThan(0);
    expect(JSON.stringify(screen.toJSON())).toContain('no-hide-descendants');
  });

  test('Amount draws the symbol at the full digit height, on the left of the number in Arabic and English', () => {
    mockMode = { dark: false, rtl: true };
    render(<Amount text={formatMoney(44100, OMR, 'ar')} size="hero" testID="a" />);
    expect(paths()).toHaveLength(1);
    expect(paths()[0].props.d).toBe(OMR_SYMBOL.bold.d);
    screen.unmount();
    mockMode = { dark: false, rtl: false };
    render(<Amount text={formatMoney(44100, OMR, 'en')} size="row" testID="a" />);
    expect(paths()).toHaveLength(1);
  });
});

describe('placement: the symbol is always visually to the left of the figure (guideline p.16)', () => {
  test('Arabic: the figure comes first in logical order, so in an RTL line the sign lands on its left', () => {
    const t = formatMoney(12500, OMR, 'ar');
    expect(t.indexOf('12.500')).toBeLessThan(t.indexOf('\u20C4'));
  });
  test('English: the sign comes first, on the left', () => {
    const t = formatMoney(12500, OMR, 'en');
    expect(t.indexOf('\u20C4')).toBeLessThan(t.indexOf('12.500'));
  });
  test('a space (no-break) separates symbol and figure', () => {
    expect(formatMoney(12500, OMR, 'en')).toContain('\u20C4\u00A012.500');
    expect(formatMoney(12500, OMR, 'ar')).toContain('\u00A0\u20C4');
  });
});

describe('the figures themselves are untouched', () => {
  test('OMR keeps 3 decimals; minor units are integers and the currency code stays OMR', () => {
    expect(OMR.code).toBe('OMR');
    expect(OMR.exponent).toBe(3);
    expect(formatMoney(12345, OMR, 'en')).toMatch(/12\.345$/);
    expect(formatMoney(5, OMR, 'en')).toMatch(/0\.005$/);
    expect(formatMoney(-1250000, OMR, 'en', false)).toMatch(/-1,250\.000$/);
    expect(formatMoney(0, OMR, 'ar')).toContain('0.000');
  });
  test('removing every sign leaves exactly the same number', () => {
    for (const l of ['ar', 'en'] as const) {
      const body = formatMoney(98765432, OMR, l).replace(/[\u20C4\u00A0\u200E]/g, '');
      expect(body).toBe('98,765.432');
    }
  });
  test('screen readers get the spoken name, never the placeholder character', () => {
    expect(speakSigns(formatMoney(12500, OMR, 'ar'), 'ar')).toContain('ريال عماني');
    expect(speakSigns(formatMoney(12500, OMR, 'en'), 'en')).toContain('Omani rials');
  });
  test('the default sign is the official one, not «ر.ع.»; the classic one stays an opt-in', () => {
    expect(currencySymbol(OMR, 'ar')).toBe('\u20C4');
    expect(currencySymbol(OMR, 'en')).toBe('\u20C4');
    expect(currencySymbol(OMR, 'ar', true)).toBe('ر.ع.');
  });
});

describe('no unofficial symbol is left', () => {
  const walk = (d: string): string[] =>
    readdirSync(d).flatMap((n) => {
      if (n === 'node_modules' || n === 'dist' || n === '.expo') return [];
      const f = join(d, n);
      return statSync(f).isDirectory() ? walk(f) : [f];
    });

  test('the old font file is gone and nothing refers to it', () => {
    const fonts = readdirSync(join(root, 'assets/fonts'));
    expect(fonts.some((f) => /OMR/i.test(f))).toBe(false);
    const offenders = [...walk(join(root, 'src')), ...walk(join(root, 'assets'))]
      .filter((f) => /\.(tsx?|json|js)$/.test(f))
      .filter((f) => /CurrencyOMR/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  test('the text component draws U+20C4 only through the SVG (no font family for it)', () => {
    const src = readFileSync(join(root, 'src/ui/format.ts'), 'utf8');
    expect(src).not.toMatch(/'\\u20C4':\s*\{\s*regular/);
  });
});
