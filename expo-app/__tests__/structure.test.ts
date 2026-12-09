/**
 * The code layout, enforced (D-114). Layers only import downwards:
 *   core → domain → data → state → ui → features → app (routes)
 * A feature never reaches into another feature, routes stay thin, and no
 * source file grows back into a thousand-line grab bag.
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative, resolve, dirname } from 'path';

const ROOT = resolve(__dirname, '..');
const SRC = join(ROOT, 'src');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(n) ? [p] : [];
  });
}

const files = walk(SRC);
const rel = (p: string) => relative(SRC, p).split('\\').join('/');
const layerOf = (p: string) => rel(p).split('/')[0];

/** Every relative import of a file, resolved to a path under src/. */
function importsOf(file: string): string[] {
  const text = readFileSync(file, 'utf8');
  const out: string[] = [];
  for (const m of text.matchAll(/(?:from|require\()\s*'(\.[^']+)'/g)) out.push(rel(resolve(dirname(file), m[1])));
  return out;
}

/** What each layer may import (besides itself). */
const ALLOWED: Record<string, string[]> = {
  core: [],
  config: ['core'],
  domain: ['core', 'config'],
  data: ['core', 'domain', 'config'],
  state: ['core', 'domain', 'data', 'config'],
  ui: ['core', 'domain', 'data', 'state', 'config'],
  features: ['core', 'domain', 'data', 'state', 'ui', 'config'],
  app: ['core', 'domain', 'data', 'state', 'ui', 'features', 'config'],
};

test('layers import only downwards', () => {
  const bad: string[] = [];
  for (const f of files) {
    const from = layerOf(f);
    // Paths outside src/ (fonts and images under ../assets) are not layers.
    for (const to of importsOf(f).filter((p) => !p.startsWith('..')).map((p) => p.split('/')[0])) {
      if (to !== from && !(ALLOWED[from] ?? []).includes(to)) bad.push(`${rel(f)} → ${to}`);
    }
  }
  expect(bad).toEqual([]);
});

test('a feature never imports another feature', () => {
  const bad: string[] = [];
  for (const f of files.filter((x) => layerOf(x) === 'features')) {
    const own = rel(f).split('/')[1];
    for (const p of importsOf(f)) {
      const [layer, feat] = p.split('/');
      if (layer === 'features' && feat !== own) bad.push(`${rel(f)} → features/${feat}`);
    }
  }
  expect(bad).toEqual([]);
});

test('route files only point at their screen (layouts excepted)', () => {
  const fat = files
    .filter((f) => layerOf(f) === 'app' && !f.endsWith('_layout.tsx'))
    .filter((f) => readFileSync(f, 'utf8').split('\n').length > 6)
    .map(rel);
  expect(fat).toEqual([]);
});

test('no source file over 700 lines (strings excepted)', () => {
  const big = files
    .filter((f) => !rel(f).startsWith('ui/i18n/'))
    .map((f) => [rel(f), readFileSync(f, 'utf8').split('\n').length] as const)
    .filter(([, n]) => n > 700);
  expect(big).toEqual([]);
});
