import { DEFAULT_HOME_LAYOUT, HOME_PRESETS, HOME_SECTIONS, isShown, parseHomeLayout, presetOf, SECTIONS_BY_STYLE, serializeHomeLayout, toggleSection } from '../src/domain/homeLayout';

describe('home layout (D-232)', () => {
  test('the default shows everything and is not compact (nothing changes for existing users)', () => {
    expect(DEFAULT_HOME_LAYOUT).toEqual({ hidden: [], compact: false });
    for (const id of HOME_SECTIONS) expect(isShown(DEFAULT_HOME_LAYOUT, id)).toBe(true);
  });

  test('toggle hides then shows a section, keeping a stable order', () => {
    const a = toggleSection(toggleSection(DEFAULT_HOME_LAYOUT, 'recent'), 'month');
    expect(a.hidden).toEqual(['month', 'recent']);
    expect(isShown(a, 'month')).toBe(false);
    expect(toggleSection(a, 'month').hidden).toEqual(['recent']);
  });

  test('a layout equal to a preset is recognised, one tuned by hand is custom', () => {
    for (const k of ['minimal', 'balanced', 'full'] as const) {
      expect(presetOf(HOME_PRESETS[k], 'rich')).toBe(k);
      expect(presetOf(HOME_PRESETS[k], 'simple')).toBe(k);
    }
    expect(presetOf(toggleSection(DEFAULT_HOME_LAYOUT, 'recent'), 'rich')).toBeNull();
    expect(presetOf({ ...DEFAULT_HOME_LAYOUT, compact: true }, 'rich')).toBeNull();
  });

  test('sections a home style never draws do not stop a preset from matching', () => {
    // «quick» and «week» exist only in the simple home: hiding them leaves the rich home «full».
    expect(presetOf({ hidden: ['quick', 'week'], compact: false }, 'rich')).toBe('full');
    expect(presetOf({ hidden: ['quick', 'week'], compact: false }, 'simple')).toBeNull();
  });

  test('every preset only names real sections, and minimal hides the most', () => {
    for (const p of Object.values(HOME_PRESETS)) for (const id of p.hidden) expect(HOME_SECTIONS).toContain(id);
    expect(HOME_PRESETS.minimal.hidden.length).toBeGreaterThan(HOME_PRESETS.balanced.hidden.length);
    // The headline number and the one thing to watch can never be switched off by a preset.
    for (const p of Object.values(HOME_PRESETS)) expect(p.hidden).not.toContain('attention');
    for (const st of ['rich', 'simple'] as const) expect(SECTIONS_BY_STYLE[st]).toContain('attention');
  });

  test('store round trip, and damaged data falls back to the full home', () => {
    const l = { hidden: ['categories', 'week'] as const, compact: true };
    expect(parseHomeLayout(serializeHomeLayout({ hidden: [...l.hidden], compact: true }))).toEqual({ hidden: ['categories', 'week'], compact: true });
    expect(parseHomeLayout(undefined)).toEqual(DEFAULT_HOME_LAYOUT);
    expect(parseHomeLayout('not json')).toEqual(DEFAULT_HOME_LAYOUT);
    expect(parseHomeLayout('{"hidden":["nope","recent"],"compact":"yes"}')).toEqual({ hidden: ['recent'], compact: false });
    expect(parseHomeLayout('{"hidden":5}')).toEqual(DEFAULT_HOME_LAYOUT);
  });
});
