#!/usr/bin/env node
/**
 * Publish the current code as an EAS update that Expo Go can open (D-137).
 *
 *   npm run expo-go:update -- "وصف التحديث"
 *
 * The update lives on Expo's servers: the phone does not need this computer
 * to be on, or on the same network. The link printed at the end never
 * changes; each run replaces what it points to with the newest code.
 *
 * Run it yourself from your own laptop, logged in to your own Expo account
 * (`npx eas-cli@latest login`). Nothing here stores or prints a token.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const CHANNEL = 'expo-go';
const message = process.argv.slice(2).join(' ').trim() || `تحديث ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`;

const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
const projectId = app?.expo?.extra?.eas?.projectId;
if (!projectId) {
  console.error('\n✗ ما فيه projectId في app.json.\n  شغّل مرة واحدة:  npx eas-cli@latest init\n  ثم احفظه:        git add app.json && git commit -m "EAS project id"\n');
  process.exit(1);
}
const sdkMajor = String(require('expo/package.json').version).split('.')[0];
const runtime = `exposdk:${sdkMajor}.0.0`;

console.log(`\n→ رفع التحديث إلى القناة «${CHANNEL}» (runtime ${runtime})…\n`);
const r = spawnSync('npx', ['--yes', 'eas-cli@latest', 'update', '--channel', CHANNEL, '--message', message, '--platform', 'all', '--non-interactive'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, THARWATI_EXPO_GO: '1' },
});
if (r.status !== 0) {
  console.error('\n✗ الرفع فشل. اقرأ الرسالة فوق. (هل سجّلت الدخول؟  npx eas-cli@latest login)\n');
  process.exit(r.status ?? 1);
}

const link = `exp://u.expo.dev/${projectId}?channel-name=${CHANNEL}&runtime-version=${encodeURIComponent(runtime)}`;
console.log('\n✓ تم الرفع. الرابط الدائم (نفسه كل مرة):\n');
console.log(`  ${link}\n`);
console.log('امسح هذا الرمز بكاميرا الهاتف، أو افتح الرابط من الهاتف، فيفتح في Expo Go:\n');
spawnSync('npx', ['--yes', 'qrcode-terminal', link, '--small'], { stdio: 'inherit', shell: process.platform === 'win32' });
