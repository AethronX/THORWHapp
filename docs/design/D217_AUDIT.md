# D-217 — Audit of the six screens before the fintech design system

Screens: العمليات (Transactions), الميزانيات (Budgets), حساباتك (Accounts), الثروة (Wealth), التحليلات (Analytics), ملفك (Profile).
Sources: the code at commit 10e4cd8 (D-216) and light screenshots of every screen (`docs/screens/d216-premium-tabs.png`).

## What is inconsistent

| # | Area | Finding | Where |
|---|------|---------|-------|
| 1 | Headers | Every tab opens on the same deep-green gradient band with a 28 pt curved edge (`HeroHeader` → `Wallpaper`). Six identical green slabs read as a banking template, push content down, and force light status-bar text app-wide. | `ui/heroBand.tsx`, all six screens, `app/_layout.tsx` (status bar) |
| 2 | Card shapes | Four card recipes side by side: `Card` (24, tinted 1 px line, `Elevation.raised`), `Panel` (24, same line, its own shadow 0.06/14), the analytics month card (inline 24 + `Elevation.raised`), expense day groups (20, hairline). Radii in use on these screens: 2, 3, 4, 12, 14, 15, 16, 20, 24, pill. | `components/Layout.tsx`, `ui/premium.tsx`, `AnalyticsScreen.tsx`, `ExpensesScreen.tsx` |
| 3 | Shadows | Every card carries a shadow, on top of a hairline. Two different shadow recipes. | `glass.tsx`, `premium.tsx` |
| 4 | Icon badges | Three badge families: `CategoryBadge` (40, radius 10, `iconTone`), `RowBadge` (40, radius 12, mint), `IconChip` (circle) — and bare icons in analytics rows. | Display.tsx, premium.tsx, Analytics |
| 5 | Figures | The screen's main number appears as `Ticker` (36 bold), `hero` (34 light), `display` (28 medium) and `title` (20). | Expenses/Budgets/Accounts/Wealth (Ticker), Analytics sub-rows, Goals |
| 6 | Semantic colour | Two parallel sets: palette `p.positive / p.negative / p.warning / p.income / p.expense / p.progress / p.cautionBar` and rich `inkIncome / inkExpense / inkSaved`. Category colours come from `p.data` on Transactions/Analytics but `richColors.donut` on Home. | all six |
| 7 | Section titles | Three styles: `SectionHeader` (title 20), `SectionTitle` (gold bar + label), card-internal titles (subtitle bold), plus day headers (label bold). | Analytics, Budgets, Expenses |
| 8 | Date selection | The month switcher sits on the green band (white-on-green pill) on four tabs and is missing on Accounts/Wealth/Profile, which is right (they are not monthly) but unexplained. | `MonthSwitcher onHero` |
| 9 | Charts | Line chart (`TrendChart`) has no value axis; sparkline, donut, paired bars, week bars and calendar each use their own line weights, label sizes and colours. Time ranges exist only on `/trend`. | `ui/lineChart.tsx`, `ui/charts.tsx` |
| 10 | Wealth | No history chart although monthly net-worth points are stored (D-179); allocation was only two tiles. Available spending lives only in Analytics. | `WealthScreen.tsx` |
| 11 | Accounts | One flat list mixing cash, savings and card debt; no assets vs liabilities split. | `AccountsScreen.tsx` |
| 12 | Budgets | Upcoming payments and the month-end forecast exist (`upcoming`, `monthEndForecast`) but are not shown where budgets are managed. | `BudgetsScreen.tsx` |
| 13 | Profile | A flat list of ten doors; privacy, security and personalisation are hidden in Settings. | `MoreScreen.tsx` |
| 14 | Tab bar | Liquid Glass on iOS 26, solid elsewhere; the + menu panel is translucent with a web blur. | `ui/tabBar.tsx` |

## What is already right (kept)
- One opaque surface colour per theme, AA-checked inks (`__tests__/colorSystem.test.ts`).
- Tabular figures for every amount (`Type.*.tabular`), dynamic type through `T` (`textScale`, `maxFontSizeMultiplier 2`).
- 44 pt minimum touch targets (`MIN_TAP`), safe-area handling in `ScreenHeader`/`Screen`, RTL/LTR flip in charts.
- Local-only data; nothing in the design depends on a network or a market feed.

## Decisions taken from this audit (see DECISIONS.md D-217)
1. One header: title in charcoal on the canvas, date selector as a neutral pill; no green band on these screens.
2. One surface: `Panel` = `Card`: white, radius 20, hairline, **no shadow**, padding 16.
3. One badge: 40 pt, radius 12, mint tint (`RowBadge`); `CategoryBadge` becomes the same shape.
4. One figure: `Ticker` (34 bold tabular) for the screen's number; `MetricTile` for secondary figures.
5. One semantic set (`finColors`): income/growth green, expense/negative red, warning gold, neutral grey.
6. One section label outside cards (`SectionLabel`), one time-range control (`RangeTabs`), charts with a light value axis.
