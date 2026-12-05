# Phase 0 Completion Report — Foundation Stabilization

**Date:** 2026-12-05. **Baseline:** `79eb225`. **Branch:** `claude/great-brown-kz81yw`. **Decision:** D-066.

**Respected:**
- no DB migration;
- no change to financial logic;
- no security library;
- no UI change;
- no banking or cloud-AI integration;
- no subscription activation;
- no destructive command;
- no file deleted;
- no existing test modified.

## 1. Files changed

| File | Change | Why |
|---|---|---|
| `expo-app/package.json` | +2 dev dependencies (`eslint ^9`, `eslint-config-expo ~57.0.2`); +`lint` script | Task 3: the versions Expo SDK 57 itself requires |
| `expo-app/package-lock.json` | +233 packages (ESLint tree) | Same. **Verified:** 0 of 1,100 existing entries changed version or dev flag; `npm ci --dry-run` passes |
| `expo-app/eslint.config.js` | **New.** Expo's own flat-config template; ignores build output and `scripts/` | Task 3: safe lint configuration |
| `.github/workflows/ci.yml` | +1 step `Lint (report only)` with `continue-on-error: true` | Lint is visible in CI without blocking. `tsc` and `jest` stay the only gates |
| `expo-app/__tests__/precision.test.ts` | **New.** 17 characterization tests | Task 4: lock current money behaviour before any refactor |
| `docs/INDEX.md` | **New.** Official index; every doc labelled Canonical, Reference or Historical | Task 2 |
| `README.md` | +1 line linking to the index | Task 2 (original preserved) |
| `ARCHITECTURE.md` | +1 line saying it describes the Flutter app | Task 2 (original preserved) |
| `DECISIONS.md` | +D-066 | Task 2: record Phase 0 decisions |
| `docs/DECISION_LOG.md` | ADR-020 accepted, ADR-026 deferred, +ADR-027 (lint), +ADR-028 (restore validation), +O-8 | Task 2 |
| `docs/FOUNDATION_STABILIZATION.md` | **New** | Tasks 1, 5, 6 |
| `docs/CODE_QUALITY_PLAN.md` | **New** | Task 3 |
| `docs/FINANCIAL_PRECISION_REVIEW.md` | **New** | Task 4 |
| `docs/PHASE_0_COMPLETION_REPORT.md` | **New** (this file) | Task 7 |

**Not changed:**
- any file under `expo-app/src/`;
- any existing test;
- `app.json` and `eas.json`;
- the schema;
- the legacy Flutter files.

## 2. Checks executed (actual output)

| Check | Before (baseline) | After Phase 0 |
|---|---|---|
| `npx tsc --noEmit` | exit 0 | **exit 0** |
| `npx jest --ci` | 29 suites, **477/477** passed | 30 suites, **494/494** passed (477 existing + 17 new) |
| `npx expo-doctor@latest` | 19/21 passed; 2 not run (no network to `exp.host` or React Native Directory) | Unchanged (only dev dependencies added) |
| `npm run lint` (`expo lint`, scope `src/`) | not runnable (no config) | exit 1: **38 errors, 11 warnings** |
| `npx eslint .` (CI scope, incl. tests) | not runnable | **38 errors, 50 warnings**; `precision.test.ts`: 0 |
| `npm ci --dry-run` on the new lockfile | — | exit 0 |
| Lockfile integrity | — | 0 existing entries changed |
| Float vs exact integer brute force (`suggestedExtra`, `roundMajor` ×0.1 and ×1.5) | — | 0 mismatches: 1–3,000,000 exhaustive, plus 4,000,000 random samples × 3 units |

## 3. Findings that need action (reported, not fixed: regression risk or out of Phase 0 scope)

| # | Finding | Severity | Evidence | Proposed fix |
|---|---|---|---|---|
| F0-1 | **Restore accepts fractional values in integer columns not named `*_minor`** (`quantity_micro`, `annual_rate_bp`, `due_day`). The ledger then throws on that holding | Medium (needs a corrupt or edited backup) | Probe: `parseBackup → ok: true`; `position → LedgerError('invalid')` | ADR-028: integer-column whitelist, test first |
| F0-2 | **App-lock gating reads refs during render** (`_layout.tsx`), flagged by the React Compiler rules | Medium (security-relevant code path) | ESLint `react-hooks/refs` at L65 and L100 | First lint-fix PR, with lock-flow UI tests |
| F0-3 | 35 further React Compiler rule violations (animation, onboarding) | Low–medium | ESLint | CODE_QUALITY_PLAN §2 order |
| F0-4 | Investing calculators ignore Arabic-Indic digits in rate, year and fee fields | Low (UX; money amounts are fine) | `Number("٤") = NaN` in `invest.tsx` `num` | One `parseDecimalInput` in `core/` |
| F0-5 | Five spellings of minor-unit rounding; `roundMinor` vs `Math.round` differ for negatives (all inputs are ≥ 0 today) | Low (latent) | `precision.test.ts` documents it | ADR-026, behind the new tests |
| F0-6 | `sumMinor` has no overflow assertion (~9,007 maximal amounts needed to overflow) | Very low | Review §5.2 | One-line assertion |
| F0-7 | Expo Doctor's two network checks were not verifiable here | Unknown | `ENOTFOUND exp.host` | Re-run on an online machine |

## 4. Remaining risks
1. **Lint is not a gate yet.** New code could add violations until the 38 errors are fixed and `continue-on-error` is removed.
2. **No device testing.** Everything above ran on the host (Node, sql.js, Testing Library). The release gate is still `THARWATI_QA.md` on a physical Android and iPhone.
3. **DB not encrypted; no Android FLAG_SECURE.** These are unchanged by design (Phase 1, needs approval).
4. **The Flutter app is still at the root and in CI.** It is harmless to Expo builds (verified), but it costs CI time. Archiving waits for O-8.
5. **`npm audit` advisories pre-date Phase 0.** The counts are identical before and after the ESLint install, measured on the baseline lockfile and on the new one:
   - whole tree: 39 (31 moderate, 7 high, 1 critical);
   - `--omit=dev`: 37 (29 moderate, 7 high, 1 critical).

   **ESLint added none.** Most sit in the Expo / React Native tooling tree. It has not yet been analysed which of them, if any, reach the shipped JS bundle. That analysis is Phase 1 step 1.4. No `npm audit fix` was run: it can upgrade SDK-pinned packages.

## 5. Recommended next phase

**Phase 0.5 — "Fix what Phase 0 found"** (small, test-first, no new dependencies, no schema change):
1. F0-1: restore integer validation (ADR-028).
2. F0-2: app-lock gating without render-time refs, plus lock-flow tests.
3. F0-4: unified decimal input parser.
4. F0-6: `sumMinor` assertion.
5. Split `ui/components.tsx` behind a barrel (moves only).

**Then Phase 1 (security hardening)**, which needs your approval of new native dependencies:
- `expo-screen-capture`;
- `expo-secure-store` plus SQLCipher;
- the iCloud decision (O-7).

**Phase 1 does not start without your approval.**
