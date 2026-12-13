# Figure definitions (D-225)

Every number the app shows on Home, Budgets, Insights and Wealth, how it is calculated, and the test that pins it. All amounts are whole minor units (OMR = 3 decimals). Refunds count as negative spending. Transfers between your own accounts are never income or spending.

## Why Home and Budgets showed two different "remaining" figures (P1)

The owner saw **2,144.950 on Home** and **28.950 on Budgets**. Both were correct. They answer two different questions.

| Screen | Label | Formula | Answers |
|---|---|---|---|
| Home | «المتبقي هذا الشهر» (left this month) | income this month + carry-over − spending this month (net of refunds) | How much of this month's money is not spent yet? |
| Budgets | «المتبقي من ميزانيتك» (left in your budget) | Σ limits − spending in limited categories only | How much is left inside the limits I set? |

Illustrative example (made-up numbers that produce the same two figures): income 2,300 and limits of 160 in total. If 155.050 was spent and 131.050 of it was in limited categories, then:
- Home shows 2,300 − 155.050 = 2,144.950.
- Budgets shows 160 − 131.050 = 28.950.

**What changed:**
- In D-224 the Home label stopped saying «المتبقي لك» (left for you). It now says «المتبقي هذا الشهر» (left this month), and it opens «ليش هذا الرقم؟» (why this number?), which shows the sum.
- Budgets' daily allowance and month-end projection now come from the budget (`budgetPace`), not from income. Before, the screen put an income-based figure (100.786 a day) next to a budget remainder of 28.950.

**Tests:** `__tests__/reconciliation.test.ts`, «Home «left this month» and Budgets «left in your budget» are two figures with two definitions».

## Definitions

| Figure | Where | Source | Test |
|---|---|---|---|
| Spending this month | Home, Activity, Insights | `expenseTotal` = Σ expenses − Σ refunds (SQL `SIGNED_EXPENSE`) | refunds, reconciliation |
| Income this month | Home, Insights | `incomeTotal` | reconciliation |
| Left this month | Home | `monthRemaining` = income + carry-over − spending | reconciliation |
| Left in budget | Budgets | Σ limits − spending in limited categories | reconciliation |
| Daily allowance (budget) | Budgets | `budgetPace`: floor(left in budget ÷ days left, today included), never below 0 | analytics |
| Safe to spend per day | Home, Insights | (available − spent − planned saving − bills still due) ÷ days left | safeToSpend tests |
| Savings rate | Insights, summary | (income − spending) ÷ income; not shown without income | monthReport |
| Category vs last month | Insights | same days of both cycles while the month runs; whole cycles once it ends | monthReport, screensCleanup |
| Budget state | Budgets, Insights | over if spent > limit; near if spent ≥ 80% of limit (`NEAR_AT`); else within — one rule for both screens | monthReport |
| Account balance | Accounts | opening + income in − spending out (net of refunds) ± transfers | reconciliation |
| Net worth | Wealth | assets (accounts ≥ 0 + manual assets) − liabilities (negative accounts + debts) | reconciliation |

## Rules the tests hold

- Assets − liabilities = net worth, including zero and negative balances.
- A transfer changes two account balances and nothing else: not income, not spending, not net worth.
- A refund lowers spending, a category's used budget and the account's outflow, once each. It can never exceed what was paid on the linked expense.
- SQL monthly totals equal the in-memory totals.
- Formatting keeps each currency's precision: OMR/KWD 3, USD 2, DJF 0.
- The app never edits a user's row to make figures agree. The calculations are fixed instead.
