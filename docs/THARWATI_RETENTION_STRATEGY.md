# THARWATI — Retention strategy and analytics (D-180)

## 1. The loop (already built, to protect)
Open → see «left for you today» → log in two taps → feel in control → weekly review → month rollover with carry-over. Supports: «nothing spent today» check-in, payday/bill/review notifications, backup reminder, fixed payments recording themselves, guidance with a review date. **Rule: nothing in monetization may add a step to this loop.**

## 2. Contextual upgrade moments (never on recording)
| Trigger (a real need) | Where | What is shown |
|---|---|---|
| Opens money leaks beyond the first line | Leaks page | The total stays free; «see each leak and the saving idea», with a preview using their own numbers |
| Scrolls analytics past 3 months | Analytics | «Compare with earlier months» preview |
| Adds a 4th goal | Goal form | Their 3 goals untouched; explain what more goals bring |
| Opens net-worth history | Wealth | One month free, the trend as a preview |
| Reaches an account/recurring/holding limit | Respective add button | The plan page, never an alert on save |
| Finishes a month with data | Month summary | One quiet line, shown at most once per month, dismissible, remembered |
Frequency cap: one prompt per day, never in the first 7 days, never twice for the same feature within 14 days, never during recording. Every prompt says what the feature is before it says the price.

## 3. Trial retention
Day 0 explanation of what happens at the end; day 2 reminder; day 3 expiry note; after expiry, a single return path in More. Users who never started the trial are never nagged.

## 4. Churn prevention (honest)
Cancellation lives in the store and the app shows the exact path (Settings → Subscriptions). No retention pop-ups that block cancelling. A one-tap optional «why are you leaving» (price, not using, missing feature, other) after expiry/cancel, anonymous.

## 5. Analytics: what can be measured and how
The app is private by design. Current log (D-081) is **on the device only** and cannot show cross-user metrics.
| Need | Source |
|---|---|
| Installs, D1/D7/D30 retention, DAU/MAU | Store consoles (Play Console, App Store Connect) — no code, no privacy cost |
| MRR/ARR, churn, renewals, trial→paid, cancel reasons from stores | Provider dashboard (RevenueCat) once billing exists |
| Feature adoption, prompt conversion, anonymous cancel reason | **Opt-in, anonymous aggregate counters** (no amounts, notes, names, ids): needs a small endpoint = owner decision; or the user taps «share anonymous usage» once |
| Dashboard | Provider charts + a simple sheet fed by the counters; no custom BI until volume justifies |
Privacy rule: collect only counters needed for decisions; never financial values; opt-in; documented in the privacy policy before shipping.

## 6. Targets (guardrails)
D7 ≥ 40 %, D30 ≥ 20 %, median first expense < 3 min, free-user D30 unchanged by paywall launch (−2 points max), trial → paid: no target until measured (no-card trials tend to convert lower than card-required ones; treat any number as a hypothesis), zero «paywall» 1-star reviews.
