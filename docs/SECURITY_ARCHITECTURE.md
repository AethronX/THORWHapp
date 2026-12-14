# Security Architecture

> **Canonical security document.** It builds on `docs/THARWATI_AUDIT.md` (findings F-01 to F-15), the root `SECURITY.md` and `PRIVACY.md`. Status values are taken from the code at `95d517f`.

## 1. Assets and trust boundaries

| Asset | Where it lives |
|---|---|
| Financial records (amounts, notes, goals, debts, holdings, profile answers) | `tharwati.db` (SQLite) in the app sandbox |
| Preferences, including `app_lock` and `hide_amounts` | `settings` table |
| Exported backups (JSON / CSV) | Temporary cache file → OS share sheet → wherever the user sends it |

**Boundary:** the app sandbox. **Nothing crosses the network** in production builds. `expo-updates` is set to `NEVER`, and there is no other network code.

## 2. Threat model

| # | Threat | Actor | Current control | Residual risk |
|---|---|---|---|---|
| T1 | Someone picks up an unlocked phone and opens the app | Family member, colleague | App lock via the OS biometric or passcode; relock after 60 s in the background | Low |
| T2 | Shoulder surfing in public | Bystander | "Hide amounts" mode | Low |
| T3 | App-switcher snapshot reveals balances | Bystander | iOS: privacy cover when not active. **Android: none** (F-02) | **Medium on Android** |
| T4 | Screenshot or screen recording by malware or casting | Malware | None on Android (no FLAG_SECURE) | Medium |
| T5 | DB file extracted (rooted or jailbroken device, forensic tool, device backup) | Attacker with device access | iOS data protection; Android `allowBackup: false`. **DB not encrypted** (F-05). iOS DB included in iCloud and iTunes backups (F-06) | **Medium** |
| T6 | Exported backup leaks (sent to a chat, cloud drive) | Anyone with the file | Cache copy deleted after sharing (F-03). **The file itself is plaintext** | Medium (user-initiated) |
| T7 | Malicious or corrupt backup file on restore | Attacker convinces user to restore | Parse → validate → delete → insert → `foreign_key_check` and counts → commit; any doubt rolls back (F-04) | Low; fuzzing recommended |
| T8 | CSV opened in a spreadsheet executes formulas | Spreadsheet injection | Cells starting `= + - @` are prefixed with `'` | Low |
| T9 | Lock bypass by editing the settings row | Attacker with file access | None. The lock is a UI gate, and the flag is plaintext | Same as T5: if they have the file, they have the data |
| T10 | Malicious OTA update | Compromised publishing credentials | Production never checks for updates; preview checks `ON_LOAD`. **No update code signing** | Low (prod) / Medium (QA builds) |
| T11 | Supply-chain compromise via npm dependencies | Upstream | Lockfile and `npm ci` in CI. No audit job | Medium |
| T12 | Secrets in the repository | Developer error | None needed; `.env.example` lists names only | Low |
| T13 | Bank SMS parsing used to exfiltrate | — | Pure on-device parser; **no SMS permission requested** | Low |

## 3. Controls in place

- No network code, analytics, crash SDKs, ads or accounts.
- OS-delegated authentication (`expo-local-authentication`). The app stores no PIN or biometric data.
- Privacy cover on iOS; hide-amounts mode; haptics optional.
- Android `allowBackup: false`. Blocked permissions: `SYSTEM_ALERT_WINDOW`, `READ/WRITE_EXTERNAL_STORAGE`.
- Integer money; schema `CHECK`s; foreign keys on; validated restore; no `console.*` logging of data (F-07).
- Export cache cleanup; "delete all data" removes the DB file and cached exports.

## 4. Planned controls (each needs owner approval — new native dependencies)

| ID | Control | Design | Risk handled |
|---|---|---|---|
| S1 | **Android FLAG_SECURE while app lock is on** | `expo-screen-capture` (or a config plugin), toggled with the lock setting, so users who do not lock can still take screenshots | T3, T4 |
| S2 | **Encrypted DB (SQLCipher)** — *code written in D-240, UNVERIFIED on a device; Expo Go cannot run it* | expo-sqlite `useSQLCipher`. A random 256-bit key is generated on device and stored in `expo-secure-store` (Keychain / Keystore). Migration: open plaintext → `sqlcipher_export` into a new encrypted file → verify row counts and `integrity_check` → atomically swap → delete plaintext only after success. Rollback leaves the plaintext untouched | T5, T9 |
| S3 | **Exclude DB from iCloud backup** (or disclose it) | Product decision. Excluding it means users lose data on device loss unless they export | T5 |
| S4 | **Password-encrypted backups (optional)** — *implemented in D-240* | scrypt → XChaCha20-Poly1305 via `@noble/*` (audited, MIT), tested; no recovery. Plain JSON stays available for transparency | T6 |
| S5 | **Dependency audit in CI** | `npm audit --omit=dev` (report-only first) | T11 |
| S6 | **EAS Update code signing** before any OTA reaches production | Expo code-signing certificate held by the owner, never in the repo | T10 |
| S7 | **Restore fuzzing** | Property and fuzz tests that feed random JSON into `parseBackup` and `restoreTables` | T7 |

## 5. Rules for every change (binding)

1. No secrets in the repository. Keys belong in the owner's EAS or store secret stores. `.env.example` lists names only.
2. No new network destination without an owner decision recorded in [DECISION_LOG](DECISION_LOG.md).
3. No real financial data in tests or fixtures; synthetic only.
4. No destructive migration: copy → verify → swap.
5. Copy never claims "encrypted", "bank-grade" or similar until S2 ships and is verified on devices.
6. Security-relevant PRs list the threat IDs they change.

## 6. Review checklist for the next security review

- [ ] S1 and S2 implemented and verified on a physical Android and iPhone.
- [ ] Privacy policy (`docs/PRIVACY_POLICY_AR.md`) matches actual behaviour, including iCloud.
- [ ] Store privacy labels: "Data not collected" remains true.
- [ ] Fuzzed restore: no crash and no partial state.
- [ ] Lock flows: cold start, background > 60 s, biometric failure, no enrolled biometrics.
