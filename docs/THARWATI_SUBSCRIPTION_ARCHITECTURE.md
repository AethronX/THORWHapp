# THARWATI — Subscription architecture (D-180)

## 1. What exists (inspected)
- `domain/entitlements.ts`: tiers, per-tier limits, features table, `tierOf(plusEntitled)`, master switch (**off**), `TierRequiredError`. Enforced in `AppController` (`addAccount`, `addRecurringPlan`, `addHolding`) and by buttons. Tests: `entitlements.test.ts`, `plus.test.ts`.
- `domain/plus.ts`: legacy Plus config/product IDs, now reading the table.
- `state/billing.ts`: `Billing` interface and `noBilling` (nothing can be bought); `PlusScreen` says honestly it is unavailable.
- No RevenueCat, no store SDK, no backend, no webhooks, no secure storage. The entitlement flag in the database is a UI cache and **cannot be trusted** (a rooted phone can edit it).

## 2. Target states
`FREE`, `TRIAL`, `PREMIUM_MONTHLY`, `PREMIUM_ANNUAL`, `CANCELLED` (paid-through date still in the future → access continues), `BILLING_GRACE_PERIOD` (provider says grace → access continues), `EXPIRED` (→ Free behaviour). Access is decided by **`paidThrough`**, never by the state name: a cancelled or in-grace subscription keeps access until the provider's period end.

```
type Entitlement = { state; tier: 'free'|'plus'|'pro'; trialEndsAt?; paidThrough?; source: 'none'|'trial'|'store'; checkedAt }
tierOf(entitlement, now) -> tier   // single function; the rest of the app calls this
```
Today `tierOf(boolean)` becomes `tierOf(entitlement, now)`; limits table, controller checks and screens do not change.

## 3. Components
1. **Entitlement store** (on device, SQLite settings): last known entitlement + `checkedAt`, used offline; stale beyond a configured window (e.g. 7 days of paid-through) never *removes* data, only drops to Free behaviour for new premium-only items.
2. **Provider adapter** behind the existing `Billing` interface: `prices()`, `purchase()`, `restore()`, `entitlement()`. Never simulates a purchase: if the store says no, the result is no.
3. **Trial service** (phase 1 local, phase 2 server-confirmed): see `THARWATI_TRIAL_EXPERIENCE.md`.
4. **Limited-mode registry**: each Premium-only feature declares `read-only` or `manage-existing`; a test fails if any is missing.

## 4. Provider decision
| Option | Server validation | Own backend needed | Notes |
|---|---|---|---|
| **RevenueCat** (recommended) | Yes, as a service: receipts validated, webhooks, entitlements, restore, sandbox | **No** for validation; optional webhook consumer for analytics | Needs an EAS development build (not Expo Go); sends an anonymous app-user id + receipts to a third party → disclose; free below a revenue threshold (check current terms) |
| Direct StoreKit + Play Billing (`expo-iap`) | Only if we build a server (Apple App Store Server API, Google Play Developer API + RTDN) | Yes | More work, no third party |
| Client-only | No | No | Acceptable only for UI; fails the brief's «server-side validation» |

RevenueCat is **not used today**; adding it is a decision for the owner, not an assumption.

## 5. Server-side requirements (brief → reality)
| Requirement | How it is met |
|---|---|
| Server-side entitlement validation | RevenueCat (or own server) |
| Subscription status sync | SDK fetch on launch/resume + webhook to analytics if wanted |
| Restore purchases | Store/RevenueCat restore; already a button on the plan page |
| Trial eligibility | App-managed trial; phase 2 keyed to store account / app-user id on the provider side |
| Expiry, grace, cancelled | `paidThrough` rule above |
| Secure webhook handling | Only if an own endpoint exists: verify provider signature/auth header, idempotent by event id, no PII; none exists today |
| Sandbox/test | Apple sandbox, Google licence testers, RevenueCat sandbox; a checklist before any real sale (see `MONETIZATION.md` prerequisites) |
| Compliance | Apple/Google IAP for digital goods; subscription terms (price, period, renewal, cancel path) shown before purchase; privacy policy and store labels updated; no external payment links |

## 6. Build order (after approval)
1. Entitlement type + `tierOf(entitlement, now)` + limited-mode registry + tests (no UI change; switch still off). 2. Trial service local + the trial banner + two reminders. 3. Plan page: monthly/annual with store prices, monthly equivalent, annual saving, renewal terms. 4. Provider adapter + development build + sandbox tests. 5. Contextual prompts (see retention doc). 6. Turn the switch on for a staged rollout.

## 7. Risks
Local-only entitlements can be bypassed on rooted devices (accepted until the provider is in); reinstall can repeat a local trial (accepted, features cost nothing to run); changing from «free forever» to limits after launch hurts trust if limits hit existing users — hence limits only apply to **new** items and deep history.
