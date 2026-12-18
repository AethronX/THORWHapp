import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

/** Style keys whose numbers should come from tokens (Space, Radii, Type, IconSize, Motion…). */
const KEYS = ['fontSize', 'lineHeight', 'padding', 'paddingHorizontal', 'paddingVertical', 'paddingTop', 'paddingBottom', 'paddingStart', 'paddingEnd', 'margin', 'marginTop', 'marginBottom', 'marginHorizontal', 'marginVertical', 'marginStart', 'marginEnd', 'gap', 'rowGap', 'columnGap', 'borderRadius', 'duration'];
const PAT = new RegExp(`\\b(${KEYS.join('|')})\\s*:\\s*(-?\\d+(?:\\.\\d+)?)\\b`, 'g');
/** The token files themselves are where numbers are supposed to live. */
const TOKEN_FILES = new Set(['src/ui/theme.ts', 'src/ui/brandTone.ts']);

export function countStyleLiterals(root: string): Record<string, number> {
  const out: Record<string, number> = {};
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx?$/.test(p)) {
        const rel = relative(root, p).replace(/\\/g, '/');
        if (TOKEN_FILES.has(rel) || rel.includes('/i18n/')) continue;
        let n = 0;
        for (const m of readFileSync(p, 'utf8').matchAll(PAT)) if (m[2] !== '0') n++;
        if (n) out[rel] = n;
      }
    }
  };
  walk(join(root, 'src'));
  return out;
}
