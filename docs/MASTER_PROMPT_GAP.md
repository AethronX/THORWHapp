# Master Product Evolution prompt — gap analysis against the code (D-172)

Read from the repository on 2026-12-10. Status words: **Done** (code + tests), **Partial**, **Missing**, **Needs external service / owner decision**. Nothing here was tested on a real phone.

The audit reports the prompt asks for already exist (`THARWATI_AUDIT.md`, `PROJECT_AUDIT.md`, `DATABASE_ARCHITECTURE.md`, `THARWATI_SECURITY_AUDIT.md`, `IMPLEMENTATION_ROADMAP.md`); this file only maps the *new* prompt onto them.

## The architectural fact that decides most rows
Tharwati is **offline-first with no backend and no account**: data lives in on-device SQLite, nothing is sent anywhere (the privacy promise). Everything the prompt puts "behind a secure backend" (AI, server-side entitlements, sync, family sharing, bank links) needs a server that does not exist. Building one changes the product's privacy promise — an owner decision, not an engineering detail.

## Feature groups
| Prompt area | Status | Notes |
|---|---|---|
| A. Income/expense add, edit, delete, search, history | Done | `expenses`, `incomes` tables; search in `domain/search.ts` |
| A. Categories | Done | custom categories; **no subcategories** |
| A. Internal transfers, accounts/wallets (B) | **Missing** | No `accounts` table; every expense/income is account-less. Largest structural gap; needs schema v4 (additive) + migration. Adds taps — conflicts with the owner's "fewest taps" rule unless one default account is invisible |
| A. Tags, attachments, split across categories | Missing | needs schema + UI |
| A. Recurring transactions | **Done (D-173)** | fixed monthly payments are recorded automatically; detection of unknown repeats stays as suggestions |
| C. Budgets (monthly, per category) | Done | weekly/custom periods, rollover: Missing |
| C. Salary-date cycle | Partial | month-based incomes; no custom period start |
| D. Daily available balance with explanation | Done | "why" page + `financeEngine` |
| E. Savings goals | Done | contributions, ETA, target date; images missing; Free-tier one-goal limit not enforced |
| F. Debts and instalments | Done | `debts`, `debt_payments`; payment schedule/reminders partial |
| G. Subscriptions | Partial | detected from the user's own history, labelled as such |
| H. Reports | Partial | monthly, categories, trends, week; annual, cash-flow, net-worth history missing |
| 4. Free / Plus / Pro | Partial | `plus.ts` + `billing.ts` (store adapter stub, honest "unavailable"); **client-side only; no Pro tier; no server validation** |
| 5. AI assistant | Partial | on-device rule-based Q&A (`ask.ts`), no LLM, no data leaves the phone. An LLM needs a backend + API key = owner decision |
| 6. Voice / receipt scanning | Missing | needs speech-to-text and OCR services |
| 7. Insights | Done | rule-based, transparent (`insights.ts`) |
| 8. Currencies | Partial | currency fixed after setup; no multi-currency accounts or exchange-rate history |
| 9. Family finance | Missing | needs backend |
| 10. Net worth | Partial | assets, debts, holdings; no history snapshots |
| 11. Bank integrations | Needs external service | removed in D-160 (needs licensed Open Banking provider + server); CSV import missing |
| 12. Design system | Done | brand kept |
| 13. Security | Partial | see `THARWATI_SECURITY_AUDIT.md`: DB not encrypted (F-05), Android FLAG_SECURE pending — both await owner approval |
| 14. Tests | Done | 828 tests incl. money edge cases; no integration/sync tests (no sync exists) |

## Update after D-173…D-175
Done since this analysis: fixed monthly payments (D-173), backup reminder (D-174), CSV import with duplicate detection (D-175). Still open for launch: accounts + transfers, salary-date cycle. Both change what a number means across the app, so they need a design decision first (see below), not a rushed patch.

- **Salary cycle:** today the month is the calendar month; the daily figure already counts days until payday and leftover carries over (D-153). A true 25th→24th period touches ~25 month-keyed places (budgets, forecast, guidance, assistant, reports). Safest path: one `cycle` module + every bucket going through it, behind tests with payday=1 proving nothing changes.
- **Accounts:** balances need a defined starting point (opening balance as of a date; incomes have only a month), otherwise a shown balance would be an estimate presented as a bank balance — which the product rules forbid.

## Suggested order (safe, additive, no backend)
1. Accounts + transfers (hidden default account; one-tap "transfer") — P1.
2. Recurring transactions that actually auto-post — P1.
3. Salary-date budget cycle — P1.
4. Annual report + net-worth snapshots — P2.
5. CSV import/export round-trip — P2.
Then, only after owner decisions: backend, AI, voice/receipt, family, bank link.

## Decisions only the owner can make
1. Keep "everything stays on your phone" (then no server AI/sync/family), or accept a backend?
2. Add accounts/transfers now, given the extra taps it costs?
3. Add the Pro tier and a store billing adapter (needs a development build and store products)?
