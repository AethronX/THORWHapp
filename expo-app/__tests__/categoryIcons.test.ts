import { CATEGORY_ICON_GROUPS, CATEGORY_ICON_LIBRARY, iconForCode, SUGGESTED_KEYS } from '../src/ui/categoryIcons';
import { ICON_PATHS } from '../src/ui/iconPaths';
import { CATEGORY_ICON_NAMES } from '../src/ui/icons';

describe('category icon library (D-188)', () => {
  test('every entry has a drawn icon, a unique code, a unique icon and both labels', () => {
    const codes = new Set<number>();
    const names = new Set<string>();
    for (const e of CATEGORY_ICON_LIBRARY) {
      expect(ICON_PATHS[e.key]).toBeTruthy();
      expect(e.code).toBeGreaterThanOrEqual(100);
      expect(codes.has(e.code)).toBe(false);
      expect(names.has(e.key)).toBe(false);
      codes.add(e.code);
      names.add(e.key);
      expect(e.ar.length).toBeGreaterThan(1);
      expect(e.en.length).toBeGreaterThan(1);
      expect(CATEGORY_ICON_GROUPS).toContain(e.group);
    }
    expect(CATEGORY_ICON_LIBRARY.length).toBeGreaterThanOrEqual(80);
  });

  test('no two icons share a drawing, and none repeats a built-in category icon', () => {
    const draw = new Map<string, string>();
    for (const [name, v] of Object.entries(ICON_PATHS)) {
      if (!name.startsWith('ci') && !CATEGORY_ICON_NAMES.includes(name as never)) continue;
      const sig = v.r.join('|');
      // built-in cat* icons deliberately reuse nav drawings (house, lightning); only the library must be unique among itself and the built-ins.
      if (name.startsWith('ci') && draw.has(sig)) throw new Error(`${name} repeats ${draw.get(sig)}`);
      if (!draw.has(sig)) draw.set(sig, name);
    }
  });

  test('codes resolve: built-ins 0..11, library 100+, unknown → other; suggestions exist', () => {
    expect(iconForCode(1)).toBe('catFood');
    expect(iconForCode(CATEGORY_ICON_LIBRARY[0].code)).toBe(CATEGORY_ICON_LIBRARY[0].key);
    expect(iconForCode(999)).toBe('catOther');
    for (const k of SUGGESTED_KEYS) expect(CATEGORY_ICON_LIBRARY.some((e) => e.key === k)).toBe(true);
    expect(iconForCode(CATEGORY_ICON_LIBRARY.find((e) => e.key === 'ciScissors')!.code)).toBe('ciScissors');
  });
});
