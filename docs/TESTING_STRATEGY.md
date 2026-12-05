# Testing Strategy

Consolidates the root `TESTING.md` and `docs/THARWATI_QA.md` (device checklist, kept as is).

## 1. Current state (measured 2026-12-05)

- `npx tsc --noEmit`: clean.
- `npx jest --ci`: **29 suites, 477 tests, all passing**.
- CI (`.github/workflows/ci.yml`) runs both on every push to `main` or `claude/**` and on PRs. It also runs the legacy Flutter job.

| Layer | What | Files |
|---|---|---|
| Domain unit | Pure functions with reference values | `financeEngine`, `analytics`, `forecast`, `ledger`, `investing`, `smart`, `guidance`, `principles`, `persona`, `feed`, `ask`, `search`, `smsParse`, `textEntry`, `backup`, `plus`, `wealth`, `moneyMachine`, `safeToSpend`, `insights`, `core` |
| Data | Real SQLite (sql.js): migrations, constraints, restore | `data`, `dataV2`, `restore`, `dst` |
| Integration | `AppController` + SQLite + frozen clock | `appController.test.ts` |
| UI | Render and interaction with Testing Library, RTL, frozen system time | `ui.test.tsx` |
| Design system | Contrast ratios, tokens | `designSystem.test.ts` |
| Performance | Selector cost on a large synthetic history | `perf.test.ts` |

**Test data rule:** all fixtures are synthetic. Real financial data is never used (owner rule).

## 2. Gaps

| Gap | Risk | Plan |
|---|---|---|
| No lint | Style drift, hook mistakes | Phase 0.1 |
| No device E2E | Native-only bugs (lock, share sheet, SQLite on device, fonts) | One smoke flow with Maestro (YAML, runs on EAS or locally) — new dev tool, owner approval |
| No property-based tests for money | Edge cases in parse, format and convert | Add `fast-check` (dev dependency) for M1–M6 invariants |
| No restore fuzzing | Malformed backup crashes | Phase 1.4 |
| No migration test from *every* old version for each new step | Upgrade data loss | Rule: each new step adds a v1 → vN and v(N−1) → vN test on populated DBs |
| No coverage threshold | Silent erosion | Report coverage; set the threshold at the current level, never lower |
| Device QA never executed | Launch blocker (F-14) | `THARWATI_QA.md` on one Android and one iPhone before release |

## 3. Rules for every change

1. New domain logic ships with unit tests that include boundary values: 0, 1 minor unit, the maximum amount, month ends, leap years, DST (`dst.test.ts` pattern).
2. New SQL ships with a data test on sql.js.
3. New screens get a render test with an RTL check and stable `testID`s.
4. Bug fix = failing test first, then the fix.
5. Never skip, disable or loosen a test to get green.
6. Run `npm run check` (tsc + jest) before every push.

## 4. Money invariants to test as properties

- `parseAmount(format(x)) == x` for every currency exponent.
- `sumMinor` is exact and order-independent for safe integers.
- FX conversion (Phase 2):
  - monotonic in amount and rate;
  - the round trip is within 1 minor unit;
  - never produces a float.
- `requiredMonthlySaving × months ≥ remaining` (following the advice reaches the goal).
- Ledger:
  - position never goes negative;
  - `mulDivRound` equals the BigInt reference.

## 5. Release test gate

A store build requires all of:
- CI green;
- device QA checklist signed;
- Phase 1 security checks verified on devices (or explicitly waived by the owner, with honest copy).
