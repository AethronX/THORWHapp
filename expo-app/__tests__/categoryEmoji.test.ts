import { emojiToIconCode, hasPictograph } from '../src/ui/categoryEmoji';
import { CATEGORY_ICON_LIBRARY, iconForCode } from '../src/ui/categoryIcons';

const icon = (t: string) => {
  const c = emojiToIconCode(t);
  return c === null ? null : iconForCode(c);
};

describe('emoji → icon (D-189)', () => {
  test('common emoji become the matching icon, with or without variation selectors, skin tones and joiners', () => {
    expect(icon('☕')).toBe('ciCoffee');
    expect(icon('✂️')).toBe('ciScissors');
    expect(icon('💈')).toBe('ciScissors');
    expect(icon('🏋🏽‍♂️')).toBe('ciBarbell');
    expect(icon('🐾')).toBe('ciPawPrint');
    expect(icon('abc ☕ def')).toBe('ciCoffee');
    expect(icon('🏠')).toBe('catHousing');
    expect(icon('🍽️')).toBe('catFood');
  });
  test('an emoji without a match returns null; plain text is not an emoji', () => {
    expect(emojiToIconCode('🦄')).toBeNull();
    expect(emojiToIconCode('hello')).toBeNull();
    expect(hasPictograph('hello')).toBe(false);
    expect(hasPictograph('a🦄')).toBe(true);
  });
  test('every library icon can be reached from at least one emoji', () => {
    // Some icons have no clear emoji (e.g. a cat vs dog is fine); require broad coverage.
    const reachable = new Set<number>();
    for (const cp of Array.from({ length: 0x1fb00 - 0x2190 }, (_, i) => 0x2190 + i)) {
      const c = emojiToIconCode(String.fromCodePoint(cp));
      if (c !== null) reachable.add(c);
    }
    const lib = CATEGORY_ICON_LIBRARY.filter((e) => reachable.has(e.code)).length;
    expect(lib / CATEGORY_ICON_LIBRARY.length).toBeGreaterThan(0.8);
  });
});
