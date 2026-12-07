/**
 * Store and platform requirements (D-078) that can be checked from the
 * repository, so a new dependency or a config edit cannot break them unseen.
 * Sources and the requirements that need a device or a store console are in
 * docs/STANDARDS_2027.md.
 */
import { readdirSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { CrashScreen } from '../src/ui/crash';

const root = join(__dirname, '..');
const app = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo;

/** Every PrivacyInfo.xcprivacy shipped by an installed package (first two levels of node_modules). */
function shippedPrivacyManifests(): string[] {
  const nm = join(root, 'node_modules');
  const found: string[] = [];
  const look = (dir: string, depth: number) => {
    if (depth > 4 || !existsSync(dir)) return;
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'example' || e.name === 'test' || e.name === '__tests__' || e.name === 'android') continue;
      const f = join(dir, e.name);
      if (e.isFile() && e.name === 'PrivacyInfo.xcprivacy') found.push(f);
      else if (e.isDirectory() && !e.name.startsWith('.')) look(f, depth + 1);
    }
  };
  for (const pkg of readdirSync(nm)) {
    if (pkg.startsWith('.')) continue;
    const dirs = pkg.startsWith('@') ? readdirSync(join(nm, pkg)).map((x: string) => join(nm, pkg, x)) : [join(nm, pkg)];
    for (const d of dirs) for (const sub of ['ios', 'apple', 'React', 'ReactCommon', 'third-party-podspecs']) look(join(d, sub), 0);
  }
  return found;
}

/** { category: reasons } declared in one .xcprivacy plist. */
function reasonsIn(plist: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const re = /<string>(NSPrivacyAccessedAPICategory\w+)<\/string>\s*<key>NSPrivacyAccessedAPITypeReasons<\/key>\s*<array>([\s\S]*?)<\/array>/g;
  for (const m of plist.matchAll(re)) out[m[1]] = [...m[2].matchAll(/<string>([^<]+)<\/string>/g)].map((x) => x[1]);
  // Some files list the reasons before the type.
  const re2 = /<key>NSPrivacyAccessedAPITypeReasons<\/key>\s*<array>([\s\S]*?)<\/array>\s*<key>NSPrivacyAccessedAPIType<\/key>\s*<string>(NSPrivacyAccessedAPICategory\w+)<\/string>/g;
  for (const m of plist.matchAll(re2)) out[m[2]] = [...m[1].matchAll(/<string>([^<]+)<\/string>/g)].map((x) => x[1]);
  return out;
}

describe('Apple: privacy manifest (App Store requirement since May 2024)', () => {
  const manifest = app.ios.privacyManifests;

  test('the app says what is true: no tracking, no tracking domains, no data collected', () => {
    expect(manifest.NSPrivacyTracking).toBe(false);
    expect(manifest.NSPrivacyTrackingDomains).toEqual([]);
    expect(manifest.NSPrivacyCollectedDataTypes).toEqual([]);
  });

  test('every required-reason API an installed package declares is declared by the app too', () => {
    const files = shippedPrivacyManifests();
    expect(files.length).toBeGreaterThan(3);
    const declared: Record<string, string[]> = Object.fromEntries(
      manifest.NSPrivacyAccessedAPITypes.map((t: { NSPrivacyAccessedAPIType: string; NSPrivacyAccessedAPITypeReasons: string[] }) => [t.NSPrivacyAccessedAPIType, t.NSPrivacyAccessedAPITypeReasons]),
    );
    const missing: string[] = [];
    for (const f of files) {
      for (const [cat, reasons] of Object.entries(reasonsIn(readFileSync(f, 'utf8')))) {
        for (const r of reasons) if (!declared[cat]?.includes(r)) missing.push(`${cat} ${r} (${f.slice(root.length + 1)})`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe('Android: Play and Android 16 expectations', () => {
  test('predictive back is on, and no cloud backup of financial data', () => {
    expect(app.android.predictiveBackGestureEnabled).toBe(true);
    expect(app.android.allowBackup).toBe(false);
  });

  test('orientation is not locked and tablets are supported (Android 16 ignores locks on large screens anyway)', () => {
    expect(app.orientation).toBe('default');
    expect(app.ios.supportsTablet).toBe(true);
  });

  test('the toolchain targets API 36 (Play: new apps and updates from 31 Aug 2026)', () => {
    const toml = readFileSync(join(root, 'node_modules/react-native/gradle/libs.versions.toml'), 'utf8');
    expect(Number(toml.match(/^targetSdk = "(\d+)"/m)?.[1])).toBeGreaterThanOrEqual(36);
    expect(Number(toml.match(/^compileSdk = "(\d+)"/m)?.[1])).toBeGreaterThanOrEqual(36);
  });
});

describe('a screen that fails to draw does not close the app', () => {
  test('a calm page in both languages, one way forward, read as an alert', () => {
    const retry = jest.fn();
    render(<CrashScreen error={new Error('boom')} retry={retry} />);
    expect(screen.getByTestId('crash').props.accessibilityRole).toBe('alert');
    expect(screen.getByText('حدث خطأ غير متوقّع')).toBeTruthy();
    expect(screen.getByText('Something went wrong')).toBeTruthy();
    const btn = screen.getByTestId('crash.retry');
    expect(btn.props.accessibilityRole).toBe('button');
    fireEvent.press(btn);
    expect(retry).toHaveBeenCalledTimes(1);
  });

  test('the root layout installs it as the router’s error boundary', () => {
    const src = readFileSync(join(root, 'src/app/_layout.tsx'), 'utf8');
    expect(src).toMatch(/export function ErrorBoundary\([^)]*\)\s*{\s*return <CrashScreen/);
  });
});
