# Release gate — D-229

**Status: NOT READY FOR PRODUCTION RELEASE**

This gate is based on what was inspected and run in this session. Nothing here was tested on a real device, and nothing was submitted to a store.

## Evidence (run in this session)
| Check | Result |
|---|---|
| TypeScript (`tsc --noEmit`, strict + unused flags) | clean |
| Lint (`expo lint`) | 0 warnings |
| Jest | 90 suites, 1119 tests, all passed (full re-run after reverting my refund-delete guard) |
| Android bundle (`expo export -p android`) | succeeded, 1609 modules (last run, D-228) |
| Web preview screenshots (ar light/dark, en) | `docs/screens/d228/` |

## What this session changed
- `__tests__/integrity.test.ts` (6 tests):
  - every old schema version (v1 → v4) upgrades to v5 with its rows intact, and a second upgrade changes nothing;
  - the refund cap, and a refused refund leaves no row;
  - a failed write inside a transaction rolls every step back;
  - transfers move money between accounts and the total never changes, and a transfer never touches income or spending;
  - three-decimal OMR, a leap day (29 Feb 2028) and a month boundary are stored exactly;
  - deleting a purchase keeps its refund (the D-225 rule, now documented by a test).
- Settings: the backup section now states that the file is **not encrypted** (`backupPlainNote`, ar/en).

## Findings
**Financial.** The engine passed the probes: one integer minor-unit representation, transfers excluded from income/spending, refunds capped at the amount paid, net worth counts a card once (D-228).
- Open decision (not a defect): deleting a purchase leaves its refund as unlinked money back, so spending can go negative. This is the D-225 rule. If you prefer «delete the refunds first», it is a small change.

**Security** (the app is offline-only: no backend, no accounts, no API keys found):
- P1: backup/export JSON is plain text. The only mitigations are the new warning, deleting the cache copy right after sharing (already there), and `allowBackup: false`. Passphrase encryption needs a vetted crypto library, so it is not done.
- P2: the SQLite database is unencrypted at rest; it relies on the OS app sandbox. The app lock uses the OS biometrics/passcode only; nothing is stored by the app.
- P3: `npm audit --omit=dev` shows 6 moderate advisories (minimatch via `@expo/fingerprint`, css-what via `react-native-svg`). These are build-tooling or parsing paths, with no user input reaching them. The fix needs an Expo major upgrade.

**Localization / Oman.**
- P1 (blocker): the Omani rial sign comes from `CurrencyOMR-Regular.ttf` (U+20C4). `assets/fonts/LICENSE-currency-fonts.txt` documents the source of the SAR and AED fonts only, so the OMR font has **no recorded provenance or license**. The brief forbids an unverified symbol. Owner action: supply the official asset (or its source), or set `CLASSIC_SIGN_BY_DEFAULT = true` (shows «ر.ع.») until then.
- Regulatory: I did not research or verify any Omani regulation, and nothing here claims compliance. As implemented, the product is personal record-keeping plus on-device calculation, with no payments, aggregation or bank connection. Some features read as advice and need a legal opinion before launch: the investing readiness check, guidance, and the "Ask" answers.

**Release.**
- P2: `app.json` version is 0.9.0 and `package.json` is 0.1.0 (cosmetic).
- Store screenshots, the privacy-policy URL and the support contact were not checked here.
- No signing credentials exist here, so no store build was made.

## Not verified (blocks READY)
1. Real iPhone and Android devices: safe areas, keyboard, font scaling, notifications, lifecycle. Not done.
2. Legal/regulatory review for Oman.
3. OMR sign provenance (above).
4. Encrypted backup (P1).
5. End-to-end tests on a device (only the jest/Router integration layer ran).
6. A release-mode performance run with a large history (the existing `perf.test` is jest-only).

## Rollback and recovery
- A database from a newer app is refused, never wiped (`NewerSchemaError`). Migrations run inside one transaction, so a failed upgrade leaves the old schema.
- Recovery path: the user's JSON backup (Settings → backup → restore). Ship the previous build's binary as the rollback; the schema only moves forward.
