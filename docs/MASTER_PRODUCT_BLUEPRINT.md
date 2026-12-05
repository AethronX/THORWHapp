# Master Product Blueprint

The capability map of the target product, with the **current status of every capability** taken from [PROJECT_AUDIT](../PROJECT_AUDIT.md).

Status key:
- ✅ exists and works;
- 🟡 partial;
- ❌ missing;
- ⛔ out of scope by owner policy (needs an explicit owner decision to change).

## 1. Pillars

```
          ┌────────────── Tharwati: Intelligent Financial Life ──────────────┐
 RECORD → UNDERSTAND → PLAN → PROTECT → GROW            + ASK (across all)
 capture   analytics   budgets  emergency  wealth         explainable,
 accounts  forecast    goals    privacy    investing      on-device
 currency  insights    debts    security   education      intelligence
```

## 2. Capability map

### 2.1 Record

| Capability | Status | Where / note |
|---|---|---|
| Fast expense entry (amount first, smart category) | ✅ | `app/quick-add.tsx`, D-026 |
| Edit / delete with undo | ✅ | D-043 |
| Categories (12 defaults, custom, archive) | ✅ | `schema.ts`, D-009 |
| Monthly income entries | ✅ | `app/income.tsx` |
| Income on a specific day | ❌ | Phase 3 |
| Accounts / wallets (cash, bank, card) and balances | ❌ | Phase 2 |
| Transfers between accounts | ❌ | Phase 2–3 |
| Per-transaction currency with a stored FX rate | ❌ | Phase 2 |
| Recurring rules (rent, salary, subscriptions) | 🟡 | Detected only (`smart.ts`); stored rules in Phase 3 |
| Bank SMS → candidate expense (share sheet, on-device) | 🟡 | Parser done (`smsParse.ts`), UI not wired; Phase 4 |
| Receipts / attachments | ❌ | Later; on-device files only |
| Tags, split transactions | ❌ | Later |
| Bank account linking | ⛔ | Owner rule: no invented banking integrations |

### 2.2 Understand

| Capability | Status | Where |
|---|---|---|
| Month overview, safe-to-spend today, "why" | ✅ | Home v2, `app/why.tsx` |
| Month-end forecast, pace warning | ✅ | `domain/forecast.ts` |
| By-category breakdown, trend, health score | ✅ | `app/(tabs)/analytics.tsx` |
| Patterns: recurring, unusual, no-spend calendar, weekday habit | ✅ | `domain/smart.ts` |
| Money leaks | ✅ | `domain/moneyMachine.ts`, `app/money.tsx` |
| Multi-currency totals with conversion | ❌ | Phase 2 |
| Cash-flow calendar (what lands and leaves on which day) | 🟡 | Upcoming payments exist; full calendar in Phase 4 |

### 2.3 Plan

| Capability | Status | Where |
|---|---|---|
| Budgets per category with run-out forecast | ✅ | `app/budgets.tsx`, D-062 |
| Goals: contributions, pace, ETA, pause | ✅ | `app/(tabs)/goals.tsx` |
| Onboarding plan (5 questions) | ✅ | `app/onboarding.tsx`, D-023 |
| Debts: payoff maths, upcoming dues | ✅ | `financeEngine.debtPayoff`, `app/debt/[id].tsx` |
| Loan payment counted as expense? | 🟡 | Open owner decision |
| Season funds (Ramadan, Eid, school) | ✅ | `domain/seasons.ts`, D-039 |
| Zakat helper | ❌ | Needs scholarly-sourced rules; not designed |

### 2.4 Protect

| Capability | Status | Where |
|---|---|---|
| Emergency fund target and progress | ✅ | `financeEngine.emergencyFund` |
| App lock (biometric / passcode), hide amounts | ✅ | `ui/lock.tsx`, D-029 |
| iOS app-switcher privacy cover | ✅ | `_layout.tsx` |
| Android screenshot protection (FLAG_SECURE) | ❌ | Phase 1, needs approval |
| Encrypted database | ❌ | Phase 1, needs approval |
| Backup / export / restore | ✅ | JSON + CSV; restore verified |
| Encrypted backup files | ❌ | Phase 1 (optional) |

### 2.5 Grow

| Capability | Status | Where |
|---|---|---|
| Net worth (assets − debts, estimates flagged) | ✅ | `app/wealth.tsx` |
| Investments ledger with decision journal | ✅ | `app/invest.tsx`, `app/holding/[id].tsx` |
| Readiness checks, concept lessons, calculators | ✅ | D-060 |
| Wealth principles checked against own data | ✅ | `app/principles.tsx` |
| Live market prices | ⛔ | No market data feed (owner rule: never invent; no external services) |
| Investment recommendations | ⛔ | Owner rule |

### 2.6 Ask (intelligence across pillars)

| Capability | Status | Where |
|---|---|---|
| Next best step with reason and "not now" | ✅ | `domain/guidance.ts`, D-032 |
| «لك» feed ranked by on-device learned interest | ✅ | `domain/feed.ts`, D-063 |
| Ask Tharwati: Arabic Q&A over own numbers (rule-based) | ✅ | `domain/ask.ts`, `state/assistant.ts` |
| Financial persona (behavioural, two gates) | ✅ | `domain/persona.ts`, D-052 |
| Local reminders (bill due, goal check-in) | ❌ | Phase 4, local notifications only |
| Cloud LLM | ⛔ | Owner rule. On-device model is a future option ([AI_ARCHITECTURE](AI_ARCHITECTURE.md)) |

## 3. Platform capabilities

| Capability | Status |
|---|---|
| Arabic + English, RTL, Hijri dates, Arabic-Indic digits | ✅ |
| 26 currencies, OMR default, official new signs | ✅ |
| Country → weekend (D-055) | ✅ |
| Light / dark / system theme | ✅ |
| Offline-first (offline-only) | ✅ |
| Tharwati+ paid tier | 🟡 (built, switched off, awaiting owner approval) |
| Accounts, server, sync | ⛔ |

## 4. Release gates

A public store release requires all of:
1. Device QA checklist passed (`docs/THARWATI_QA.md`);
2. Phase 1 security items either done or consciously waived by the owner, with honest store copy;
3. Privacy policy matches behaviour (`docs/PRIVACY_POLICY_AR.md`);
4. Owner approval to submit.
