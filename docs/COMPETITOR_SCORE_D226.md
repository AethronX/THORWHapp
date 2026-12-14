# Scorecard after D-226 (2026-12-14)

Same ten criteria and weights as the owner's comparison (Nielsen heuristics, Apple HIG / Material, WCAG 2.2 and finance-specific checks). This is a self-assessment against screenshots and code, not a study with users, and **nothing has been tried on a real phone yet**.

| # | Criterion | Weight | Before | After | What changed (evidence) |
|---|---|---|---|---|---|
| 1 | Clarity at first glance | 15 | 9 | 13 | «تقدر تصرف اليوم» card, big, near the top of Home (`features/home/TodayCard.tsx`) |
| 2 | Decision support | 15 | 11 | 14 | Weekly limit to the country's week end (`domain/weekPlan.ts`, `weekPlan.test.ts`) |
| 3 | Budgets | 10 | 9 | 10 | Amount check before an impossible limit (`budgetSanity`, `todayWeek.test.tsx`) |
| 4 | Transactions | 10 | 9 | 9 | No change this round |
| 5 | Accounts & net worth | 10 | 9 | 9 | No change this round |
| 6 | Insights | 10 | 9 | 10 | Purchases, daily average, biggest expense (`monthSpendStats`) |
| 7 | Onboarding & guidance | 5 | 3 | 5 | «أكمل الإعداد · N من 4» with a link per step |
| 8 | Error prevention & correct figures | 10 | 9 | 10 | Budget check; refunds handled in week and stats sums |
| 9 | Accessibility, RTL/LTR, dark | 10 | 8 | 8 | Labels on the new cards; checked on web only, so no higher score |
| 10 | Consistency & polish | 5 | 4 | 5 | Home no longer shows today's amount twice |
| | **Total** | **100** | **80** | **93** | |

## What still stands between 93 and 100
- Real-device QA on iPhone and Android, including VoiceOver/TalkBack and large text (criterion 9).
- Transactions: bank SMS import exists, but searching and bulk editing could go further (criterion 4).
- Accounts: no reconciliation against a bank statement yet (criterion 5).
- Clarity and decisions: only users can confirm the new card is understood without help (criteria 1–2).
