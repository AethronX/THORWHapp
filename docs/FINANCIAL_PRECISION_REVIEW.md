# Financial Precision Review — Phase 0

**Date:** 2026-12-05. **Baseline:** `79eb225`.
**Scope:** every place the Expo app creates, converts, rounds, sums, formats, stores or restores money.

**No calculation was changed.** The review only **added** `expo-app/__tests__/precision.test.ts` (17 tests), which locks today's behaviour. A later refactor must keep those tests green to prove it changed nothing.

## 1. Method

1. Grepped `src/` for every numeric conversion and rounding call:
   - `parseInt`, `parseFloat`, `Number(`, `toFixed`;
   - `Math.round`, `Math.floor`, `Math.ceil`, `Math.pow`, `10 **`, `minorPerMajor`;
   - `BigInt`, and float multipliers such as `* 0.1`.
2. Read each site and classified it as **stored money**, **displayed money**, **projection or estimate**, **ratio** or **non-money**.
3. Checked suspicious float sites against **exact integer arithmetic** by brute force:
   - every value from 1 to 3,000,000 minor units;
   - plus 4,000,000 random samples spread up to the input cap (999,999,999,000 minor), for each of the units 1, 100 and 1000.
4. Probed the restore path with a crafted backup in a throw-away test, which was deleted afterwards.
5. Wrote characterization tests for the behaviour that must not drift.

## 2. Verdict

| Area | Verdict |
|---|---|
| Stored money is integer minor units | ✅ Verified: schema `CHECK`s; repository `positive()` uses `Number.isSafeInteger` |
| Input parsing is float-free | ✅ Verified: `parseAmount("0.1")` = 100 baisa exactly; `"999999999.999"` = 999,999,999,999; locked in tests |
| ISO exponents (OMR, KWD, BHD, JOD, IQD, TND, LYD = 3; DJF, KMF = 0; others = 2) | ✅ Verified and locked |
| BigInt for products that can pass 2^53 | ✅ `mulDivRound` matches an independent BigInt reference on 20,000 random cases, including products up to ~4×10^18; it throws instead of returning an unsafe number |
| Displayed money | ✅ `formatMoney` uses integer `floor` and `%`; its digits equal `minorToDecimal` for every exponent (tested on 3,011 values each) |
| Projections use floats, rounded once | ✅ As specified in FINANCIAL_ENGINE_SPEC §3; outputs are labelled as estimates |
| Restore of a backup file | ⚠️ **Gap confirmed** (§5.1) |
| Duplicated logic | ⚠️ Several duplicates (§4). All consistent today except the number-input parsers (§4.3) |

## 3. Rounding inventory

| Function / site | Policy | Inputs seen today | Notes |
|---|---|---|---|
| `financeEngine.roundMinor` | Half away from zero | Signed | The canonical general rounding |
| `financeEngine.ceilMinor` (private) | Ceil, ignoring float noise below 1e-6 | ≥ 0 | Used by `requiredMonthlySaving`. Test: `saved + pay×months ≥ target` and `saved + (pay−1)×months < target` on 5,000 cases |
| `ledger.mulDivRound` | Half away from zero, BigInt | Signed | Exact |
| `profile.roundMajor` | `Math.round(minor/per)×per` | ≥ 0 | Equals exact half-up for ×0.1 and ×1.5 inputs: 0 mismatches over 12 M checks |
| `wealth.suggestedExtra` | `ceil((m×0.1)/unit)×unit` | ≥ 0 | Equals the exact integer ceiling: 0 mismatches (brute force plus 60,000 locked test cases) |
| Bare `Math.round` on amounts: `analytics.ts:69, 183`, `forecast.ts:39, 59`, `guidance.ts:166, 210`, `principles.ts:96`, `smart.ts:251`, `selectors.ts:210`, `investing.ts:144, 154`, `financeEngine.ts:279` | Half toward +∞ | **All ≥ 0** today | **Latent divergence:** for negative inputs `Math.round(-1.5) = -1` but `roundMinor(-1.5) = -2`. Harmless while inputs stay non-negative; locked in tests |

**Duplicated rounding logic:** five spellings of "round minor units" exist. They agree on every input the app produces today. ADR-026 (one `core/money.ts`) stays **deferred** until it can be done with these characterization tests as the safety net.

## 4. Duplications

### 4.1 Power of ten
`minorPerMajor(c)` (integer loop) vs `10 ** exponent` in `domain/backup.ts:38` and `state/assistant.ts:287`. Results are identical for exponents 0–3.
**Recommendation:** use `minorPerMajor` everywhere.

### 4.2 Minor units → text (three implementations)
| Function | Output | Used for |
|---|---|---|
| `ui/format.formatMoney` | Grouped, padded, symbol, LRM | Screen |
| `domain/backup.minorToDecimal` | Padded (`12.500`) | CSV export |
| `core/amountParser.minorToEditable` | Trailing zeros trimmed (`12.5`) | Edit fields |

They are consistent: `parseAmount(minorToDecimal(x)) = parseAmount(minorToEditable(x)) = x`, and the digits of `formatMoney` equal `minorToDecimal`. This holds for exponents 0, 2 and 3 across the whole input range (locked).
**Recommendation:** extract one shared `splitMinor(minor, exponent) → { neg, major, frac }` later. Low value, low risk.

