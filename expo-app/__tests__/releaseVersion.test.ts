/** @jest-environment node */
import { readFileSync } from 'fs';
import { join } from 'path';

test('package.json and app.json declare the same version (D-239: they were 0.1.0 vs 0.9.0)', () => {
  const pkg = JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf8'));
  const app = JSON.parse(readFileSync(join(__dirname, '../app.json'), 'utf8'));
  expect(pkg.version).toBe(app.expo.version);
});
