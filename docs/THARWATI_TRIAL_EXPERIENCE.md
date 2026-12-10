# THARWATI — The 3-day trial (D-180)

**Status: designed, not built.** Nothing here is in the app yet; implementation starts after the strategy is approved.

## What the user gets
Full Premium for 3 days (72 hours), no card, no payment screen, no automatic charge. Starting it is one explicit tap on a Premium preview.

## Honest constraint: «no card» and «server-side abuse control»
- **Store-managed free trials** (Apple introductory offer, Google Play free trial) require the store account to have a payment method and convert to paid automatically unless cancelled. That contradicts «no upfront payment method» and «do not automatically charge».
- So the trial is **app-managed**: the app grants 3 days of entitlement itself. The only way to stop repeat trials across reinstalls and devices is a server that remembers who already used it. **There is no server today.** Until one exists:
  - Phase 1 (no server): the trial start is saved in the on-device database **and** in the OS secure store (iOS Keychain survives reinstall; Android Keystore-backed storage does not always). It stops casual repeats, not a determined user. The cost of that leak is small — the trial only unlocks features that cost nothing to run — and the guardrail is that Premium is not sold on server-costly features until a server exists.
  - Phase 2 (server or RevenueCat): eligibility keyed to the store account / anonymous app-user id, validated on the server. This is the «reasonable server-side eligibility control» of the brief.
- Verify current Apple (3.1.1/3.1.2) and Google Play subscription policies before shipping an app-managed trial; keep any in-app copy consistent with them.

## State machine (client now, server-confirmed later)
`FREE` → (tap «Try Premium free») → `TRIAL` (start, end = start + 72 h) → at end → `FREE` (graceful downgrade, flag `trialUsed`). From `FREE`/`TRIAL`/`EXPIRED`: explicit purchase → `PREMIUM_MONTHLY` / `PREMIUM_ANNUAL`.

## What the screen shows during the trial
«Premium trial — started Sat 12 Dec, 09:14 · ends Tue 15 Dec, 09:14 · 2 days 6 hours left». A line, always reachable from More, never blocking. Dates and remaining time are computed from the clock, with a note if the device clock moved backwards (the trial never extends because of that).

## Reminders (local notifications, existing infrastructure)
1. 24 hours before the end: «Your Premium trial ends tomorrow at 9:14. Nothing is charged. You keep everything you recorded.»
2. At the end: «Premium trial ended. You are on Free. Everything is still here.»
No more than these two; no reminder after the user subscribes or turns notifications off.

## What happens when it ends (shown before it starts and again at the end)
- Switches to Free automatically. **No charge, ever, without an explicit purchase.**
- Nothing is deleted or hidden. Items created with Premium stay readable.
- Limits apply to **adding new** premium-only items. Examples: 5 goals created in the trial stay visible and editable-by-amount; a 6th cannot be added. Money-leak lines beyond the free one show the total and a «see how Premium shows the details» door; history views older than 3 months show a clear note and the records remain in the lists and in the export.
- A one-screen summary on expiry: what stayed free, what Premium adds, one button to subscribe, one to carry on free.

## Premium data in limited mode (rule)
Every Premium-only feature must declare, in code, its **limited mode**: `read-only` (view only) or `manage-existing` (edit and delete, no new). No feature may define «hidden». A test enumerates features and fails if any lacks a declared mode.

## Never
Re-locking on a paywall mid-recording; a countdown that restarts; «only today» pricing; hiding the end date; a card form inside the trial.

## Metrics
Trial starts / prompts seen; trial → subscribe; trial users with ≥ 3 active days; trial abuse proxy: second trial attempts blocked (phase 2 only).
