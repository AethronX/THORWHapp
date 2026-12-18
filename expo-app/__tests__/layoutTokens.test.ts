import { Border, IconSize, MIN_TAP, Nav, Radii, Size, Space } from '../src/ui/theme';

/** D-244: the layout measurements sit on one grid, so every screen shares the same rhythm. */
test('spacing is on the 4-pt grid (2 is the single hairline half-step)', () => {
  for (const [k, v] of Object.entries(Space)) {
    if (k === 'xxs') expect(v).toBe(2);
    else expect([k, v % 4]).toEqual([k, 0]);
  }
});

test('component sizes are on the 4-pt grid and controls meet the touch target', () => {
  for (const [k, v] of Object.entries(Size)) expect([k, v % 4]).toEqual([k, 0]);
  expect(Size.control).toBeGreaterThanOrEqual(MIN_TAP);
  expect(MIN_TAP).toBeGreaterThanOrEqual(48);
  expect(Nav.height % 4).toBe(0);
});

test('icon scale is on the 2-pt grid and strictly increasing', () => {
  const v = Object.values(IconSize);
  v.forEach((x) => expect(x % 2).toBe(0));
  v.slice(1).forEach((x, i) => expect(x).toBeGreaterThan(v[i]));
});

test('radii increase step by step; borders are one hairline and one strong stroke', () => {
  const r = [Radii.xs, Radii.sm, Radii.md, Radii.lg, Radii.xl];
  r.slice(1).forEach((x, i) => expect(x).toBeGreaterThan(r[i]));
  r.forEach((x) => expect(x % 2).toBe(0));
  expect(Border).toEqual({ hairline: 1, strong: 2 });
});
