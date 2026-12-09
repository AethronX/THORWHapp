/** @jest-environment node */
import * as fs from 'fs';
import * as path from 'path';

/**
 * D-119: every pill-shaped choice uses the shared `Chip` (ui/components/Chips).
 * A screen that hand-rolls its own pill with radio semantics drifts in height,
 * border and selected colour — the thing D-119 removed. This scans the source
 * for a radio element styled as a pill anywhere but the shared file.
 */
function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p) : /\.tsx$/.test(e.name) ? [p] : [];
  });
}

const SRC = path.join(__dirname, '..', 'src');
const SHARED = path.join(SRC, 'ui', 'components', 'Chips.tsx');

test('no hand-rolled radio pills outside the shared Chip', () => {
  const offenders: string[] = [];
  for (const f of files(SRC)) {
    if (f === SHARED) continue;
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (!line.includes('accessibilityRole="radio"')) return;
      const element = lines.slice(i, i + 12).join('\n').split(/^\s*>\s*$/m)[0];
      if (element.includes('Radii.pill')) offenders.push(`${path.relative(SRC, f)}:${i + 1}`);
    });
  }
  expect(offenders).toEqual([]);
});

test('the shared chips are exported from the components barrel', () => {
  const barrel = fs.readFileSync(path.join(SRC, 'ui', 'components', 'index.ts'), 'utf8');
  expect(barrel).toContain("export * from './Chips';");
  const chips = fs.readFileSync(SHARED, 'utf8');
  for (const name of ['Chip', 'ActionChip', 'Tag']) expect(chips).toMatch(new RegExp(`export function ${name}\\(`));
  // Selection never by colour alone: a selected chip shows a check mark.
  expect(chips).toContain("selected ? 'check' : icon");
});
