import { BALANCED_HOME, DEFAULT_HOME_LAYOUT, FULL_HOME, HOME_PRESETS, HOME_SECTIONS, isShown, parseHomeLayout, presetOf, SECTIONS_BY_STYLE, serializeHomeLayout, toggleSection } from '../src/domain/homeLayout';

describe('home layout (D-232, D-234)', () => {
  test('the default is the calm home: headline, today, attention, latest; the extra cards and tiles are off', () => {
    expect(DEFAULT_HOME_LAYOUT).toBe(BALANCED_HOME);
    for (const id of ['today', 'attention', 'recent', 'setup'] as const) expect(isShown(DEFAULT_HOME_LAYOUT, id)).toBe(true);
    for (const id of ['heroCards', 'month', 'accounts', 'categories', 'week'] as const) expect(isShown(DEFAULT_HOME_LAYOUT, id)).toBe(false);
    expect(DEFAULT_HOME_LAYOUT.compact).toBe(true);
    // The full home is still one tap away.
    for (const id of HOME_SECTIONS) expect(isShown(FULL_HOME, id)).toBe(true);
  });

  test('toggle hides then shows a section, keeping a stable order', () => {
    const a = toggleSection(toggleSection(FULL_HOME, 'recent'), 'month');
    expect(a.hidden).toEqual(['month', 'recent']);
    expect(isShown(a, 'month')).toBe(false);
    expect(toggleSection(a, 'month').hidden).toEqual(['recent']);
  });

  test('a layout equal to a preset is recognised, one tuned by hand is custom', () => {
    for (const k of ['minimal', 'balanced', 'full'] as const) {
      expect(presetOf(HOME_PRESETS[k], 'rich')).toBe(k);
      expect(presetOf(HOME_PRESETS[k], 'simple')).toBe(k);
    }
    expect(presetOf(toggleSection(FULL_HOME, 'recent'), 'rich')).toBeNull();
    expect(presetOf({ ...FULL_HOME, compact: true }, 'rich')).toBeNull();
  });

  test('sections a home style never draws do not stop a preset from matching', () => {
    // «quick» and «week» exist only in the simple home: hiding them leaves the rich home «full».
    expect(presetOf({ hidden: ['quick', 'week'], compact: false }, 'rich')).toBe('full');
    expect(presetOf({ hidden: ['quick', 'week'], compact: false }, 'simple')).toBeNull();
  });

  test('every preset only names real sections, minimal hides the most, and none hides what needs attention', () => {
    for (const p of Object.values(HOME_PRESETS)) for (const id of p.hidden) expect(HOME_SECTIONS).toContain(id);
    expect(HOME_PRESETS.minimal.hidden.length).toBeGreaterThan(HOME_PRESETS.balanced.hidden.length);
    expect(HOME_PRESETS.balanced.hidden.length).toBeGreaterThan(HOME_PRESETS.full.hidden.length);
    for (const p of Object.values(HOME_PRESETS)) expect(p.hidden).not.toContain('attention');
    for (const st of ['rich', 'simple'] as const) expect(SECTIONS_BY_STYLE[st]).toContain('attention');
  });

  test('store round trip, and damaged data falls back to the calm home', () => {
    expect(parseHomeLayout(serializeHomeLayout({ hidden: ['categories', 'week'], compact: true }))).toEqual({ hidden: ['categories', 'week'], compact: true });
    expect(parseHomeLayout(serializeHomeLayout(FULL_HOME))).toEqual(FULL_HOME);
    expect(parseHomeLayout(undefined)).toEqual(DEFAULT_HOME_LAYOUT);
    expect(parseHomeLayout('not json')).toEqual(DEFAULT_HOME_LAYOUT);
    expect(parseHomeLayout('{"hidden":["nope","recent"],"compact":"yes"}')).toEqual({ hidden: ['recent'], compact: false });
    expect(parseHomeLayout('{"hidden":5}')).toEqual({ hidden: [], compact: false });
  });
});
