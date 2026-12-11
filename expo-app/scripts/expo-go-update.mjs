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
// `--fresh` publishes a test build that behaves like a brand-new user: own channel, own empty database (D-182).
const FRESH = process.argv.includes('--fresh');
const CHANNEL = FRESH ? 'expo-go-fresh' : 'expo-go';
// eas-cli requires --environment for SDK 55+ projects. It only picks which server-side
// EAS environment variables apply; this project defines none, so "preview" is just a label.
const message = process.argv.slice(2).filter((a) => a !== '--fresh').join(' ').trim() || `تحديث ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`;

const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
const projectId = app?.expo?.extra?.eas?.projectId;
if (!projectId) {
  console.error('\n✗ ما فيه projectId في app.json.\n  شغّل مرة واحدة:  npx eas-cli@latest init\n  ثم احفظه:        git add app.json  ثم  git commit -m "EAS project id"  (كل أمر في سطر)\n');
  process.exit(1);
}
const sdkMajor = String(require('expo/package.json').version).split('.')[0];
const runtime = `exposdk:${sdkMajor}.0.0`;

/**
 * Node's child_process, when `shell: true` on Windows, builds the cmd.exe
 * command line by joining the argv array with plain spaces — it does NOT
 * quote arguments that contain spaces themselves (that quoting only happens
 * automatically when `shell` is false). Without this, a multi-word message
 * like "آخر التحديثات" gets split into two separate arguments by cmd.exe,
 * and eas-cli rejects the second half as "Unexpected argument". So on
 * Windows we quote any arg containing whitespace ourselves; elsewhere
 * (shell: false) spawnSync already escapes args correctly, so this is a
 * no-op.
 */
const onWindows = process.platform === 'win32';
const winQuote = (a) => (onWindows && /[\s&]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a);
const run = (cmd, args) => spawnSync(cmd, args.map(winQuote), { stdio: 'inherit', shell: onWindows, env: { ...process.env, THARWATI_EXPO_GO: '1', ...(FRESH ? { THARWATI_FRESH: String(Date.now()) } : {}) } });

// A new package in package.json (e.g. after `git pull`) that this laptop has not installed yet breaks the
// bundle halfway through the upload. Check first and install once, so `git pull` + this script is always enough.
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const missing = Object.keys(pkg.dependencies ?? {}).filter((name) => {
  try {
    require.resolve(`${name}/package.json`);
    return false;
  } catch {
    return true;
  }
});
if (missing.length) {
  console.log(`\n→ حزم جديدة غير مثبّتة (${missing.join('، ')}). أثبّتها الحين…\n`);
  const inst = run('npm', ['install']);
  if (inst.status !== 0) {
    console.error('\n✗ تثبيت الحزم فشل. شغّل:  npm install  ثم أعد المحاولة.\n');
    process.exit(inst.status ?? 1);
  }
}

console.log(`\n→ رفع التحديث إلى القناة «${CHANNEL}» (runtime ${runtime})…\n`);
const r = run('npx', ['--yes', 'eas-cli@latest', 'update', '--channel', CHANNEL, '--message', message, '--platform', 'all', '--environment', 'preview', '--non-interactive']);
if (r.status !== 0) {
  console.error('\n✗ الرفع فشل. اقرأ الرسالة فوق. (هل سجّلت الدخول؟  npx eas-cli@latest login)\n');
  process.exit(r.status ?? 1);
}

const link = `exp://u.expo.dev/${projectId}?channel-name=${CHANNEL}&runtime-version=${encodeURIComponent(runtime)}`;
console.log(FRESH ? '\n✓ تم الرفع (نسخة مستخدم جديد، بياناتها منفصلة عن بياناتك). الرابط الدائم:\n' : '\n✓ تم الرفع. الرابط الدائم (نفسه كل مرة):\n');
console.log(`  ${link}\n`);
console.log('امسح هذا الرمز بكاميرا الهاتف، أو افتح الرابط من الهاتف، فيفتح في Expo Go:\n');
run('npx', ['--yes', 'qrcode-terminal', link, '--small']);
