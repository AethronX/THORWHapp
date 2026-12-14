# Product audit — D-239 (evidence-based)

Method: read the source, schema, selectors, UI and tests in this repository (not the docs alone) and ran the automated gates. Nothing was run on a real device. "Fixed" = changed in this session with a test; everything else is **open**.

Severity: **Critical** (data loss / wrong money shown), **High** (misleads or exposes users), **Medium**, **Low**.

## Findings

| ID | Sev | Finding | Evidence | User impact | Resolution | Status |
|---|---|---|---|---|---|---|
| F-01 | High | Two bases for "how much can I spend": the headline is account-balance based, the daily limit («حد اليوم») and "safe to spend" are income-flow based (income + carry-over − spent), so they can disagree and neither explains the other. | `state/selectors.ts` `safeToSpendRaw`/`todayAllowanceRaw` use `availableTotal`; headline uses accounts (`domain/accounts.ts`). | A user with 580 in cash and a 108 daily limit may not know which to trust. | Owner decision: (a) keep both, label clearly (current), or (b) derive the daily target from available-to-spend. (b) changes a core formula: needs regression tests on `analytics.test.ts`, `safeToSpend.test.ts`, `todayWeek.test.tsx`, `fcProperties.test.ts` and a rollout note. Not done without that analysis. | **Open (blocker B-01)** |
| F-02 | High | Headline summed savings and card debt: it showed 1 844.100 when the money in cash and bank was 580.400. | `RichHero.tsx`, `HomeTop.tsx` used `netBalance` over all kinds. | Overstated spendable money. | `spendableBalance` (cash + bank), label «المتاح للصرف»; savings, card debt classified separately. 6 regression tests. | **Fixed (D-239)** |
| F-03 | High | Database is unencrypted SQLite; the biometric lock is a screen gate only. Backups are plain JSON with no checksum and no encryption. | `data/expoDb.ts` (no cipher), `ui/lock.tsx` (authenticateAsync only), `domain/backup.ts` (JSON; validation but no integrity tag). `app.json` sets `allowBackup:false` (good: OS cloud backup disabled). | Anyone with the exported file or a rooted/unlocked device reads everything; a tampered backup passes if well-formed. | Encrypted database needs a SQLCipher-enabled native build (not Expo Go): verify support for expo-sqlite in this SDK before committing. Encrypted backups need a passphrase KDF + AEAD (a vetted library, or platform crypto); add an integrity checksum now (cheap). Do not claim encryption until built and tested on devices. | **Open (blocker B-02)** |
| F-04 | Medium | No transaction provenance: expenses do not record how they were created (manual / pasted SMS / recurring auto-post / import). | no `source` column in `data/schema.ts` (v5). | Cannot audit or undo "where did this come from"; weak duplicate handling. | Schema v6 migration: nullable `source` (+ `created_at` already exists), backfill `manual`; migration + backup round-trip tests. | **Open (B-04)** |
| F-05 | Medium | Recorded balances are not verifiable: opening balance + recorded flows. There is no reconcile-to-bank-balance step. | header comment `domain/accounts.ts`; no reconcile flow found in `features/accounts`. | Balances drift from the bank; the owner has no guided way to correct. | Add "adjust to actual balance" creating an explicit adjustment record (never rewriting history); keep the label "recorded". | **Open (B-05)** |
| F-06 | Medium | Two home styles (rich/simple), 3 layout templates, ten section toggles and a compact switch: overlapping configuration. D-237 was a direct casualty (a settings door vanished in one style). | `features/home/HomeScreen.tsx`, `HomeTop.tsx`, `rich/*`, `domain/homeLayout.ts`, `settings/CustomizeHomeScreen.tsx`. | Confusion, more states to test, regressions. | Converge to one default home; keep only toggles with evidence of use (use the local usage log in testing). Needs a migration for owners on "simple" and updates to ~20 tests. | **Open (B-06)** |
| F-07 | Medium | Navigation: 5 tabs plus ~25 stack pages and 5 tab-routes hidden from the bar. A page without back was found (D-238). | `app/_layout.tsx`, `ui/components/Screen.tsx` `STACK_PAGES`. | Dead ends. | Guard test added (`backEverywhere.test.ts`). IA reduction still open. | **Partly fixed** |
| F-08 | Medium | Onboarding time-to-value is not measured on real people; flow is plan → setup → questions (~395 lines). | `features/onboarding/OnboardingScreen.tsx`; local event log exists (`domain/events.ts`). | Unknown drop-off. | Run protocol task 1; shorten after evidence. No fabricated figures are shown (verify in session). | **Open (B-07)** |
| F-09 | Medium | Restore replaces all tables inside one transaction with rollback (good: `data/backupTables.ts`), but a pre-restore safety copy was not found. | `backupTables.ts` lines ~32–54. | A valid-but-wrong backup overwrites current data. | Offer/export a safety copy before restore; add a test. | **Open (B-08)** |
| F-10 | Medium | Performance of blur/glass is unmeasured on low-end Android. | many `expo-blur` surfaces (`ui/glass`); no profiling in repo. | Possible jank. | Protocol D-2/D-3; add a no-blur fallback if needed. | **Open (B-09)** |
| F-11 | Medium | Accessibility is covered by automated checks (contrast AA, tap sizes) but no screen-reader pass on a device. | `__tests__` a11y suites; no device evidence. | Unknown real behaviour with TalkBack/VoiceOver. | Protocol D-5/D-6. | **Open (B-10)** |
| F-12 | Medium | Platform limits: SMS can only be pasted/shared (iOS cannot read SMS; Android auto-read is not implemented). The app promises nothing more. | `domain/smsParse.ts`, `features/expenses/AutoScreen.tsx`. | None if copy stays honest. | Keep copy as is; Android notification-listener or SMS-retriever is a separate, policy-heavy decision. | **Accepted** |
| F-13 | Low | `package.json` said 0.1.0 while `app.json` said 0.9.0. | both files. | Release tooling ambiguity. | Both 0.9.0; test `releaseVersion.test.ts`. | **Fixed (D-239)** |
| F-14 | Low | Test coverage % is not measured; there are no end-to-end tests on a device. | no coverage config; 96 suites / 1 184 tests run in Node/JSDOM. | Unknown blind spots. | Add `jest --coverage` baseline; device E2E later. | **Open** |
| F-15 | Info | Investment features are hidden by `Features.investing = false`, routes remain reachable by deep link. | `domain/features.ts`. | Hidden but present. | Keep hidden until legal/financial review; consider disabling deep links too. | **Accepted** |

## Security assessment (updated)
Strengths: fully offline, no network calls for user data, `allowBackup:false`, no tracking (iOS privacy manifest declares none), backups are validated against injection and unsafe numbers before touching the database, restore is atomic. Weaknesses: F-03 (no encryption at rest or in backups, no integrity tag), lock is a UI gate. Existing detail: `THARWATI_SECURITY_AUDIT.md`, `SECURITY_ARCHITECTURE.md`.

## Performance assessment
Nothing measured on devices. Known risks: blur surfaces (F-10), SQLite aggregation per screen (selectors are memoised; no large-data test), animation load on the home. Action: protocol D-1…D-3 plus a 10 000-transaction seed test.

## Prioritised plan
1. **B-01** decide the daily-limit basis (owner decision, then tests).
2. **B-02** integrity checksum on backups now; encrypted DB/backup after verifying library support.
3. **B-08** pre-restore safety copy.
4. **B-04/B-05** provenance + reconcile (one migration, v6).
5. **B-06** converge the home; **B-07** shorten onboarding from evidence.
6. Device protocol and usability sessions.
