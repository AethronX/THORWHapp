# THARWATI — Free vs Premium classification (D-180)

Columns: **Class** = Free forever / Premium / Future. **Dev** = effort to build what is missing (built = 0). **Ops** = running cost per user (on-device features cost nothing to deliver; a server or a paid API does).
**Method.** A feature is Premium only if (1) it gives clear extra value on top of a good free app AND (2) taking it away does not stop someone managing their money AND (3) it never hides data they already entered. Delivery cost alone is not a reason: an on-device feature that costs nothing to run is paywalled only for perceived value, so the bar is higher.

## Table
| Feature | Status | Class | Reason | User value | Retention impact | Dev | Ops | Suggested limit |
|---|---|---|---|---|---|---|---|---|
| Quick add, edit, delete, search, history | Built | **Free** | Core; never interrupted by a paywall | Very high | Very high | 0 | none | none |
| Custom categories | Built | **Free** | Essential | High | Medium | 0 | none | none |
| Category suggestion (own history) | Built | **Free** | Speeds recording; local, no cost | High | High | 0 | none | none |
| Income, auto-salary, copy last month | Built | **Free** | Core | High | High | 0 | none | none |
| Salary-cycle month | Built | **Free** | Makes the daily figure correct for most of the Gulf | Very high | High | 0 | none | none |
| «Left for you today» + why | Built | **Free** | The hook; explaining it builds trust | Very high | Very high | 0 | none | none |
| Month-end forecast, run-out dates | Built | **Free** | Part of the daily answer; paywalling it weakens the free hook | High | High | 0 | none | none |
| Budgets per category | Built | **Free** | Essential | High | High | 0 | none | none (weekly/rollover later = Premium) |
| Accounts + transfers (basic) | Built | **Free** | «Basic accounts and wallets» are essential | High | Medium | 0 | none | **raise free limit to 5** (today 3 in the draft table) |
| Fixed monthly payments (recurring) | Built | **Free** | «Basic recurring» is essential; recording itself is automated, not paid | High | High | 0 | none | **raise free limit to 15** (today 8) |
| Savings goals (first 3) | Built | **Free** | Core savings; motivates | High | High | 0 | none | 3 active goals |
| Savings goals beyond 3, goal images, automatic saving rules | Built / Not built | **Premium** | «Multiple goals» is the brief's own Premium example; no data is hidden | Medium | Medium | S–M | none | >3 active goals (existing ones stay) |
| Debts: record, pay, remaining | Built | **Free** | Core; people in debt need it most | High | Medium | 0 | none | none |
| Debt payoff strategies (snowball/avalanche comparison) | Not built | **Premium** | Real extra analysis | Medium | Medium | M | none | — |
| Assets + net worth (current) | Built | **Free** | Basic picture | Medium | Medium | 0 | none | none |
| Net-worth history and trend | Built | **Premium** | Ongoing insight; current value stays free | Medium | High (a number that moves) | 0 | none | history beyond 3 months |
| Investments ledger + decision journal | Built | **Free (3 holdings) / Premium beyond** | Education-first; heavy users pay | Medium | Medium | 0 | none | 3 holdings (today 1) |
| Analytics: category split, month trend (3 mo) | Built | **Free** | Essential summaries | High | High | 0 | none | 3 months |
| Analytics: 6+ month history, weekday habit, calendar heat-map, unusual-spend, comparisons | Built | **Premium** | «Detailed historical comparisons» | Medium–High | High | 0 | none | beyond 3 months (data stays visible in lists) |
| Summary page, weekly review | Built | **Free** | Retention drivers | High | Very high | 0 | none | none |
| Rule-based insights + guidance | Built | **Free** | Trust and habit; zero cost | High | High | 0 | none | none |
| «Ask Tharwati» (rule-based, on-device) | Built, limited | **Free** | It is not an LLM; selling it as «AI» would be misleading | Medium | Medium | 0 | none | none |
| LLM assistant, deeper insights | Not built | **Future → Premium** | Needs server + model cost + privacy decision | High | High | L | **high** | usage cap per month |
| Money leaks (itemised) | Built | **Premium** | Actionable saving ideas; the total stays free | High | Medium | 0 | none | 1 line free (as built) |
| Persona, freedom days, readiness, principles, calculators, seasons | Built | **Free** | Education builds trust; costs nothing | Medium | Medium | 0 | none | none |
| «For you» feed | Built | **Free** | Engagement | Low–Med | Medium | 0 | none | none |
| Local notifications (payday, bills, review, log) | Built | **Free** | «Essential notifications» | High | Very high | 0 | none | none |
| Smart alerts beyond essentials (unusual spend, budget run-out push) | Partial | **Premium** | Extra proactive layer | Medium | High | S | none | — |
| Backup/restore, JSON/CSV export (all data) | Built | **Free** | Data portability must never be paid | Very high (trust) | High | 0 | none | none |
| CSV import | Built | **Free** | Gets switchers started | High | High (activation) | 0 | none | none |
| Advanced reports (annual, cash-flow, PDF) | Not built | **Premium** | Clear extra value | Medium | Medium | M | none | — |
| App lock, hide amounts, delete all | Built | **Free** | Security is never a paid feature | High | Medium | 0 | none | none |
| Themes, text size, digits, language | Built | **Free** | Accessibility is never a paid feature | High | Medium | 0 | none | none |
| Extra visual customization (icons, app themes) | Not built | **Premium** | Pure preference | Low | Low | S | none | — |
| Receipt scanning, voice entry | Not built | **Future → Premium** | Needs OCR/speech service | High | High | L | high | monthly cap |
| Sync across devices, login | Not built | **Future** (the brief lists it as Free) | Needs backend; conflicts with the on-device promise | High | High | XL | high | — |
| Family finance | Not built | **Future → Premium** | Backend + accounts + permissions | High | High | XL | high | seats |
| Multi-currency accounts + rates | Not built | **Future → Premium** | Rates source + design | Medium (GCC expats) | Medium | L | low | — |
| Open banking, investment feeds | Not built (removed D-160) | **Future** | Regulated provider + server | High | High | XL | high | — |
| Tags, splits, attachments, subcategories | Not built | **Future** | Competitive parity; no data-hiding risk | Medium | Low–Med | M | low (attachments storage) | — |
| Encryption at rest | Not built | **Free** when built | Security is never paid | High (trust) | Medium | M | none | — |

## Reading the table honestly
1. **Premium today is thin.** Of what actually exists, only these are defensible Premium: money-leak lines, net-worth history, deeper analytics history, goals beyond 3, holdings beyond 3. Every «AI/OCR/voice/family» Premium candidate is **not built**. Selling a subscription on that would be selling promises; the product rules forbid it.
2. **Launch free.** The master switch stays off. The classification above is what turns on after launch, with a real trial, and it only ever limits **new** items or **deeper history views**: nothing the user entered is deleted or hidden.
3. **Changes proposed to the draft limits (D-179), not yet applied:** accounts free 3 → 5; fixed payments free 8 → 15; holdings free 1 → 3; add goals>3, analytics history >3 months, net-worth history >3 months. Reason: the brief lists basic accounts and basic recurring as essential; 3 accounts and 8 recurring items would hit ordinary users early and feel like a squeeze.
4. **«Data synchronization and account access» as Free** is impossible today (no backend). It is listed as Future; backup/restore is the free substitute.
