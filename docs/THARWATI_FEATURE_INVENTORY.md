# THARWATI — Feature inventory (D-180)

Read from the code on 2026-12-10 (`expo-app/src`, `schema.ts`, `docs/`). **Built** = code + tests exist. **Built, limited** = works but narrower than a competitor's version. **Planned** = written down, no code. **Not built** = nothing exists. Nothing is verified on a real phone; Expo Go + tests + web preview only.

## 0. Facts that decide the strategy
- **No backend, no account, no sync.** Data lives in on-device SQLite; nothing is sent anywhere (the privacy promise, `PRIVACY_POLICY_AR.md`). Anything that says «server», «account», «sync», «webhook» in the brief does not exist today.
- **No store billing.** `Billing` is an interface with `noBilling` (nothing can be bought). No RevenueCat, no StoreKit/Play Billing, no `expo-secure-store`. Expo Go cannot run store billing; a development build is required.
- **Entitlements exist client-side only** (`domain/entitlements.ts`, D-179): tiers `free|plus|pro`, limits table, master switch **off** (everyone has everything today). Pro has no feature of its own.
- **Usage analytics are on-device only** (`domain/events.ts`, D-081): counts per day, never sent. Nobody can see DAU/retention across users today.
- **AI is rule-based and local** (`ask.ts`, `insights.ts`, `guidance.ts`, `feed.ts`); there is no LLM, no OCR, no voice.

## 1. Data model (SQLite, schema v4)
`settings`, `categories`, `expenses` (+`account_id`), `incomes` (+`account_id`), `budgets`, `goals`, `goal_contributions`, `debts`, `debt_payments`, `assets`, `holdings`, `holding_txs`, `accounts`, `transfers`. Money is integer minor units. Backup/restore covers all tables.

## 2. Features that exist
### Recording
| Feature | Where | Status |
|---|---|---|
| Quick add (keypad, category chips, date, note, free-text «قهوة 1.5») | `QuickAddScreen`, `textEntry.ts` | Built |
| Edit / delete expense, search, history list | `ExpenseFormScreen`, `ExpensesScreen`, `search.ts` | Built |
| Custom categories (no subcategories) | `CategoriesScreen` | Built, limited |
| Category suggestion from the user's own history | `smart.ts` `suggestCategory` | Built (local rules, not ML) |
| Income per month, copy last month, auto-salary | `IncomeScreen`, `autoPlans.ts` | Built |
| «Nothing spent today» check-in, rest days, usual-amount nudge | `habit.ts` | Built |
| Fixed monthly payments that record themselves | `RecurringScreen`, `recurringPlans.ts` (D-173) | Built (max 30) |
| Detected repeats («subscriptions») from own history | `smart.ts` | Built, limited (suggestion only) |
| CSV import with duplicate detection | `csvImport.ts` (D-175) | Built |
| Tags, attachments, split across categories, receipts, voice | — | Not built |
### Money picture
| Feature | Where | Status |
|---|---|---|
| «Left for you today» + explanation page | `financeEngine.ts`, `WhyScreen` | Built |
| Salary-cycle month (start day 1–28) | `core/cycle.ts` (D-176) | Built |
| Carry-over between months | `appController` | Built |
| Accounts (cash/bank/savings/card) + transfers | `AccountsScreen` (D-177) | Built (single currency, opening balance typed) |
| Budgets per category, run-out forecast | `BudgetsScreen`, `forecast.ts` | Built (monthly only; no weekly/rollover) |
| Month-end forecast | `selectors.monthEndForecast` | Built |
| Savings goals, contributions, ETA, pause | `GoalsScreen`, `forecast.ts` | Built (no images, no auto-save rules) |
| Debts, payments, interest, payoff view | `DebtFormScreen`, `WealthScreen` | Built |
| Assets + net worth + monthly history | `WealthScreen`, `netWorthHistory.ts` (D-179) | Built (history starts at install) |
| Investments ledger: buys/sells/dividends/fees + decision journal | `InvestScreen`, `ledger.ts` | Built (user-entered prices, no market feed) |
| Multi-currency accounts, exchange rates | — | Not built (currency fixed after setup; holdings carry own currency) |
### Understanding
| Feature | Where | Status |
|---|---|---|
| Analytics: category donut, 6-month trend, weekday habit, calendar heat-map, unusual spend | `AnalyticsScreen` | Built |
| Summary page (month at a glance) | `SummaryScreen` | Built |
| Weekly review | `ReviewScreen`, `weeklyReview.ts` | Built |
| Rule-based insights + next-step guidance with «why» and review date | `insights.ts`, `guidance.ts` | Built |
| «Ask Tharwati» Arabic Q&A over own numbers (on-device, rule-based) | `AskScreen`, `ask.ts` | Built, limited (fixed question patterns) |
| «For you» card ranked by learned interest | `feed.ts` | Built |
| Money leaks («where money slips») | `MoneyScreen`, `moneyMachine.ts` | Built (free tier: 1 line, when switch on) |
| Persona (how you spend), freedom days, readiness, principles, calculators, seasons | `PersonaScreen`, `FreedomScreen`, `investing.ts`, `principles.ts`, `seasons.ts` | Built |
| Annual report, cash-flow report, PDF report | — | Not built |
### Alerts and habit
| Feature | Where | Status |
|---|---|---|
| Local notifications: payday, due bills, weekly review, log nudge | `notifyPlan.ts`, `NotificationsScreen` | Built (local only; no push) |
| Backup reminder | `backupReminder.ts` (D-174) | Built |
### Trust, security, settings
| Feature | Where | Status |
|---|---|---|
| Backup/restore JSON (validated, all-or-nothing), CSV export | `exportData.ts`, `backupTables.ts` | Built |
| App lock (biometric), hide amounts | `lock.ts` | Built |
| Delete all data | `deleteAllData` | Built |
| Database encryption at rest, Android screen-capture block | — | Not built (owner approval F-05) |
| Arabic/English, RTL, Arabic digits, dark mode, text size, currency sign, country/weekend | `SettingsScreen` | Built |
| Onboarding + profile quiz, guide | `OnboardingScreen`, `GuideScreen` | Built |
### Subscription infrastructure
| Feature | Where | Status |
|---|---|---|
| Entitlement switchboard (tiers, limits) | `entitlements.ts` | Built, **switch off** |
| Plan page + purchase/restore calls | `PlusScreen`, `billing.ts` | Built UI; **no store adapter** — says honestly it is unavailable |
| Trial, subscription states, receipts, webhooks, restore across devices | — | Not built |

## 3. Planned or requested, not built
LLM assistant · receipt OCR · voice entry · sync · account/login · family space · open banking · automatic investment feeds · multi-currency + rates · tags/splits/attachments · weekly budgets and rollover · annual/PDF reports · encryption at rest · server analytics.
