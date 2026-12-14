# Release readiness — D-239

**Verdict: NOT READY for a public store release.** Ready for continued internal/Expo Go testing.

## Gates (this session, in the dev container)
| Gate | Result | Evidence |
|---|---|---|
| TypeScript (`tsc --noEmit`) | **Passed** | no output |
| ESLint (`expo lint`) | **Passed** | 0 warnings |
| Jest (all) | **Passed** | 96 suites, 1 184 tests |
| Financial calculation tests | Passed (inside Jest) | `analytics`, `safeToSpend`, `forecast`, `wealth`, `reconciliation`, `spendable` suites |
| Migration tests | Passed (inside Jest) | `accounts.test.ts` and schema suites (v1→v5) |
| Backup/restore tests | Passed (inside Jest, logic level) | backup parse/restore suites; **not** an on-device restore |
| RTL/LTR + a11y automated checks | Passed (inside Jest) | structure/a11y suites; **no** TalkBack/VoiceOver run |
| Android JS bundle (`expo export -p android`) | **Passed** | 1 617 modules bundled. This is a JS export, **not** a signed production build |
| iOS build validation | **Not run** | needs macOS/EAS; unverified |
| Android production build (EAS) | **Not run** | needs the owner's EAS account |
| Real-device checks | **Not run** | see `REAL_DEVICE_TEST_PROTOCOL.md` |

## Release-blocker register
| ID | Blocker | Owner action / next step | State |
|---|---|---|---|
| B-01 | Daily limit basis (F-01) | min(budget ceiling, cash ceiling) in `safeToSpendEngine`, 24 tests | **Resolved in D-240** (owner may still tune the rule) |
| B-02 | No encryption at rest / in backups (F-03) | **Backups: done** (scrypt + XChaCha20-Poly1305, authenticated, tested). **At rest: code + plugin written, UNVERIFIED** — needs a dev/production build (not Expo Go) and a device run of the migration | Partly resolved; at-rest open |
| B-03 | No device testing of any kind | run the protocol | Open |
| B-04 | No transaction provenance (F-04) | schema v6: manual / sms / recurring / import / unknown; old rows stay `unknown` | **Resolved in D-240** (UI badge not added) |
| B-05 | No reconcile-to-bank-balance flow (F-05) | adjustment record | Open |
| B-06 | Overlapping home modes (F-06) | converge; migration | Open |
| B-07 | Onboarding speed unmeasured (F-08) | usability task 1 | Open |
| B-08 | No pre-restore safety copy (F-09) | verified sealed copy written before every restore; failure aborts the restore; last 3 kept; «التراجع عن آخر استعادة» row | **Resolved in D-240** (file/SecureStore parts unverified on a device) |
| B-09 | Glass/blur performance unmeasured (F-10) | profile low-end Android | Open |
| B-10 | Screen-reader pass missing (F-11) | protocol D-6 | Open |
| B-11 | No verifiable purchase entitlement | do not advertise Plus until a server-verified system exists | Open (by design) |
| B-12 | Store assets, legal review of investment features | owner/legal | Open |
| — | Version mismatch (F-13) | — | **Closed (D-239)** |

## Free / Plus architecture (intended tiers — documentation only, nothing is sold)
No purchase code, no simulated purchase, no advertising of subscriptions until a server-verified entitlement exists (`MONETIZATION.md`). Principle: **never lock access to the owner's own data or basic protection behind payment.**

| Feature | Tier |
|---|---|
| Income, expenses, categories, budgets, goals, accounts, transfers, net worth, home dashboard, daily/weekly figures, alerts, reminders | **Free** |
| App lock, hide amounts, dark mode, English/Arabic, export of all data (CSV/JSON), backup and restore, delete all | **Free (always)** |
| Local rule-based insights, weekly review, money-leak analysis | Free (basic); extended history views candidate for Plus |
| Scenario comparison, debt payoff planner with what-if, extended reports and monthly PDF, multi-year net-worth history, custom home layouts and themes | **Plus candidates** (hypotheses to test) |
| Investment tools | **Hidden** until legal/financial review |

## Market differentiation (hypotheses, not measured)
Complete privacy and offline operation; Arabic-first, OMR with 3 decimals and the new official symbol; Hijri alongside Gregorian; salary-day cycles; pasted bank messages with user confirmation; explainable numbers ("why this number"). Against local apps (e.g. صرة, فلوس) and global ones (e.g. YNAB, Monarch): the claim to test is **trust and clarity of one number**, not feature count. No user research backs this yet; the internal scores in older docs are self-assessed.

## Design-system status
Glass system is documented in `GLASS_DESIGN_SYSTEM.md` (tokens, components, light/dark, RTL). Unchanged in D-239. Blur/animation performance and a reduce-transparency fallback remain to be verified on devices (B-09).

## Retention (Phase 8) and capture (Phase 5)
Already present locally: daily summary on home, weekly review, budget run-out alerts, upcoming payments, recurring shortcuts, goal progress, pasted-SMS capture with confirmation, free-text entry. Not done in this session: since-last-visit summary, duplicate detection beyond the existing check in the auto-record flow, merchant memory, reusable templates. Each needs its own small change with tests.

## Not done in this program run (honest scope)
Phase 3 (one home), Phase 4 (onboarding redesign), Phase 6 (encryption, provenance, reconcile), Phase 5/8 additions above. Done: Phase 1 audit, Phase 2 definitions + the available-to-spend fix with tests, version fix, gates, protocol, blocker register, tier documentation.


## D-240 addendum — what was verified, and what was not

Verified here (Jest on Node + sql.js, `tsc`, ESLint, Android JS export):
- Safe-to-spend engine (24 tests), provenance v5→v6 migration (5), backup crypto (11), encrypted export → restore, wrong password, corruption, safety-copy hook, failed restore leaves data whole (6), flow wrapper (1), database-encryption order of operations against a **fake** driver (8).
- Totals at this commit: 102 suites, 1239 tests passing; tsc clean; ESLint 0 errors; Android bundle exports (1642 modules).

NOT verified (no device, no macOS, no EAS build here):
- SQLCipher itself, the plaintext→encrypted migration on a real file, `sqlcipher_export`, ATTACH paths, file moves via expo-file-system, SecureStore behaviour.
- scrypt N=2^15 speed on Hermes / a low-end phone (pure-JS; may take seconds — the dialog has no spinner yet).
- The password dialog and Settings rows on a device; iOS native compatibility.
- Expo Go cannot run SQLCipher: the owner's Expo Go build keeps the unencrypted database (mode `plain-unsupported`) until a dev/production build is made.

Migration and rollback: see DECISIONS D-240.
