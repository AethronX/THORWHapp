import { DEFAULT_HOME_SECTIONS, parseHomeSections, toggleHomeSection } from '../src/domain/homeSections';

describe('home sections (D-125)', () => {
  test('nothing stored → the short default: the month line and what is coming up', () => {
    expect(parseHomeSections(undefined)).toEqual(['month', 'upcoming']);
    expect(DEFAULT_HOME_SECTIONS).toEqual(['month', 'upcoming']);
  });

  test('malformed or unknown values never break Home', () => {
    expect(parseHomeSections('not json')).toEqual(DEFAULT_HOME_SECTIONS);
    expect(parseHomeSections('{"a":1}')).toEqual(DEFAULT_HOME_SECTIONS);
    expect(parseHomeSections('["goals","bogus","month"]')).toEqual(['month', 'goals']);
    expect(parseHomeSections('[]')).toEqual([]);
  });

  test('toggling keeps one canonical order and no duplicates', () => {
    expect(toggleHomeSection(['month'], 'netWorth', true)).toEqual(['month', 'netWorth']);
    expect(toggleHomeSection(['month', 'netWorth'], 'upcoming', true)).toEqual(['month', 'upcoming', 'netWorth']);
    expect(toggleHomeSection(['month', 'upcoming'], 'month', false)).toEqual(['upcoming']);
    expect(toggleHomeSection(['month'], 'month', true)).toEqual(['month']);
  });
});
