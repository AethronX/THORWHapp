# D-225 — Final product completion report

Branch `claude/great-brown-kz81yw`. Commits `d92cdad`, `69b4e4d`, `2ff4938`, plus the commit that adds this report.

## Status

| Part | Status |
|---|---|
| P1 Home vs Budgets "remaining" | Done: documented, separate labels and tests |
| P2 Transaction history and refunds | Done, with limits listed below |
| P3 Insights | Done |
| P4 Currency formatting | Formatting done; **official OMR SVG not done** (owner must supply it) |
| P5 Controller split | Partly done |
| P6 Reconciliation tests | Done |
| P7 Real-device QA | **Not done: no device in this container** |

## Verification (all run on the final code)

- `npx tsc --noEmit`: clean.
- `npx expo lint`: 0 errors, 0 warnings.
- `npx jest`: 84 suites, **1082 tests passed** (1053 before D-225).
- `npx expo export -p android`: bundles (1605 modules).
- Web build: screenshots of Activity and Insights in light, dark and English, in `docs/screens/d225-*.png`.

## Database migration

**Schema v4 → v5** (`src/data/schema.ts`). It only adds things; no existing row changes.

```sql
ALTER TABLE expenses ADD COLUMN kind TEXT NOT NULL DEFAULT 'expense' CHECK (kind IN ('expense','refund'));
ALTER TABLE expenses ADD COLUMN refund_of INTEGER REFERENCES expenses(id) ON DELETE SET NULL;
CREATE INDEX idx_expenses_refund_of ON expenses(refund_of);
```

How refunds are stored:
- Every existing row becomes `kind = 'expense'`, with its amount unchanged (tested).
- Amounts stay positive on disk. Every SUM goes through `SIGNED_EXPENSE()`, so a refund subtracts. This covers monthly totals, totals before a date, category spending and account balances.
- Deleting the original expense keeps its refund (the link becomes NULL). Money is never silently dropped.

## P1 — the two "remaining" figures

See `docs/FIGURES.md`.
- Home: income + carry-over − spending.
- Budgets: limits − spending in limited categories.

Both are correct. They answer different questions and now carry different labels. Budgets' daily allowance comes from the budget (D-224 `budgetPace`).

Budgets and Insights now share one "near the limit" rule (`NEAR_AT` = 80%), so a category can't read "near" on one screen and "within" on the other.

## P2 — transaction history

- **Activity** shows one list of income, expenses, refunds and transfers (`domain/transactions.ts` → `buildTransactions`).
  - It is grouped by day and searchable.
  - Filters: type, category, account and period.
- **Ordering:** newest day first. Within a day: income, then refunds, then expenses, then transfers.
- **Refunds:**
  - Open an expense, then «سجّل استرجاع» (record a refund). It is pre-filled with what is left to refund and cannot go over it.
  - A refund can be edited and deleted (with undo). It shows a refund tag and a green «+».
  - It goes back to the account and category of the original expense.
- **Transfers** move money between two accounts. They are never counted as income or spending (tested).
- **Day totals and the month figure** are net spending.

## P3 — Insights

New "Month report" (`features/analytics/InsightsReport.tsx`, logic in `domain/monthReport.ts`):
- **Income vs spending:** income, spending and the difference. The savings rate shows only when there is income; otherwise the screen says to add income.
- **Categories vs last month:** the four biggest changes.
  - While the month runs, both months cover the same number of days, and the screen says so.
  - Once the month ends, whole months are compared.
- **Budget performance:** how many budgets are within, near or over the limit, plus the budgets that need attention first, with bars.

These come on top of what was already there: the spending trend, history, health score, patterns and forecast.

Every figure comes from stored rows; there are no estimates.

## P4 — currency

- **Formatter:** formatting is centralised in `formatMoney` (`ui/format.ts`), used everywhere through `useUi().money`.
  - Onboarding is the only direct caller, because it runs before settings load.
  - Precision follows the currency: OMR/KWD/BHD 3, USD 2, DJF 0.
  - Arabic puts the number in LRM marks with the symbol after it; English puts the symbol first.
  - Accessibility labels read the symbol as words.
  - The new deltas in Insights use the same formatter for their sign (`money(x, true)`).
