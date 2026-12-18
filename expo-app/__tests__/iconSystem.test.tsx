import { render } from '@testing-library/react-native';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

import { DISABLED_OPACITY, DUOTONE_MIN, PhIcon } from '../src/ui/icons';
import { ICON_PATHS } from '../src/ui/iconPaths';

/** D-241 — one icon language: regular by default, duotone only from 20 px, disabled dims, no AI-looking sparkles. */
const paths = (tree: any): string[] => {
  const out: string[] = [];
  const walk = (n: any) => {
    if (!n) return;
    if (typeof n.props?.d === 'string') out.push(`${n.props.d}|${n.props.opacity ?? ''}`);
    (n.children ?? []).forEach(walk);
  };
  walk(tree);
  return out;
};

test('default weight is the outline (one path layer, no fill layer)', () => {
  const { toJSON } = render(<PhIcon name="home" color="#000" />);
  const p = paths(toJSON());
  expect(p).toHaveLength(ICON_PATHS.home.r.length);
  expect(p.every((x) => x.endsWith('|'))).toBe(true);
});

test('duotone is honoured at 24 but falls back to the outline under 20', () => {
  const big = paths(render(<PhIcon name="home" color="#000" weight="duotone" size={DUOTONE_MIN + 4} />).toJSON());
  const small = paths(render(<PhIcon name="home" color="#000" weight="duotone" size={DUOTONE_MIN - 4} />).toJSON());
  expect(big.length).toBeGreaterThan(small.length);
  expect(small).toHaveLength(ICON_PATHS.home.r.length);
});

test('a disabled icon is dimmed', () => {
  const { toJSON } = render(<PhIcon name="home" color="#000" state="disabled" />);
  const flat = JSON.stringify(toJSON());
  expect(flat).toContain(String(DISABLED_OPACITY));
});

test('every selected-state icon of the tab bar has a solid drawing', () => {
  for (const n of ['home', 'person'] as const) expect('x' in ICON_PATHS[n]).toBe(true);
});

test('no sparkle glyph anywhere (reads as an AI feature; the app has none)', () => {
  expect('sparkle' in ICON_PATHS).toBe(false);
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.tsx') ? [p] : []; });
  for (const f of walk(join(__dirname, '..', 'src'))) expect(readFileSync(f, 'utf8')).not.toMatch(/['"](sparkle|smart)['"]/);
});
