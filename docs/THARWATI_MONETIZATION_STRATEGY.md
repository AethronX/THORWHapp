# THARWATI — Monetization strategy (D-180)

**Principle.** Trust first, habit second, money third. Launch fully free; add Premium after launch; never limit recording, never hide or lock data the user entered.

## 1. Benchmarks and what we take from each
| Product | Model | Lesson for THARWATI |
|---|---|---|
| YNAB | Paid only, free trial | People pay for a method that changes behaviour; works because the product is opinionated. We copy the clarity («what can I spend today?»), not the hard paywall. |
| Monarch | Paid only, 7-day trial | Premium positioning needs deep features (sync, net worth). We do not have sync, so we cannot compete on that axis. |
| Spendee | Free + Premium | Free tier limits wallets/history; many users feel squeezed. Lesson: limits on the basics cause review damage. |
| Emma | Free + Pro | Strong free core; Pro sold on insights/bank features. Our bank features do not exist. |
| Revolut | Free + paid tiers | Tiers sold on convenience bundles; needs a banking business. Not transferable. |
| Duolingo | Free with ads + Super | Conversion happens after habit forms and at moments of need (running out of hearts), with no dark patterns in the core loop. Copy: contextual prompts after value, a free path that stays complete. |

**Resulting stance:** a generous free app like Duolingo's, a small honest Premium like Emma's, no hard wall like YNAB's, because the Gulf market has no habit of paying for budgeting apps and trust is the entry ticket.

## 2. What Premium sells (only what exists or is committed)
Today (built): itemised money leaks, net-worth history, deeper analytics history, goals beyond 3, holdings beyond 3. Later (to build): annual/cash-flow/PDF reports, debt-payoff strategies, weekly budgets and rollover, smart alerts, and only when a server exists: LLM assistant, receipt scanning, voice, sync, family. See `THARWATI_FREE_VS_PREMIUM.md`.
**Risk stated plainly:** the built Premium set is modest. Do not launch paid plans until at least reports and one more deep feature ship, otherwise the first paying users will feel under-served and churn at the first renewal.

## 3. Plans
- **Monthly** — flexibility. **Annual** — the plan we steer to, with a clear saving. No lifetime plan at launch (it caps revenue and creates support promises for a product that will change).
- Prices, limits and benefits live in one config (`entitlements.ts` + a price table); local prices shown always come from the store, never hard-coded in the UI.

### Price test arms (hypotheses, not commitments — no price is final)
Oman and the GCC have high per-capita income, low app-subscription habit, and most users hold a card on the store account. Anchors: regional streaming/music subscriptions sit around USD 4–10 per month; utilities-style apps are expected to be cheaper. Test three arms in a store experiment (Play Console price experiments / App Store price tests) after launch:

| Arm | Monthly | Annual | Monthly equivalent | Annual vs 12 × monthly |
|---|---|---|---|---|
| A (entry) | USD 1.99 | USD 14.99 | 1.25 | save 8.89 (37 %) |
| B (mid) | USD 2.99 | USD 19.99 | 1.67 | save 15.89 (44 %) |
| C (value) | USD 3.99 | USD 29.99 | 2.50 | save 17.89 (37 %) |

Store prices must use each storefront's price tiers (OMR, SAR, AED, KWD, QAR, BHD): check the exact tier equivalents in App Store Connect and Play Console before the test. Decision metric: revenue per 100 trial starters at 90 days, not conversion alone. The existing `MONETIZATION.md` hypothesis (0.99 / 9.99 USD) sits below arm A and is the floor.

## 4. Revenue model, with the honest arithmetic
Illustrative only: 100,000 installs, 40 % active at day 30 = 40,000; 3 % of active users subscribe = 1,200; blended revenue per subscriber about USD 1.5/month after store fees (15 % small-business programme) = about USD 1,800/month. The lever is retention and the active base, not price. A realistic first-year goal is trust and a base, not revenue.

## 5. Retention-first rules (binding)
1. Never limit recording an expense or income. 2. Never delete, hide or lock entered data on downgrade. 3. No fake countdowns or invented discounts. 4. Cancellation is a store action and the app says exactly where. 5. Prompts only where the user reaches a real need (see `THARWATI_RETENTION_STRATEGY.md`). 6. Premium features can be explored (preview with the user's own data) before paying.

## 6. Success criteria
Trial start rate among users who see a prompt; trial → paid; annual share of paid; D30 retention of free users must not fall after paywall launch (guardrail: ≥ pre-launch level − 2 points); refund/complaint rate; 1-star reviews mentioning «paywall» = 0.

## 7. Decisions needed from the owner
1. Launch free-only first (recommended) and set the date for Premium. 2. Accept a third-party billing provider (RevenueCat) — it receives an anonymous app-user id and purchase receipts; this changes the «nothing leaves your phone» promise only for purchases and must be disclosed. 3. Approve the changed free limits (accounts 5, recurring 15, holdings 3, goals 3, 3 months of deep history). 4. Choose the price test arms.

## Owner decision (D-181): working price
Monthly **$3.99**, annual **$14.99** (≈ $1.25/month, ≈ 69% saving vs paying monthly). Note the gap between plans is wide: the annual plan will dominate, and monthly mostly serves as the anchor. Verify the nearest OMR/GCC store tiers before launch.
