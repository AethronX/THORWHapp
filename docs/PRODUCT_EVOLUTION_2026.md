# Product evolution — the five highest-impact improvements (D-179)

Audit first: the code already had recording, budgets, goals, «available today», debts, assets, a holdings ledger, rule-based insights, an on-device Q&A assistant and local notifications (`docs/MASTER_PROMPT_GAP.md` maps every item of the prompt to the code). The five gaps that most limited daily value and revenue, in the order they were done:

| # | Improvement | Why it matters | Status |
|---|---|---|---|
| 1 | **Salary-cycle month** (D-176) | Most Gulf users are paid on the 25th; a calendar month made «left today» wrong for them | Done, 14 tests |
| 2 | **Accounts + transfers** (D-177) | Cash/bank/savings/card in one picture; transfers are not spending | Done, 8 tests |
| 3 | **Fixed payments that record themselves + backup reminder + CSV import** (D-173–175) | Less typing, safer data, easy start for people coming from a spreadsheet or bank | Done |
| 4 | **One entitlement switchboard: Free / Plus / Pro** (D-179) | Revenue needs one place that decides who gets what, enforced in the controller and not only by hiding buttons | Done, 5 tests |
| 5 | **Net-worth history** (D-179) | A number that never moves is not a reason to come back; «up 250 since last month» is | Done, 4 tests |

## Entitlements (`domain/entitlements.ts`)
- Tiers `free < plus < pro`; per-tier **limits** (accounts 3/12/12, fixed payments 8/30/30, holdings 1/∞/∞, money-leak lines 1/∞/∞) and a features table.
- Master switch `Entitlements.enabled` is **off**: today nobody is limited and no paid UI shows. Turning it on needs the owner, store products and a development build (billing adapter is the existing `Billing` interface).
- Enforced where data is written (`AppController.addAccount`, `addRecurringPlan`, `addHolding`) and where buttons live (they open the plan page at the limit).
- **Pro has no feature of its own yet, on purpose**: nothing is promised that is not built. `PRO_FEATURES` is empty and a test says so. Candidates once a server exists: server-side AI, sync, family space, bank links.
- A phone can edit its own local state, so real enforcement needs the store receipt validated on a server. The switchboard is built so that becomes a change to one function (`tierOf`).

## Not done, and why (dependencies)
| Item | Blocker |
|---|---|
| LLM assistant, receipt OCR, voice | Needs a server and a model key (privacy promise: owner decision) |
| Sync, family accounts | Needs a backend and accounts |
| Bank integrations | Licensed open-banking provider and server |
| Multi-currency accounts + rates | Needs a rates source; design: per-account currency, rates stamped by the user |
| Income per account, per-account reports | Small; next |
| Database encryption, Android screen-capture block | Owner approval (F-05) |

## Success criteria (measured on the device with the existing usage log, D-081)
- Day-7 return: share of new users with an `app_opened` on 3+ distinct days in their first week ≥ 40 %.
- Time to first value: median first `expense_added` within 3 minutes of first open (already tracked).
- Salary-cycle adoption: ≥ 30 % of users with a salary plan set a start day other than 1.
- Habit: ≥ 5 logged days (or «nothing spent» check-ins) per week for retained users.
- Revenue guardrail (when billing is on): free-limit hit → plan page → purchase conversion tracked per limit key; no tier ever removes data the user already has.
- Quality gate: full suite green, `tsc` and `eslint` clean, no file over 700 lines.
