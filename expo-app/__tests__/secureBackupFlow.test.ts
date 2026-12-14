/** @jest-environment node */
import { readBackupFile, encryptedBackupText } from '../src/features/settings/secureBackup';
import { currencyFromCode } from '../src/core/currency';
import { AppController } from '../src/state/appController';
import { parseBackup } from '../src/domain/backup';
import { SCHEMA_VERSION } from '../src/data/schema';
import { SqlJsDriver } from './helpers/sqlJsDriver';

const rnd = (n: number) => globalThis.crypto.getRandomValues(new Uint8Array(n));
const now = () => new Date(2026, 10, 20, 12);

test('export → pick → ask password → plain backup that parses; plain files never ask', async () => {
  const app = new AppController(new SqlJsDriver(), now);
  await app.init();
  await app.completeOnboarding({ currency: currencyFromCode('OMR'), monthlyIncomeMinor: 500_000, incomeLabel: 'راتب' });
  const file = await encryptedBackupText(await app.exportTables(), now(), 'correct horse battery', rnd);
  expect(file).not.toContain('راتب');
  let asked = 0;
  const ok = await readBackupFile(file, async () => { asked++; return 'correct horse battery'; });
  expect(ok.ok).toBe(true);
  if (ok.ok) expect(parseBackup(ok.text, SCHEMA_VERSION).ok).toBe(true);
  const wrong = await readBackupFile(file, async () => 'not the password');
  expect(wrong).toEqual({ ok: false, reason: 'wrongPasswordOrCorrupt' });
  const cancelled = await readBackupFile(file, async () => null);
  expect(cancelled).toEqual({ ok: false, reason: 'cancelled' });
  const plain = await readBackupFile('{"a":1}', async () => { asked++; return 'x'; });
  expect(plain.ok && !plain.wasEncrypted).toBe(true);
  expect(asked).toBe(1);
  await app.dispose();
}, 30000);
