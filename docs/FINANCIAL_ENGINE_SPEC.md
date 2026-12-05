# Financial Engine Specification

> **Canonical engine contract.** Derivations and independent reference values stay in `docs/FINANCE_FORMULAS.md`. This file defines the **rules** every money computation must follow, and catalogues where each computation lives.

## 1. Money representation (binding)

| Rule | Detail | Enforced in |
|---|---|---|
| M1 | Every stored or exchanged amount is an **integer in minor units** of its currency (OMR: 1 rial = 1000 baisa) | Schema `INTEGER` + `CHECK`; `positive()` in the repository |
| M2 | User input is parsed **from the string** straight to minor units. No float is ever produced | `core/amountParser.ts::parseAmount` |
| M3 | Exponents are ISO 4217 (OMR, KWD, BHD, JOD, IQD, TND, LYD = 3; DJF, KMF = 0; others = 2) | `core/currency.ts` |
| M4 | Inputs are capped at 999,999,999 major units, so all sums stay far below 2^53 | `MAX_MAJOR_AMOUNT` |
| M5 | A product that can exceed 2^53 (quantity × price) uses **BigInt** `mulDivRound` | `domain/ledger.ts` |
| M6 | Amounts in **different currencies are never added** without an explicit, stored conversion | `totalsByCurrency` (holdings); §4 for the future |
| M7 | Display formatting never feeds back into stored values | `ui/format.ts` is display-only |

## 2. Rounding

| Situation | Mode | Function |
|---|---|---|
| General result of a computation | Half away from zero, **once**, at the end | `financeEngine.roundMinor` |
| Amount the user must pay in to reach a target | **Up** (ceil, ignoring 1e-6 float noise), so following the advice actually reaches the goal | `ceilMinor` via `requiredMonthlySaving` |
| Quantity × price | Half away from zero, exact (BigInt) | `ledger.mulDivRound` |
| Rounding to whole major units for suggestions | Nearest major unit | `profile.roundMajor` |

## 3. Where floating point is allowed (and only there)

Floats are allowed **only for projections and ratios that are never stored as money**:
- **Compound growth and annuities:** `futureValue`, `requiredMonthlySaving`, `realValue`, `costOfWaiting`, `feeImpact`, `purchasingPower`.
- **Rates and shares:** `savingsRate`, `goalProgress`, health-score weights, feed scores, category shares.
- **Daily-pace extrapolation:** `projectMonthEndSpending`, `budgetOutlook`, `goalEta`.

Each such result is rounded **once** to integer minor units through `roundMinor` or `Math.round` before it reaches the UI. The UI labels it as an estimate or forecast.

**Proposed hardening (Phase 0, no behaviour change).** Route the remaining bare `Math.round` calls on money in `analytics.ts`, `forecast.ts`, `guidance.ts`, `principles.ts` and `selectors.ts` through one helper in a new `core/money.ts`. One rounding policy then lives in one place.

## 4. Multi-currency conversion (proposed, Phase 2)

- **Rate type:** integer `rate_e9` = (ledger-currency major units per 1 foreign major unit) × 10^9.
- **Conversion** (exact, BigInt, half away from zero):

  ```
  ledger_minor = round( original_minor × rate_e9 × 10^(exp_ledger) / (10^9 × 10^(exp_foreign)) )
  ```

  This is implemented as `mulDivRound` on BigInt numerator and denominator. It extends the existing ledger helper; nothing new is invented.
- **Source of rates:**
  - **user-entered or user-confirmed only**, stored with the transaction;
  - the app ships **no market data**;
  - bundled official peg values (several GCC currencies are pegged to USD) are an **owner decision**, and they must be verified against central-bank publications before shipping.
- **History is immutable.** Changing a rate later never changes past `amount_minor`.
- **Aggregation:** month totals use `amount_minor` (ledger currency). Per-currency breakdowns use `original_minor` grouped by `currency`.

## 5. Engine catalogue (as built)

| Module | Functions | Notes |
|---|---|---|
| `financeEngine.ts` | `roundMinor`, `sumMinor`, `netCashFlow`, `savingsRate`, `projectedCashBalance`, `futureValue`, `compareScenarios`, `realValue`, `requiredMonthlySaving`, `goalProgress`, `emergencyFund`, `debtPayoff`, `goalPace` | Pure; nominal APR compounded monthly; end-of-month deposits; before fees, taxes and inflation unless "real" |
| `analytics.ts` | `categoryBreakdown`, `change`, `projectMonthEndSpending`, `daysToNextPayday`, `daysUntilPayday`, `safeToSpendPerDay`, `daysLeftInMonth`, `healthScore`, `averageSpending` | Health score weights are documented heuristics, not a credit score |
| `forecast.ts` | `budgetOutlook`, `goalEta` | Readings of the user's own pace, never promises (D-062) |
| `wealth.ts` | `netWorth`, `payoffPlan`, `suggestedExtra` | Estimates flagged |
| `investing.ts` | `investReadiness`, `allocation`, `costOfWaiting`, `feeImpact`, `purchasingPower`, `lossAndRecovery` | Education; user-entered rates always shown next to 0 % (D-012) |
| `ledger.ts` | `mulDivRound`, `lineValue`, `position`, `totalsByCurrency` | BigInt; sells cannot exceed position |
| `smart.ts` | `detectRecurring`, `unusualExpense`, `weekdayPattern`, median helpers | Statistical; tolerance bands of 5 % and 15 % |
| `moneyMachine.ts`, `guidance.ts`, `principles.ts`, `persona.ts`, `seasons.ts` | Behavioural readings over the record | Explainable; each output carries its inputs |

## 6. Definitions (one definition per concept, D-042)

| Term | Definition |
|---|---|
| Net cash flow | Income recorded for the month − expenses recorded for the month (D-031). Not "money left" |
| Safe to spend today | (income − spent − planned saving − dues before payday) ÷ days left; never below 0. See `app/why.tsx` |
| Savings rate | net ÷ income, or `null` when income = 0 |
| Emergency fund target | Average essential monthly spend × target months (default 6) |
| Goal pace | Contributions in the last 90 days (or since start) as a monthly rate vs required monthly |

## 7. Not yet specified (needs owner input or external sources)

- **Zakat.** Requires a cited scholarly method (nisab basis, gold vs silver, lunar year, which assets count). Nothing is designed until the owner supplies or approves sources.
- **Loan payment treatment.** Expense, debt reduction, or both (cash view vs balance view).
- **Profit-rate (Islamic finance) products.** The current maths is nominal APR. Murabaha-style schedules need their own spec before any feature.

## 8. Verification

- Every function in §5 has unit tests (`__tests__/financeEngine.test.ts` and the others).
- Proposed additions ([TESTING_STRATEGY §4](TESTING_STRATEGY.md)):
  - property-based tests for M1–M6 (sum associativity, parse ↔ format round-trip, conversion monotonicity);
  - golden reference tables for FX conversion.
