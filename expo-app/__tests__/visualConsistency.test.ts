import { join } from 'path';

import { countStyleLiterals } from './helpers/styleLiterals';
import baseline from './fixtures/styleLiteralBaseline.json';

/**
 * D-241 — visual consistency enforced by the build, not by discipline. Spacing, type sizes,
 * radii and durations come from the tokens in src/ui/theme.ts. The baseline records the raw
 * numbers that already exist (mostly charts, the share card and the hero); this test makes
 * sure the count only ever goes DOWN: no new file may add one, and no file may add more.
 * When you replace literals with tokens, lower the file's number in the baseline.
 */
const root = join(__dirname, '..');
const now = countStyleLiterals(root);
const base = baseline as Record<string, number>;

test('no new raw style numbers outside the token files', () => {
  const grew = Object.entries(now)
    .filter(([f, n]) => n > (base[f] ?? 0))
    .map(([f, n]) => `${f}: ${base[f] ?? 0} → ${n}`);
  expect(grew).toEqual([]);
});

test('the total is not above the recorded baseline', () => {
  const total = (m: Record<string, number>) => Object.values(m).reduce((a, b) => a + b, 0);
  expect(total(now)).toBeLessThanOrEqual(total(base));
});
