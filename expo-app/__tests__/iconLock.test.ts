/**
 * D-198: the app icon is locked. Great brands (Notion, Duolingo) keep one
 * simple mark for years; this test stops an accidental change. To change the
 * icon on purpose, the owner decides, a new decision is written in
 * DECISIONS.md, and only then is this hash updated.
 */
const { readFileSync } = require('fs');
const { createHash } = require('crypto');
const { join } = require('path');

const LOCKED_ICON_SHA256 = 'f3d21b1d60476e91f02cf4ad6e17bc25e65f825ea5dc3f4da3413994a32dc5f9';

it('keeps the locked app icon (D-198)', () => {
  const svg = readFileSync(join(__dirname, '..', 'assets', 'brand', 'icon.svg'));
  expect(createHash('sha256').update(svg).digest('hex')).toBe(LOCKED_ICON_SHA256);
});
