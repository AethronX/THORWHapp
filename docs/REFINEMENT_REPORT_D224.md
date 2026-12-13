# D-224 refinement report

## Changes
| Screen | Problem | Fix |
|---|---|---|
| Home | «المتبقي لك» looked like the budget's remaining | «المتبقي هذا الشهر» + «باقي N يوماً», opens /why |
| Home | Mini cards had unequal heights | Every card has a second line (account count, or days left) |
| Home | Donut caption and category names were cut off | «المجموع»; rows full width with amount and % |
| Home | Saved % shown with an arrow in a warning colour | A ratio: no arrow, brand colour; order is income → spending → saved |
| Home EN | Equation line broke mid-phrase | Two halves that wrap as units |
| Budgets | Daily allowance and forecast came from income | `budgetPace`: from the budget, compared against the limit |
| Wealth | Spending forecasts copied from Budgets | Removed |

## Tests
- tsc clean, lint 0 warnings, jest 1053/1053 (new: 3 for `budgetPace`, 1 for the Budgets screen).
- The Android bundle builds (1600 modules).
- Web screenshots taken in light, dark and English. Before/after comparison: `docs/screens/d224-refine.png`.

## Not done / remaining
- Not tested on a real phone.
- The official OMR SVG sign still needs to come from the owner.
- Not yet done: a single transaction list across income, expense and transfer; a refund type (needs schema v5); a reorganised Insights screen; splitting `appController` (it is at the 700-line limit).