- **Not done — official OMR SVG.** The symbol is still drawn by the bundled font (D-044). The official file from the Central Bank of Oman could not be reached from here, and the brief forbids drawing or inventing it. **Needed from the owner:** the official SVG file. Once received, it replaces the font glyph in one place.

## P5 — module split

`state/appController.ts` went from 699 to 487 lines. It now delegates to:
- `state/appState.ts`: the state shape and initial state;
- `state/monthLoader.ts`: loading a month and reading settings.

Business logic is pure domain modules with no UI imports, enforced by `__tests__/structure.test.ts`:
- transactions (`domain/transactions.ts`);
- budget maths (`domain/analytics.ts` `budgetPace`, `domain/monthReport.ts`);
- reports (`domain/monthReport.ts`);
- wealth (`domain/wealth`);
- analytics (`domain/analytics.ts`).

**Not done:** the controller still holds all command methods, such as add, edit and delete. Splitting them into per-area command files is possible, but it touches every screen and gives no user-visible gain. It is listed as follow-up rather than forced.

## P6 — new tests

| File | Tests | Covers |
|---|---|---|
| `__tests__/refunds.test.ts` | 7 | v4→v5 migration keeps rows; totals, limits, balances, net worth; refund bounds; unlinked refund; negative net month |
| `__tests__/transactions.test.ts` | 3 | ordering; transfers not income or spending; filters |
| `__tests__/reconciliation.test.ts` | 7 | balances from records; assets − liabilities = net worth; transfers neutral; monthly totals; Home vs Budgets definitions; zero and negative balances; currency precision |
| `__tests__/monthReport.test.ts` | 4 | savings rate; same-days comparison; salary-day cycle; budget state rule |
| `__tests__/screensCleanup.test.tsx` | +1 | Insights report renders the right figures |
| `__tests__/transferEdit.test.tsx` | 7 | repository transfer edit (moves money once, keeps the id, same rules); edit from Activity; same-account refused; delete + Undo; missing transfer; new expense → refund; + menu refund entry |
| `__tests__/analytics.test.ts` | (D-224) | `budgetPace` |
| changed: `ui.test.tsx`, `financeEngine.test.ts` | — | the unified list includes income; a negative net month is allowed |

## Modified modules

- **data:** `schema.ts`, `repository.ts`, `accountsRepository.ts`
- **domain:**
  - changed: `models.ts`, `smart.ts`, `habit.ts`, `financeEngine.ts`
  - new: `transactions.ts`, `monthReport.ts`
- **state:**
  - changed: `appController.ts`, `selectors.ts`
  - new: `appState.ts`, `monthLoader.ts`
- **features:**
  - changed: `expenses/ExpensesScreen.tsx`, `expenses/ExpenseFormScreen.tsx`, `expenses/BudgetsScreen.tsx`, `analytics/AnalyticsScreen.tsx`
  - new: `analytics/InsightsReport.tsx`
- **i18n:** `ar.ts`, `en.ts` (same keys)

## Open issues (not hidden)

1. **Official OMR SVG**: needs the file from the owner.
2. **Real-device QA (P7) has not been done.** No iOS or Android device or simulator here. It covers RTL/LTR, light/dark, safe areas, keyboard, scrolling, long numbers and small screens. Checked only on the web build in a 390-px browser and by unit tests.
3. **Income has no day.** Income entries belong to the month, so the unified list shows them on the first day of the cycle.
4. ~~Transfers can't be edited~~ **Done (follow-up).** A transfer has its own screen (`/transfer/<id>`, `features/accounts/TransferFormScreen.tsx`). It opens from Activity and from the recent transfers on Accounts. You can change the amount, the two accounts, the date and the note, or delete it with Undo. The same rules as adding apply: two different accounts and an amount above zero. A deleted transfer shows a clear message.
5. ~~No button for a refund with no matching expense~~ **Done (follow-up).** There are two ways in:
   - the + menu (long press): «استرجاع بدون مصروف مسجّل» (refund with no recorded expense);
   - on a new expense, «هذا مبلغ رجع لي (استرجاع)» (this is money back), which keeps the amount already typed.
6. **Command methods** are still in `appController.ts` (see P5).
