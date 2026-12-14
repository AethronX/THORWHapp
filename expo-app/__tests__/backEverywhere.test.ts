import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * D-238: every page pushed over the tabs must have a back button. The navigator draws no system header,
 * so a page missing from STACK_PAGES (Screen.tsx) has no way out. Pages that draw their own header are listed here.
 */
const OWN_HEADER = new Set(['(tabs)', 'onboarding', 'profile']);

test('every stack page in the root layout is in STACK_PAGES (has a back button) or draws its own header', () => {
  const layout = readFileSync(join(__dirname, '../src/app/_layout.tsx'), 'utf8');
  const screen = readFileSync(join(__dirname, '../src/ui/components/Screen.tsx'), 'utf8');
  const names = [...layout.matchAll(/Stack\.Screen name="([^"]+)"/g)].map((m) => m[1]);
  expect(names.length).toBeGreaterThan(20);
  const missing = names.filter((n) => !OWN_HEADER.has(n) && !new RegExp(`(^|\\s)'?${n.replace(/[[\]/]/g, '\\$&')}'?:`, 'm').test(screen));
  expect(missing).toEqual([]);
});
