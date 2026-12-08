/**
 * The design system's rules (D-076), checked so they cannot drift:
 * one icon scale, one press = one action, destructive buttons set apart,
 * dates without a needless year, and visible boundaries on controls.
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { Button, DangerZone } from '../src/ui/components';
import { formatDate, formatDateNear } from '../src/ui/format';
import { contrast, dark, Fonts, IconSize, light, Type } from '../src/ui/theme';

jest.mock('../src/ui/AppContext', () => ({
  useUi: () => ({ p: jest.requireActual('../src/ui/theme').light, rtl: true, s: {}, say: (x: string) => x, money: String, hidden: false, arabicDigits: false }),
  useAppState: () => ({}),
  useController: () => ({}),
}));

const flat = (style: unknown) => Object.assign({}, ...[style].flat(Infinity as 1).filter(Boolean));

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const f = join(dir, n);
    return statSync(f).isDirectory() ? sources(f) : f.endsWith('.tsx') ? [f] : [];
  });
}

describe('icons: one scale', () => {
  test('the scale climbs and its standard step is the Material 24', () => {
    const steps = [IconSize.xs, IconSize.sm, IconSize.md, IconSize.lg, IconSize.xl, IconSize.feature, IconSize.hero, IconSize.display];
    expect([...steps].sort((a, b) => a - b)).toEqual(steps);
    expect(IconSize.xl).toBe(24);
  });

  test('no screen or component passes a raw number as an icon size', () => {
    const root = join(__dirname, '..', 'src');
    const offenders = [...sources(join(root, 'app')), ...sources(join(root, 'ui'))].flatMap((f) => {
      const raw = readFileSync(f, 'utf8').match(/<(?:Icon|PhIcon)\b(?:(?!\/>)[\s\S])*?size=\{\s*\d/g) ?? [];
      return raw.map((m) => `${f}: ${m.slice(0, 60)}`);
    });
    expect(offenders).toEqual([]);
  });
});

describe('Button: one press, one action', () => {
  test('while the promise onPress returns is pending, more presses do nothing and a spinner shows', async () => {
    let finish: () => void = () => {};
    const onPress = jest.fn(() => new Promise<void>((r) => (finish = r)));
    render(<Button label="Save" onPress={onPress} testID="b" />);
    fireEvent.press(screen.getByTestId('b'));
    fireEvent.press(screen.getByTestId('b'));
    fireEvent.press(screen.getByTestId('b'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('b.busy')).toBeTruthy();
    expect(screen.getByTestId('b').props.accessibilityState).toMatchObject({ busy: true, disabled: true });

    await act(async () => finish());
    expect(screen.queryByTestId('b.busy')).toBeNull();
    fireEvent.press(screen.getByTestId('b'));
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  test('a failed action frees the button too', async () => {
    let fail: () => void = () => {};
    const onPress = jest.fn(() => new Promise<void>((_, r) => (fail = () => r(new Error('x')))));
    render(<Button label="Save" onPress={onPress} testID="b" />);
    fireEvent.press(screen.getByTestId('b'));
    await act(async () => fail());
    fireEvent.press(screen.getByTestId('b'));
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  test('a plain handler is not held back', () => {
    const onPress = jest.fn();
    render(<Button label="Next" onPress={onPress} testID="b" />);
    fireEvent.press(screen.getByTestId('b'));
    fireEvent.press(screen.getByTestId('b'));
    expect(onPress).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId('b.busy')).toBeNull();
  });

  test('loading: spinner, and presses ignored', () => {
    const onPress = jest.fn();
    render(<Button label="Save" onPress={onPress} loading testID="b" />);
    fireEvent.press(screen.getByTestId('b'));
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByTestId('b.busy')).toBeTruthy();
  });
});

test('a destructive action sits apart: a hairline and space above it', () => {
  render(
    <DangerZone testID="zone">
      <Button kind="danger" label="Delete" onPress={() => {}} />
    </DangerZone>,
  );
  const st = flat(screen.getByTestId('zone').props.style);
  expect(st.borderTopWidth).toBeGreaterThan(0);
  expect(st.paddingTop).toBeGreaterThanOrEqual(16);
});

test('dates in this year drop the year; other years keep it', () => {
  const today = { year: 2026, month: 12, day: 7 };
  expect(formatDateNear({ year: 2026, month: 3, day: 9 }, 'ar', today)).toBe('9 مارس');
  expect(formatDateNear({ year: 2026, month: 3, day: 9 }, 'en', today)).toBe('Mar 9');
  expect(formatDateNear({ year: 2025, month: 3, day: 9 }, 'ar', today)).toBe(formatDate({ year: 2025, month: 3, day: 9 }, 'ar'));
  expect(formatDateNear({ year: 2027, month: 1, day: 2 }, 'en', today)).toBe('Jan 2, 2027');
});

test.each([
  ['light', light],
  ['dark', dark],
] as const)('%s: the boundary of fields and outlined controls is visible (WCAG 2.2, 1.4.11: >= 3:1)', (_, p) => {
  expect(contrast(p.borderStrong, p.surface)).toBeGreaterThanOrEqual(3);
  expect(contrast(p.borderStrong, p.background)).toBeGreaterThanOrEqual(3);
});

describe('type: one calm scale (D-077)', () => {
  // Apple's default Dynamic Type sizes (HIG): Large Title … Caption 2.
  const APPLE = [34, 28, 22, 20, 17, 16, 15, 13, 12, 11];
  const ORDER = ['hero', 'display', 'headline', 'title', 'subtitle', 'body', 'small'] as const;

  test('every size is one of Apple’s standard sizes', () => {
    for (const [k, v] of Object.entries(Type)) expect([k, APPLE.includes(v.fontSize)]).toEqual([k, true]);
  });

  test('nothing is bold: large text is Medium, reading text Regular', () => {
    for (const [k, v] of Object.entries(Type)) expect([k, v.fontFamily]).not.toEqual([k, Fonts.bold]);
    expect(Type.body.fontFamily).toBe(Fonts.regular);
    expect(Type.small.fontFamily).toBe(Fonts.regular);
  });

  test('a clear hierarchy, and Arabic-friendly line heights', () => {
    const sizes = ORDER.map((k) => Type[k].fontSize);
    expect([...sizes].sort((a, b) => b - a)).toEqual(sizes);
    for (const [k, v] of Object.entries(Type)) expect([k, v.lineHeight / v.fontSize >= 1.35]).toEqual([k, true]);
  });

  test('the main number of a screen is set Light (D-102), and nothing else is', () => {
    expect(Type.hero.fontFamily).toBe(Fonts.light);
    for (const [k, v] of Object.entries(Type)) if (k !== 'hero') expect([k, v.fontFamily]).not.toEqual([k, Fonts.light]);
  });

  test('the main number of a screen is no bigger than a Large Title', () => {
    expect(Type.hero.fontSize).toBeLessThanOrEqual(34);
  });
});

describe('colour harmony (D-104)', () => {
  const hue = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  };
  test('every light neutral is tinted toward the brand green, none toward cyan or grey-blue', () => {
    const L = light as unknown as Record<string, string>;
    const brand = hue(L.hero);
    for (const k of ['background', 'surfaceMuted', 'surfaceTonal', 'outline', 'textSubtle', 'disabledContainer']) {
      expect([k, Math.abs(hue(L[k]) - brand) <= 20]).toEqual([k, true]);
    }
  });
});