### 4.3 Decimal-number inputs for rates and years (inconsistent)
| Parser | Arabic-Indic digits (٤٫٥) | Range check |
|---|---|---|
| `core/percent.parsePercent` | ✅ normalised | 0–100, ≤ 2 decimals |
| `app/plan.tsx` `num` | ✅ via `normalizeDigits` | none |
| `app/invest.tsx` `num` (×2: cost-of-waiting and the fee/inflation/loss calculators) | ❌ `Number("٤")` is `NaN`, so the field is treated as empty | Second copy only |

**Effect:** in the investing calculators, a rate or year typed with an Arabic keyboard is silently ignored, so no result appears. Money amounts on the same screens use `parseAmount`, which is correct. **Not fixed in Phase 0** (it is UI input behaviour).
**Recommendation:** route all three through one `parseDecimalInput` in `core/`, with tests first.

### 4.4 Day arithmetic (not money, noted for completeness)
`seasons.daysBetween`, `assistant.daysIn`, `selectors.ts:285` and `:348`, `persona.ts:79` and `smart.ts:344` each compute day spans with `Math.round(ms / 86400000)`. They are DST-safe because they use UTC or noon dates (`dst.test.ts`).
**Recommendation:** one helper in `core/dates.ts`.

## 5. Unsafe conversions and gaps

### 5.1 Restore accepts fractional values in integer columns that are not `*_minor` (confirmed)
- `parseBackup` checks `Number.isSafeInteger` **only for columns ending in `_minor`**.
- A file containing `holding_txs.quantity_micro: 1.5`, `debts.annual_rate_bp: 12.5` or `debts.due_day: 3.7` passes validation. SQLite `INTEGER` affinity then stores a REAL, and the `CHECK (… >= 0)` constraints still pass.
- **Probe result:** `parseBackup(...) → ok: true`. `ledger.position(...)` on a fractional quantity **throws `LedgerError('invalid')`**.
- **Exposure:** only through a restored file that is corrupt or hand-edited (threat T7). Normal app writes always store integers.
- **Fix (next phase, ADR-028):** an explicit integer-column list per table in `parseBackup`, with a regression test written first. This is the **first recommended item** for the next phase.

### 5.2 `sumMinor` has no overflow guard
- Per-amount cap: 999,999,999,999 minor (OMR).
- 2^53 allows about **9,007** such maximal amounts before the sum stops being exact. Realistic data is many orders of magnitude below this.
- **Recommendation:** add a `Number.isSafeInteger` assertion on the result, which costs nothing.

### 5.3 Rates stored as basis points
`validDebt` converts with `Math.round(percent×100)` and rejects inputs more than 1e-6 away, so 4.35 % becomes 435 bp. Correct. Reading back divides by 100 into a float rate, which is used only in projections. ✅

### 5.4 Other `Number(...)` conversions
Route params (ids, category, budget focus) are checked with `/^\d+$/` first. CSV export reads integers from the DB. Theme colour parsing is not money. ✅

## 6. Multi-currency precision today
- Holdings keep their own currency. `totalsByCurrency` never adds across currencies (M6). ✅
- The ledger currency is locked once money exists (D-054), so no rescaling between 3-decimal and 2-decimal currencies can happen. ✅
- There is no FX anywhere, so no conversion precision exists to verify yet. The Phase 2 design is in FINANCIAL_ENGINE_SPEC §4.

## 7. Characterization tests added (`__tests__/precision.test.ts`, 17 tests, all passing)
1. ISO exponents and the OMR default and fallback.
2. Round-trips of `minorToDecimal` / `minorToEditable` through `parseAmount` for exponents 0, 2 and 3 (3,011 values each, edge values included).
3. The digits of `formatMoney` equal `minorToDecimal` for exponents 0, 2 and 3.
4. Negative signs in every converter.
5. Float-inexact decimals parse exactly; the cap and the too-many-decimals errors.
6. The input cap is far below 2^53 for every currency.
7. `roundMinor` vs `Math.round` divergence documented; agreement on non-negative inputs.
8. `mulDivRound` matches the BigInt reference (20,000 cases); half-away-from-zero cases; rejects non-integers and zero divisors.
9. `requiredMonthlySaving` reaches the target and is minimal (5,000 cases).
10. `suggestedExtra` matches the exact integer ceiling (60,000 cases).
11. `sumMinor` is exact and order-independent (5,000 amounts, BigInt reference).

All inputs are synthetic and seeded. No real financial data is used.

## 8. Prioritised recommendations (none applied in Phase 0)

| # | Change | Risk | Pre-condition |
|---|---|---|---|
| P1 | Integer-column validation in `parseBackup` (§5.1) | Low | Regression test with a crafted file |
| P2 | One `parseDecimalInput` for rate and year fields (§4.3) | Low | UI test typing Arabic digits |
| P3 | `sumMinor` safe-integer assertion (§5.2) | Very low | Existing tests |
| P4 | `core/money.ts`: one home for rounding (§3) | Low–medium | `precision.test.ts` stays green, unchanged |
| P5 | `minorPerMajor` everywhere; shared `splitMinor` (§4.1, §4.2) | Low | Same |
