# Decision log

Format: context → decision → consequences / when to revisit. Newest last.

### D-001 Flutter for Android first, iOS later — 2026-10-09
Need one codebase for Android now and iOS later, strong RTL support, and a small team.
**Decision:** Flutter 3.47.5 stable (Dart 3.13.4). Chosen over the 3.47.7 published the day before
work started, to avoid a release with no field time. **Revisit:** at each stable minor.

### D-002 Local-only, no account, no backend in v1 — 2026-10-09
P0 needs no server: all calculations are local and deterministic. A backend adds cost, an attack
surface, and legal obligations (data hosting, cross-border transfer) before the product has proven demand.
**Decision:** SQLite on device; release build requests no INTERNET permission; single profile per
device. **Consequences:** no multi-device sync; no "other user's data" path exists. Reinstalling or
losing the phone loses data until export/backup ships (P1). **Revisit:** when sync (P2) is scheduled.

### D-003 State: one ChangeNotifier + InheritedNotifier, no state package — 2026-10-09
App has one data domain and roughly ten screens. Riverpod/Bloc would add dependencies and concepts
without solving a current problem.
**Decision:** `AppController` + `AppScope`. **Revisit:** when a second independent data domain
(billing, sync) arrives or the controller exceeds ~400 lines; then split per feature.

### D-004 Money as integer minor units; parse strings directly — 2026-10-09
Binary floats can't represent 0.1. OMR has **3** decimals (baisa), unlike most currencies.
**Decision:** store `int` minor units with the ISO 4217 exponent per currency; parse user input
string → int without `double`; compound maths in `double` only inside the engine, rounded once.
User input capped at 999,999,999 major units to stay exact below 2^53.

### D-005 Single currency per data set; changing currency requires reset — 2026-10-09
Re-labelling stored OMR amounts as USD would silently change their meaning (and exponent 3 → 2).
FX conversion needs rates (network, data source, licensing).
**Decision:** currency chosen at onboarding; Settings shows it read-only with an explanation.
**Revisit:** with multi-currency accounts (GCC expansion), storing currency per row.

### D-006 Calendar dates as local strings — 2026-10-09
Storing an expense day as a UTC timestamp moves it across midnight when the time zone changes
(travel within GCC is common).
**Decision:** `YYYY-MM-DD` / `YYYY-MM` text in the user's calendar; audit fields in UTC ms.

### D-007 Income is per month, with explicit "use last month's income" — 2026-10-09
"Recurring salary" models break history when salary changes. Per-month lines keep history exact.
**Decision:** income lines per month + one-tap copy from the previous month; never copied silently.

### D-008 Budgets are recurring per-category limits — 2026-10-09
Simplest model most users understand. Total budget = sum of category limits.
**Revisit:** if users ask for month-specific limits or rollover.

### D-009 Categories with history are archived, not deleted — 2026-10-09
Deleting would orphan expenses or delete history. FK is `ON DELETE RESTRICT`.

### D-010 Goals: saved = sum of contributions — 2026-10-09
Keeps an auditable history (deposits and withdrawals) to show progress over time later.
Withdrawals cannot exceed the saved total (checked inside a transaction).

### D-011 Rule-based insights, no AI in v1 — 2026-10-09
Explainable, free, offline, testable. AI is P2, optional, server-proxied (ARCHITECTURE.md).

### D-012 Return scenarios: user-entered rate, always next to 0 % — 2026-10-09
Avoid implying a promised return. Default example rate 4 % / inflation 2 % are editable placeholders
for illustration, not market forecasts. Disclaimer always visible. No product recommendations.

### D-013 Bundle IBM Plex Sans Arabic — 2026-10-09
Default Android fonts vary by OEM; Arabic numerals/typography quality matters for trust.
OFL-licensed, includes Latin. Obtained from the `@expo-google-fonts/ibm-plex-sans-arabic` npm package
(Google Fonts mirror) because github.com was not reachable from the build container. Licence:
`assets/fonts/OFL.txt`. ~700 KB added to the app.

### D-014 Western digits in both languages — 2026-10-09
Omani banking apps commonly show Western digits; mixing digit systems in tables reduces scanability.
Input accepts both. **Revisit:** after user testing (could become a setting).

### D-015 Android backup disabled — 2026-10-09
Auto-backup would upload the finance DB to the user's Google account, contradicting "data stays on
this device" in the privacy screen. **Decision:** `allowBackup=false` + data-extraction rules
excluding cloud backup and device transfer. **Consequence:** phone migration loses data until
user-initiated export (P1). **Revisit:** when export/import ships.

### D-016 Single reviewer agent instead of 20 parallel agents — 2026-10-09
The brief describes 20 roles. For a ~3k-line codebase, parallel agents editing shared files would
create conflicts and duplicated systems. **Decision:** one integrator implements the slice following
the role checklists; an independent subagent performs the QA/Security review role read-only.
Role ownership is tracked in TASKS.md for when the team grows.

### D-017 Comma handling in amount input — 2026-10-09
Review found `1,5` was read as 15. Keyboards differ: some use `,` as the decimal key; others insert
thousands separators. **Decision:** `.`/`٫` decimal; `٬` always grouping (validated); a single `,`
followed by 1–2 digits is a decimal comma; `,` followed by exactly 3 digits with no `.` (e.g.
`12,500`) is **rejected as ambiguous** (12.5 or 12,500 for OMR); other commas must form valid groups
of three. Never guess silently with money.

### D-018 Goal months = month-end deposits until target — 2026-10-09
Aligns "months left" with the engine's end-of-month deposit convention (a target on the last day of a
month includes that month's deposit). See docs/FINANCE_FORMULAS.md.

### D-019 Rebuild in Expo / React Native (owner decision) — 2026-10-09
The owner wants to preview the app in **Expo Go** and build APKs with **EAS Build**; neither supports
Flutter. **Decision (owner-approved):** rebuild in Expo SDK 57 + React Native + TypeScript under
`expo-app/`, porting the domain logic and its tests 1:1 (same reference values, same rules D-004…D-018).
The Flutter app stays in the repository root, unchanged, until the owner decides to remove it.
Expo-specific choices: Expo Router (file-based routes, `Stack.Protected` for onboarding);
expo-sqlite behind a small `Db` interface so tests run the same SQL on sql.js; explicit `direction`
style for RTL (works in Expo Go without native restarts); only Expo Go-bundled native modules;
`app.config.ts` + `APP_VARIANT` so the EAS **preview** APK (`om.tharwati.tharwati.preview`) never
replaces or alters the production config.

### D-020 Light theme is the default (owner decision) — 2026-10-09
Light (ivory canvas, white cards) is the global language of banking and luxury and reads best in
daylight. New and existing users start in light unless they explicitly chose dark/system. Dark stays
available and meets the same rules. Design system: docs/DESIGN_SYSTEM.md.

### D-021 Ordinary spending is not shown in red — 2026-10-09
Users with limited incomes should not feel judged for every purchase. Expense amounts use the
neutral ink colour; red is reserved for over-budget and negative cash flow, always with an icon/words.

### D-022 Phosphor duotone icons, extracted locally — 2026-10-09
Competitor review (docs/COMPETITIVE_ANALYSIS.md): most budgeting apps use stock Material/Ionicons;
the premium ones (Copilot, Monarch) use custom, softer duotone-style sets. **Decision:** Phosphor
(MIT) duotone, but only the path data we use, generated by `expo-app/scripts/gen-icons.py` into
`src/ui/iconPaths.ts` and drawn with `react-native-svg` (bundled in Expo Go). Importing the library
directly made `tsc` type-check its sources and pulled every icon. Screens use semantic names only.
`@expo/vector-icons` stays installed because expo-router references it, but the app no longer uses it.

### D-023 Five-question onboarding that builds a plan — 2026-10-09
A quiz is only worth the friction if every answer changes what the user sees. **Decision:** five
optional questions (goal, income type, payday — salary only, the category they worry about,
saving habit), skippable in one tap, ~30 s. Answers produce a plan (savings rate 10/15/20 %, an
emergency or purchase goal, a 10 % budget for the worry category) the user can accept item by item.
Rules are fixed and documented (docs/ANALYTICS.md); not financial advice. The profile is stored as
one JSON setting (no schema change), cleared by "delete all", and editable from Settings.

### D-024 Analytics tab; the calculator leaves the tab bar — 2026-10-09
Statistics were the most-requested gap versus competitors. **Decision:** a fifth tab, «التحليلات»:
transparent health score (0–100, four visible components and the next step), safe-to-spend per day
(rounded down), linear month-end forecast, comparison with last month, category donut and 6-month
bars, all computed on the device by pure, tested functions (`src/domain/analytics.ts`). To keep five
tabs, the savings calculator moved behind buttons in Goals and Settings (route unchanged).

### D-025 App icon: Omani arch, no letterforms — 2026-10-09
The first mark (the letter «ث» with its dots as gold coins) was flagged by the owner as resembling
the logo of **Thawani**, an existing Omani payments app. Confusion with a real fintech brand is a
trust and trademark risk. **Decision:** replace it with an Omani arch holding three rising gold bars,
generated by `expo-app/scripts/gen-brand.py`. Rule for future marks: no Arabic-letter monograms or
coin-dot motifs that echo local payment brands. A formal trademark search is still needed before release.

### D-026 Quick add: amount first, smart category on the device — 2026-10-09
Research (docs/DESIGN_RESEARCH_2026.md) shows the best apps cut logging to 2–3 taps. **Decision:**
the add button opens a keypad-first screen; the category is suggested from the note — the user's own
history first, then an Arabic/English keyword list with Omani/GCC merchants. Deterministic, offline,
explainable ("from your history" / "suggested"). The full form stays one tap away ("More details").

### D-027 Recurring payments, spending calendar, unusual expense — 2026-10-09
Rules, not AI (src/domain/smart.ts): recurring = same note (or, without a note, a bill-type category +
amount ±5 %) in ≥ 2 of the last 3 months, at most once per month, on a similar day (±5) and amount
(±15 %) — a first version without the once-a-month/day rules flagged grocery runs as "recurring"; unusual = ≥ 2.5× the category median with ≥ 4 earlier
expenses; weekday habit ≥ 1.4× an even split with ≥ 10 expenses over ≥ 3 weeks. Fixed bills are
excluded from habit/anomaly checks. The controller loads 4 months of expenses for these.

### D-028 Motion, haptics, Liquid Glass — with restraint — 2026-10-09
Following Apple HIG and Material 3 Expressive: count-up amounts, drawn charts, springy presses,
staggered cards — all disabled by the system "Reduce Motion" (and in tests). Haptics with their
documented meanings (selection / success / warning) and a Settings switch to turn them off.
Liquid Glass (expo-glass-effect, iOS 26+) only on the floating add button — a control above
content — never on cards or amounts; solid fallback elsewhere.

### D-029 Privacy: hide amounts and app lock — 2026-10-09
"Hide amounts" masks every amount (and its screen-reader text) with one tap. App lock uses the OS
(Face ID / fingerprint / passcode via expo-local-authentication); the app stores no secret. Locked on
cold start and after > 60 s in the background; turning it on or off requires authentication; the lock
screen is shown before any data renders.

### D-030 Owner's brand palette as anchors, with AA-safe text shades — 2026-10-10
Owner direction (Tharwati 2030): deep green #0F513F, ivory #F7F5EF, gold #D4AF57, mid green #2E7D68,
grey #6B7280, red #C94F4F. Measured on ivory: gold 1.91:1, grey 4.43:1, red 4.09:1 — below WCAG 4.5:1
for text. **Decision:** the six colours are the identity anchors (primary, background, hero, brand gold,
progress); where a colour carries text, a minimally darker shade is used — grey #626976 (5.1:1), red
#B14646 (5.0:1), mid green #2B7461 (5.1:1), gold on the hero #D6B35F (4.6:1). Brand gold is decoration
only (hero hairline, marks), enforced by a test. Mid green #2E7D68 colours progress bars. App icon and
splash moved to the same deep green. Dark mode keeps its own tested palette.

### D-031 "Net cash flow", dated and defined — not "left over" — 2026-10-10
The home hero called (income − spending this month) «المتبقي», which reads like a balance. **Decision:**
«صافي التدفق · <month>», a one-line definition, and a note that figures come only from what the user
records and are not the bank balance. Cash balance and net worth are different measures and are not
shown until the app records them (see docs/AUDIT_2030.md).

### D-032 Guidance engine v1: one next step, with reason, action and "not now" — 2026-10-10
Alerts told users what was wrong but not what to do. **Decision:** a rule-based engine
(src/domain/guidance.ts, rules in docs/ANALYTICS.md §6) ranks concrete steps for the current month; the
home screen shows the top one under the hero with "Why this step?" (the user's own numbers + "based only on
what you recorded; not financial advice"), one action the app really performs (prefilled budget editor or
goal form, income, goals) and "Not now" (hidden for the rest of the month, stored locally). Rules stay
silent without enough data (e.g. emergency fund needs 2+ months of essential spending). Alerts no longer
repeat the step shown. Found by a UI test: suggesting last month's total as a limit could be below what was
already spent — the suggestion is now max(last month, spent so far).

### D-033 Search and filters inside the viewed month — 2026-10-10
**Decision:** the expenses tab gets a search box (note + category name; every word must match as a word
prefix; Arabic letter forms, «ال» and diacritics ignored via the same normaliser as smart suggestions) and
category chips (only categories used that month, biggest first), with a "n of N · total" line and a
no-results state that offers "Clear filters". The month switcher is the date filter; income stays on its
own screen. Search across all months needs a repository query — later.

### D-034 Obligations, assets and net worth — manual, explicit, no double counting — 2026-10-10
**Decision (schema v2, additive):** obligations store the amount outstanding when recorded; remaining =
that − recorded payments (editing sets the current remaining and keeps payment history). A payment can also
be logged as an expense in the «debt» category in the same transaction, so cash flow stays consistent.
Assets are valued manually, may be flagged "estimate", and show the date of the value. **Net worth = assets −
remaining obligations only**: income is a flow, and goal savings are not added (the account holding them can
be listed as an asset — adding both would count money twice); the screen says so. Payoff plans reuse the
tested `debtPayoff` engine with a "pay 10 % more" scenario, and state the assumptions (fixed rate, no fees,
no new borrowing). Goals can be paused (kept, excluded from guidance and "at risk").

### D-035 Manual export (backup) through the share sheet; no restore yet — 2026-10-10
No server, no sync (D-001 privacy stance), so users need a way to keep their data. **Decision:** Settings →
"Export your data": a full JSON backup (every table as stored, with format and schema versions, so a future
restore can read it) and an Excel-ready CSV of expenses (UTF-8 BOM for Arabic, RFC 4180 quoting, formula-
injection guard, plain decimal amounts). Files are written to the app cache and handed to the system share
sheet — the user chooses the destination; Tharwati uploads nothing. The screen states that restore is not
available yet. Uses expo-file-system and expo-sharing (both in Expo Go).

### D-036 Design & colour polish: brand-family category colours, LRM percents, stacked amounts — 2026-10-10
Review of every screen found: saturated "chart-library" category colours (royal blue, purple, orange) clashing
with the emerald/gold identity; «%57» instead of «57%» in Arabic; amounts split across lines in progress rows;
a muddy-brown near-limit bar; default system switches. **Decision:** categories are regenerated as one family
(OKLCH L 0.50 / C 0.12, hues 30° apart, housing on the brand emerald hue; dark mode L 0.79) — text ≥ 4.76:1,
ΔE ≥ 0.051, tested; percentages are wrapped in LRM like amounts; long progress-row values move to their own
line; near/over-limit bars use golden amber #A86F12 and brand red #C94F4F (non-text, ≥ 3:1, tested); one
branded `Toggle` replaces every Switch.

### D-037 Answers to close local competitors — 2026-10-10
From the owner's screenshots of «مصاريف» and «مصاريفي» (docs/COMPETITORS_LOCAL.md). **Decision:** (1) home
"Log in one tap": the user's most-used everyday categories open quick add with the category preset, plus today /
last 7 days; (2) free-text entry parsed on the device — "قهوة 1.5", "بنزين ٥٫٥ ر.ع", "قهوة 500 بيسة" (baisa → OMR) —
works with keyboard dictation, no AI service, no data sent; (3) optional Arabic-Indic digits (١٢٣) applied only when
text is drawn (the shared T component), never to stored data or inputs. Not copied: a spending-day streak (it would
punish no-spend days) and a day-one paywall.

### D-038 New official currency signs — drawn only where we can render them correctly — 2026-10-10
Owner request: use the newest symbol for each Arab currency / dollar. Verified (web sources, Oct 2026): Saudi riyal
U+20C1 (Unicode 17.0), UAE dirham U+20C3 (Unicode 18.0, Sept 2026), Omani rial U+20C4 (Central Bank of Oman,
20 Nov 2025; Unicode 18.0). System fonts and IBM Plex Sans Arabic don't have these glyphs yet, so raw characters would
show as empty boxes. **Decision:** bundle tiny MIT fonts (npm `riyal`, `dirham`) used ONLY for the sign character —
the shared T component draws U+20C1/U+20C3 with them — so SAR and AED show the new signs in Arabic and English.
**OMR stays «ر.ع.» for now:** no licensed, verifiable vector of the official glyph was reachable (CBO and Oman
Observer were blocked here; the only package found has an unofficial raster). The code is ready (`NEW_SIGNS.OMR`):
add a font with the official U+20C4 glyph to `CURRENCY_SIGN_FONTS` and it switches. No new symbols found for QAR, KWD,
BHD, EGP, JOD; USD «$» and EUR «€» unchanged. Data, CSV export and inputs keep ISO codes.


### D-039 Behaviour-informed guidance: season funds and "pay yourself first" — 2026-10-10
Owner request: study how people in Arab countries handle money and let it shape the app (docs/BEHAVIORAL_STUDY.md,
desk research with reliability labels; no user research done yet). Strongest evidence for our case: spending peaks
around Ramadan/Eid (Visa, GCC surveys) and reminders naming a specific upcoming expense raised saving more than generic
ones (Karlan et al., NBER w16205); committing saving before money is spent (Thaler & Benartzi). **Decision:** two
guidance rules: (1) `season` — 10–150 days before Ramadan (with Eid) or Eid al-Adha, propose a named goal dated a week
before, in monthly steps; dates are approximate Umm al-Qura expectations stated as such; the app never guesses the
amount; (2) `payYourselfFirst` — payday to +3 days, plan amount > 0, open goal, nothing saved since payday. Goals now
expose their last contribution day (query only, no migration). Not done (needs design / review): ROSCA (jam'iya)
tracker, zakat estimator (religious review), cooling-off list, fresh-start moments. Rejected: social comparison
without real data, spending streaks, fear framing.

### D-040 "Wealth principles" from popular money books, checked against the user's own data — 2026-10-10
Owner request: suggest wealth strategies from the most famous money books, distinctive and clear. **Decision:** a
"Wealth principles" screen (home entry with a score, also in Settings) with six ideas — pay yourself first ≥ 1/10
(Clason, *The Richest Man in Babylon*), room for error ≥ 3 months of essentials in liquid savings (Housel, *The
Psychology of Money*), measure net worth (Stanley & Danko, *The Millionaire Next Door*), what obligations take from
income (Kiyosaki, *Rich Dad Poor Dad*), one debt at a time — snowball vs avalanche shown side by side (Ramsey, *The
Total Money Makeover*), conscious spending on the largest unlimited optional category ≥ 5 % of spending (Sethi,
*I Will Teach You to Be Rich*). Each shows the book, a status (applying / opportunity / needs data — no verdict
without data), the user's own numbers and one action. Ideas are summarised in our own words (no quotes), with a
non-affiliation and not-advice note. Not included: investment product picks or return claims (e.g. index-fund
advice), books whose ideas can't be checked against recorded data.

### D-041 Investing section: readiness, holdings, cost of waiting, learning — no product advice — 2026-10-10
Owner request: add an investment section. Constraint: personalised investment advice / product recommendations are a
licensed activity (in Oman, the Financial Services Authority — Royal Decree 20/2024 replaced the Capital Market
Authority), and the app has no market data and must not promise returns. **Decision:** an "Investing" screen (home
entry with readiness score, also from Wealth and Settings) with: (1) readiness from the user's own data — 3-month
cushion of essentials in liquid savings, no interest-bearing debt (the highest-rate one is named: repaying it is a
certain saving at that rate), a monthly surplus on the month-end forecast; (2) holdings by asset kind from recorded
assets (values as entered, no live prices); (3) the cost of waiting — same monthly amount and end date, started now
vs later, on a return the USER types (prefilled 4 % like the existing calculator, labelled an assumption; can be 0);
(4) neutral learning cards (deposits, sukuk/bonds, funds, stocks, gold, property) with general risk/liquidity and
Sharia-compliant forms mentioned where they exist; (5) safety tips (licence check, "guaranteed high return" = scam
sign, don't invest the emergency fund, fees, never share OTP). Not done: product/fund/stock suggestions, live prices,
portfolio returns, brokerage links.

### D-042 Full review: one definition per concept, safer writes, clearer organisation — 2026-10-10
Owner request: review the whole app (logic, design, formatting, organisation) and fix the gaps. Three parallel reviews
(logic/data, UI/RTL/accessibility, text/navigation/docs) plus a visual pass of every screen. **Fixed:** (1) liquid
savings counted once — the larger of goal savings and cash/bank assets — and used by guidance, principles, investing
and the health score (screens contradicted each other and the same money could count twice); (2) principles/investing
show a "current month only" note with a way back when a past month is viewed (they mixed months); (3) on payday,
safe-to-spend divides by the days to the next payday (it showed the whole month's money per day); (4) a late month load
can no longer overwrite a newer one; (5) repository amounts must be safe integers; (6) money editors and category names
can't be submitted twice; (7) the savings calculator is a normal stack screen with a back button; stack screens
navigate to tabs instead of stacking a second tab bar; iOS modals get a visible Cancel; (8) touch targets ≥ 48
(hit slop), stronger input borders, note field follows the reading direction; (9) spending-calendar day numbers ≥ 4.5:1
in both themes (tested); (10) failed language/theme/month/budget writes show an error; (11) one wording per concept
(«تصنيف», «التزامات», «صندوق الطوارئ»), correct month plurals, no «ر.ع..», no hard-coded Arabic-Indic digits or «٪», LRM
around percentages, localised list separators for screen readers, unused strings removed; (12) home: tools (principles,
investing, net worth) grouped in one card at the end; Settings separates tools from app settings; shared HeroPanel and
StatusChip. Docs (README, store listing, checklist) updated. **Not changed (noted):** react-native-web shows the Switch
thumb outside its track in RTL (web preview only); deeper visual unification of list rows and badge sizes left for later.

### D-043 UI/UX polish: undo instead of confirm, back everywhere, one visual language — 2026-10-10
Owner request: raise UI and UX to 10/10. Measured against Nielsen's 10 heuristics and WCAG 2.2 AA with evidence per item
(docs/UX_SCORECARD.md; "10/10" = no known open gap, not user-validated). **Decision:** (1) snackbar with **Undo** after
quick add and after deleting an expense, replacing the "are you sure?" dialog (recover rather than interrupt); placed
above the tab bar and add button, announced to screen readers, inverse colours tested ≥ 4.5:1; (2) onboarding Setup and
Plan have Back (and Android back steps back instead of leaving); retaking the quiz says "Cancel", not "Skip all"; quiz
answers kept when going back; (3) compact EmptyState in cards (assets, obligations, holdings, budgets, goals — with an
"Add goal" action on Home); (4) tokens instead of raw numbers (spacing, info icon 16, badge 40, tab label 12); list amounts
use the `amount` style; Settings icons share the primary colour.

### D-044 Omani rial sign ⃄ (U+20C4) added; new signs default, classic switch in Settings — 2026-10-10
The owner supplied the published images of the new Omani rial, Saudi riyal and UAE dirham signs. Saudi (U+20C1) and
UAE (U+20C3) were already drawn from MIT fonts (D-038). **Decision:** the Omani sign is redrawn as clean vector
geometry matched to the published image (not a raster trace) and bundled as a tiny TrueType font (CurrencyOMR-Regular,
U+20C4 only; script in expo-app/scripts/omr-sign/). New signs are the default for OMR/SAR/AED; Settings → «رمز العملة»
switches back to «ر.ع.»/«ر.س»/«د.إ» for users who don't recognise the new signs yet. Screen readers can't read the new
characters, so text and amount labels speak the name («ريال عماني»). Replace the glyph with the official CBO vector
once published. Not verified on a real device.

### D-045 «شخصيتك المالية»: نمط سلوكي مقروء من سجلّ المستخدم وحده — 2026-10-10
الهدف المعلن من المالك: أن يفهم التطبيق **سلوك** المستخدم المالي، لا أن يعرض أرقامه فقط (العواصم المستهدفة: الرياض،
دبي، مسقط). **القرار:** محرّك `src/domain/persona.ts` يقرأ ثلاث سمات من المصروفات *اليومية* المسجلة (باستثناء السكن
والفواتير والاتصالات والتعليم والأقساط — وهي ثابتة لا تعبّر عن سلوك): نسبة الصرف في الأسبوع التالي للراتب، نسبة الصرف
في نهاية الأسبوع، ونصيب أكبر تصنيف. كل سمة تُقارن بـ«التوزيع المتساوي» (مثلًا ٧ أيام من ٣٠، أو يومان من ٧) وتُعدّ
«واضحة» عند تجاوزها ١٫٥ ضعفًا. النمط = أقوى سمة نسبةً إلى أساسها، وإلا «منتظم».
**قيود الأمانة:** لا حكم قبل ١٥ مصروفًا يوميًّا على مدى ٢١ يومًا على الأقل؛ كل رقم معروض محسوب من سجلّ المستخدم؛
**لا مقارنة بمستخدمين آخرين** لأننا لا نملك بيانات كهذه؛ لا شراء بيانات ولا خدمات مدفوعة.
**ذكاء محلي حقيقي:** نهاية الأسبوع تُؤخذ من العملة لأنها تختلف بين الخليج — الإمارات السبت/الأحد (منذ ٢٠٢٢)،
وعُمان والسعودية وقطر والكويت والبحرين الجمعة/السبت. يوم الراتب من خطة المستخدم، ويُقصّ إلى آخر يوم في الشهر الأقصر.
شاشة `/persona` تعرض النمط وسمةً واحدة قابلة للتنفيذ (حدّ على التصنيف/نهاية الأسبوع، أو تجنيب الادخار يوم الراتب).
اختبارات: `__tests__/persona.test.ts` (٧). لم يُختبر على جهاز حقيقي.

### D-046 تصحيح: Expo Go لا يستقبل تحديثات EAS — المعاينة على الهاتف تكون بخادم التطوير — 2026-10-10
**خطأ ارتكبته أنا:** في D-044 وما بعدها أرشدت المالك إلى `eas update --branch preview` لرؤية التغييرات على iPhone عبر
Expo Go، وكتبت في `app.config.ts` أن «Expo Go يحمّل التحديثات المنشورة بنفسه». هذا **غير صحيح**: هذا كان سلوك
`expo publish` القديم (المتقاعد). توثيق Expo ينصّ على أن التحديث المنشور بـ`runtimeVersion` **لا يُحمَّل في Expo Go**
وأن المطلوب **development build** عبر `expo-dev-client` (https://docs.expo.dev/build/updates/). لذلك ظلّ المالك يرى
النسخة القديمة مهما نشرنا — والسبب لم يكن `runtimeVersion` (e27cd88) ولا ذاكرة التخزين المؤقت.
**القرار:** (١) تصحيح التعليق في `app.config.ts`. (٢) المسار المعتمد للمعاينة اليومية على الهاتف هو **خادم التطوير**:
`npx expo start` ومسح رمز QR من Expo Go على نفس شبكة Wi‑Fi — يعمل فورًا وبلا تكلفة، وقد جرّبه المالك ونجح.
(٣) تثبيت نسخة على الجهاز بلا كمبيوتر يحتاج **development build**: مجاني على أندرويد (APK عبر EAS Build)، أما
iPhone فيستلزم حساب Apple Developer مدفوع — **لا يُفعَّل إلا بإذن المالك**. `eas update` يبقى مفيدًا لاحقًا، لكنه
يصل إلى تلك البناءات فقط لا إلى Expo Go.

### D-047 قراءة رسالة البنك: محرّك تحليل على الجهاز، والمشاركة لا الصلاحية — 2026-11-21
السؤال من المالك: «رسالة البنك تصل ← يضغط إضافة ← يُسجَّل المصروف». هذا أقوى اقتراح وصلني، لأن رسالة الخصم
في الخليج تصل **لكل** عملية ومجانًا، وتحلّ أكبر سبب للتسرّب (كسل التسجيل).
**الواقع التقني بلا تجميل:** iOS **لا يسمح** لأي تطبيق بقراءة الرسائل — لا توجد واجهة لذلك أصلًا، ولا حيلة.
أندرويد يسمح بصلاحية `READ_SMS`، لكن سياسة Google Play تقصرها على التطبيق المسؤول عن الرسائل (default SMS
handler)؛ وصفحة «معاينة» من Google تُدرج «إدارة المال عبر الرسائل» ضمن الاستخدامات المسموحة — معاينة لا نص نهائي،
والاعتماد عليها مخاطرة رفض.
**القرار — ثلاث مراحل:**
1. **المحرّك أولًا (مبني اليوم):** `src/domain/smsParse.ts` دالة نقية: نصّ الرسالة ← مبلغ، عملة، تاجر، آخر أربعة
   أرقام من البطاقة، ونوع العملية (شراء/سحب/تحويل/إيداع). ٩ اختبارات. قواعدها: ما لا يُفهم يُعاد `null` ولا يُخمَّن؛
   الإيداع والراتب يُميَّزان ولا يُسجَّلان مصروفًا؛ العملة الأجنبية تُعرض كما هي و**لا تُحوَّل** (لا نملك أسعار صرف
   ولن نختلقها)؛ رسائل رمز التحقق والرصيد والإعلانات تُرفض.
2. **المشاركة (بلا أي صلاحية، iOS وأندرويد):** يضغط المستخدم مطوّلًا على الرسالة ← مشاركة ← «ثروتي» ← شاشة
   مراجعة ← حفظ. ثلاث لمسات، وصفر مخاطر سياسات، ويعمل على الجهازين. هذه هي المرحلة التي نبنيها.
3. **التلقائي (أندرويد فقط، لاحقًا):** قراءة الرسائل بإذن صريح وإشعار فيه زر «إضافة». يُقدَّم على Google Play
   باستمارة تصريح، ويبقى **اختياريًّا**: التطبيق يعمل كاملًا بدونه.
**ما لا نفعله:** لا نرفع نصّ الرسالة إلى أي خادم، ولا نطلب إذن الرسائل عند أول تشغيل، ولا نعد iPhone بتلقائية
لا يسمح بها نظامه.

### D-048 مراجعة أداء بالمعايير الـ٣١: ثلاثة إصلاحات، وستة رفضتها بعد القياس — 2026-11-23
قائمة مراجعة أداء من ٣١ معيارًا، أغلبها مكتوب لتطبيقات الويب ذات الخوادم. **القرار: لا يُطبَّق معيار إلا بعد
قياس يثبت حاجتنا إليه.** النتيجة: ٦ مطبّقة أصلًا، **٣ أصلحتها**، ٦ فحصتها ورفضتها، ١٦ لا تنطبق (لا خادم ولا شبكة).
**ما أُصلح:** (١) **#٢٣ الافتراضية** — شاشة المصروفات كانت تُركّب كل صفوف الشهر داخل `ScrollView`؛ صارت `FlatList`
بترويسة تحوي ما فوق القائمة، والمسافات والتصميم كما هي بالضبط. (٢) **#١٦ التوازي** — عشرة `await` متتابعة في
`AppController.load` صارت `Promise.all` للمستقلة منها. (٣) **#٣١ اختبار الأداء** — `__tests__/perf.test.ts`
بميزانيات زمنية على ١٢ ألف مصروف، تكشف أي تراجع خوارزمي.
**ما رُفض بعد القياس، لا بالرأي:** `useMemo` في كل شاشة (الحسابات ٢–١٩ms)، تأخير البحث (٢ms على شهر ثقيل)،
هياكل التحميل (القراءة محلية بالمللي ثانية)، WebP (أيقوناتنا متجهات، وأصول المتجر PNG إلزامًا).
**ومرفوض مبدئيًّا: #٣٠ مراقبة المستخدم الحقيقي (RUM)** — يعني إرسال بيانات استخدام إلى خادم، وهو نقيض وعد
التطبيق وسياسة خصوصيته. لن يُضاف.
**المتبقي الأعلى أثرًا: #٢٩ تقليص الخطوط** (٦٩٤KB من IBM Plex Arabic) — لم أنفّذه لأن محرفًا ناقصًا يعني مربعًا
فارغًا في واجهة عربية، ويلزمه اختبار تغطية أولًا. التقرير الكامل: `docs/PERFORMANCE_REVIEW.md`.
لم يُقَس شيء على جهاز حقيقي.

### D-049 تقليص خطوط IBM Plex Arabic: ١٦٪ أصغر، مع اختبار تغطية يمنع المربعات الفارغة — 2026-11-23
البند الأعلى أولوية المتبقي من D-048. **النتيجة المقيسة: ٦٧٨KB ← ٥٧١KB (−١٠٧KB، ١٦٪).** الوفر متواضع لأن
IBM Plex Sans Arabic أصلًا عربي/لاتيني فقط؛ معظم الحجم رسوم حروف لا فائض.
**ما حُذف:** جدول أسماء الرموز `post` (~١٨KB لكل وجه، لا شيء يعرضها)، وامتدادات لاتينية وكسور ورموز رياضية
ومجموعات أسلوبية (`ss02`–`ss06`, `salt`, `subs`, `sups`) لا يستخدمها التطبيق.
**ما حُفظ عمدًا:** كامل كتل العربية **وأشكال العرض** (U+FB50–FDFF، U+FE70–FEFF) لأن نصوص رسائل البنوك
القديمة قد تحتوي عليها (D-047)؛ وميزات `init/medi/fina/mark/ccmp/rlig/calt/kern` التي بدونها تتفكك الكلمات
العربية؛ ونصّ رخصة OFL داخل الخط (الرخصة تسمح بالتقليص وتشترط بقاء الإشعار والاسم).
**الحماية من الخطأ:** `scripts/font-subset/verify.py` يفحص الوجوه الثلاثة ويفشل إن نقص محرف يظهر في أي **نص**
داخل الكود (التعليقات مستثناة عمدًا)، أو نقصت كتلة العربية، أو ضاعت ميزة وصل، أو ضاع إشعار الرخصة.
اكتشف الفحص فعلًا محرفين مفقودين (≈ و⇒) فأُضيفت نطاقاتهما قبل الاعتماد.
**دليل بصري:** `docs/screenshots/16-expenses-virtualized.png` — الحروف موصولة بعد التقليص، وهي نفسها الصورة
التي تُثبت أن تحويل شاشة المصروفات إلى `FlatList` (D-048) لم يغيّر التصميم.
الخطوط الأصلية تبقى في تاريخ git، والسكربت يعيد إنتاج النتيجة. لم يُقَس على جهاز حقيقي.

### D-050 قسم الاستثمار: لا يُحذف — يُعاد تأطيره تعليميًّا بحواجز مكتوبة في الكود — 2026-11-23
سؤال المالك: أيُحذف القسم أم تُعاد صياغته؟ **القرار: لا يُحذف.** القسم لا يوصي بمنتج ولا جهة، ولا يبيع، ولا
يعد بعائد، ولا يأخذ عمولة — وحذفه يُفقد المستخدم أهم ما يحميه: معرفة أن صندوق الطوارئ وسداد الفائدة يسبقان
أي استثمار. لكن مراجعة النصوص كشفت **خمس عبارات** تقترب من حدّ «التوصية الشخصية» المرخّصة، فأُزيلت:
1. **«جاهزيتك للاستثمار: X من 3»** ← **«أساسك المالي: X من 3»**. الفحوص نفسها (طوارئ، فائدة، فائض)، لكنها
   وصف لصحة مالية لا حكم بملاءمة الاستثمار للشخص (suitability) — وهو جوهر ما يتطلب ترخيصًا.
2. **«أساسك جاهز — يمكنك التفكير في الاستثمار»** ← سرد للحالة بلا دعوة: «الثلاثة مكتملة: …».
3. **«ويمكن تخصيص جزء منه للاستثمار»** (مع الفائض) ← حُذفت الدعوة تمامًا.
4. **حقل العائد كان مملوءًا مسبقًا بـ«4»** ← **فارغ**. رقم جاهز يُقرأ كتوقّع من التطبيق؛ الآن لا حساب قبل أن
   يكتب المستخدم افتراضه هو، وعنوان الحقل يقول «ليست رقمًا نقترحه». وعنوان البطاقة «ثمن الانتظار» (تحريض ضمني)
   صار **«أثر الوقت على مبلغ تجنّبه»**.
5. **أحكام شرعية قاطعة** («الصكوك هي الصيغة المتوافقة مع الشريعة») ← وصف بلا إفتاء: «تُطرح بصيغ يُقصد بها
   التوافق، ويقرّره هيئة شرعية للمنتج نفسه — لا نحن».
كما **نُقل إخلاء المسؤولية إلى أعلى الشاشة** (كان في الأسفل) ووُسّع ليشمل: لا توصية، ولا تقييم ملاءمة، وكل رقم
حسابُ المستخدم على افتراضه. واختبار جديد يفشل إن عاد الحقل ممتلئًا أو اختفى التنبيه.
**هذا لا يُغني عن المراجعة القانونية** (بند مفتوح في `LAUNCH_CHECKLIST.md`): هذه صياغة منتج، لا رأي قانوني،
والقرار النهائي لمحامٍ يعرف لوائح هيئة الخدمات المالية العُمانية.

### D-051 الرئيسية: ترتيب مبني على سلوك القرار لا على المحاسبة — 2026-11-23
الواجهة السابقة كانت صحيحة محاسبيًّا وخاطئة سلوكيًّا: أكبر رقم فيها «صافي التدفق الشهري» — رقم تقرير، لا رقم
قرار. من يفتح تطبيقًا ماليًّا يسأل **«كم أقدر أصرف اليوم؟»**، والشهر وحدة بعيدة عن لحظة الشراء.
**التغييرات الخمسة، ومبرر كل منها:**
1. **الرقم الكبير صار «متاح لك اليوم»** (محسوب أصلًا في `safeToSpend`) مع «حتى راتبك بعد N يومًا». الناس يقررون
   بأفق اليوم لا الشهر (present bias)، ويوم الراتب علامة زمنية أوضح من «نهاية الشهر» في الخليج.
   في الأشهر السابقة أو بلا دخل مسجّل، يبقى «صافي التدفق» هو العنوان — الرقم اليومي بلا معنى هناك.
2. **«المتبقي هذا الشهر» قبل «صُرف هذا الشهر»**: المتبقي يُقرأ كشيء يُحمى، والمصروف كشيء انتهى فلا يُؤثّر
   في قرار (loss aversion / sunk cost). وبطاقة «الدخل» المستقلة أُلغيت: الدخل ليس قرارًا، وكان أكثر رقم يُخلط
   برصيد البنك — وبقي ظاهرًا كسطر صغير تحت «المتبقي» للتأكيد («الدخل: ١٬٢٠٠٫٠٠٠»).
3. **«خطوتك التالية» صعدت فوق «سجّل بلمسة»**: قرار واحد قبل أي قائمة أدوات.
4. **سلسلة التسجيل** (`recordingStreak`): «سجّلت ٣ أيام على التوالي» تظهر فقط وهي قائمة، ولا تُعرض كإخفاق أبدًا،
   وعدم التسجيل اليوم لا يكسرها (تُحسب من الأمس) — تعزيز عادة لا محاسبة. وبدل «اليوم ٠٫٠٠٠ · آخر ٧ أيام ٠٫٠٠٠»
   (صفران يقرآن كفشل) صار «لم تسجّل شيئًا اليوم»، والأرقام تعود حين يكون فيها ما يُعرض.
5. **إزالة التكرار:** بطاقة «صحتك المالية» كانت تعيد الرقم اليومي نفسه؛ صارت تحمل الدرجة ووصفها فقط.
**حدود الادعاء:** هذه **مبادئ منشورة في علم السلوك** طُبّقت على ترتيب المعلومات — **وليست نتائج قياس على
مستخدمي التطبيق**. لم نقِس شيئًا على أحد، ولن أدّعي أثرًا. التحقق: ٣٥٣ اختبارًا تمرّ، واختبار الرئيسية حُدّث
ليثبت العقد الجديد (الرقم اليومي عنوانًا، والصافي باسمه وشهره وتعريفه خطوة أدنى، ولا يُقدَّم أيٌّ منهما كرصيد بنكي).
صور: `docs/screenshots/18-home-before-after.jpg` (قبل/بعد) و`18-home-after-1.png`، `18-home-after-2.png`.

### D-052 «شخصيتك المالية» ببوابتين، والأهداف بترتيب الاقتراب من النهاية — 2026-11-23
**١. البوابة الواحدة كانت جدارًا.** طلب المالك خفض الحد الأدنى. الحد السابق (١٥ مصروفًا على ٢١ يومًا) كان **أقل**
أصلًا من مثاله (٣ مشتريات يوميًّا × ٣ أسابيع = ٦٣)، لكن المشكلة الحقيقية لم تكن الرقم بل **أنها إما/أو**: المستخدم
يرى «سجّل قليلًا أكثر» بلا أن يعرف كم بقي. **القرار: بوابتان.**
- **قراءة مبدئية** عند ٨ مصروفات يومية على ١٠ أيام: النمط نفسه والسمات نفسها، لكن موسومة **«قراءة مبدئية»**
  مع «تستقر بعد ثلاثة أسابيع، وقد تتغيّر قبلها».
- **قراءة مستقرة** عند ١٥ مصروفًا على ٢١ يومًا كما كانت.
- وقبل البوابة الأولى: **شريطا تقدّم** («مصروفات يومية ٣ من ٨»، «أيام مغطّاة ٥ من ١٠») بدل رسالة مغلقة — العدّ
  التصاعدي يدفع للإكمال، والصدق محفوظ: لا حكم يُعطى قبل أوانه.
**لماذا لا ننزل أكثر؟** تحت ١٠ أيام لا يظهر إيقاع نهاية الأسبوع أصلًا (يومان من سبعة)، فأي «نمط» يُقال عندها
يكون ضجيجًا لا قراءة. هذا حدّ من طبيعة البيانات، لا تشدّدًا.
**٢. الأهداف: الأقرب للاكتمال أولًا** (goal gradient — الناس يسرّعون قرب خط النهاية). الترتيب: النشطة قبل
الموقوفة قبل المكتملة، وداخلها الأقل تبقيًا أولًا. وأضيف تحت كل شريط **«يتبقى X»** — الشريط يقول كم قطعت،
والسطر يقول ما بقي أن تضعه، وهو الرقم الذي يُتّخذ به قرار. ووسام **«الأقرب للاكتمال»** لا يظهر إلا من ٥٠٪ فأعلى:
وسام على هدف عند ٠٪ صحيح حرفيًّا وبلا معنى (ظهر فعلًا في أول لقطة واختبار، فأُصلح).
الصور: `docs/screenshots/19-persona-progress.png`، `19-persona-provisional.png`، `19-goals-nearest.png`.
٣٥٤ اختبارًا تمرّ. المبادئ سلوكية منشورة، لا نتائج قياس على مستخدمينا.

### D-054 مراجعة عدائية منهجية: ١٢ خطأً مثبتًا، أُصلحت كلها باختبارات انحدار — 2026-11-25
طلب المالك «١٠٠٠ ملاحظة من ١٠٠٠ مستخدم بعد ٦ أشهر». **رُفض اختلاق ملاحظات مستخدمين** (قاعدة المالك نفسه: لا
تختلق تقييمات مستخدمين) — لم يستخدم التطبيق أحدٌ بعد، ولا يومًا واحدًا. البديل المُنفَّذ: **مراجعة عدائية
منهجية** بأربعة فاحصين مستقلين، كلٌّ ملزم بدليل: رقم السطر، والمُدخل الكاسر، والناتج الخاطئ مقابل الصحيح.
فحصان نجحا (المنطق/التواريخ، والبيانات/الحالة) وأعطيا **١٢ خطأً مثبتًا**؛ وفحصا النصوص والشاشات توقّفا على
حدّ استخدام ولم يُنتجا شيئًا — **ولم يُدَّعَ لهما نتائج**.

**أخطاء التواريخ (تُصيب مستخدمين حقيقيين):**
1. `guidance.ts` «تصنيف يرتفع» كان يقارن ٣٠ أو ٣١ يومًا من الشهر الحالي بـ٢٨ يومًا من فبراير ← تنبيه «ارتفاع
   ١٠٠٪» بينما الصرف **انخفض للنصف**. يقع في ٧ أيام من السنة. الآن يُقصّ الطرفان عند اليوم نفسه.
2. `guidance.ts` «ادفع لنفسك أولًا» **ميت تمامًا** لمن راتبه يوم ٢٨–٣١: الحساب كان داخل الشهر الواحد، فصار
   الفرق سالبًا في أول أيام الشهر — وهو بالضبط وقت التنبيه. الآن يستخدم الحساب العابر للشهور.
3. `selectors.ts` و`persona.ts` كانا يحسبان الأيام بطرح ٢٤ ساعة: في مناطق التوقيت الصيفي (مصر، أوروبا،
   أمريكا) **يسقط يوم كامل** من مخطط الأسبوع، وتُقرأ سلسلة التسجيل ناقصة يومًا (أُثبت: ٩ بدل ١٠). أُضيف
   `addDays` في `core/dates.ts` يحسب بالتقويم لا بالمللي ثانية، واستُخدم في الثلاثة.
4. `smart.ts` بوابة «٢٠ يومًا» كانت تسقط ساعةً بعد تغيير الساعة فيختفي نمط الأيام كله. أُضيف تقريب لليوم.

**أخطاء الحالة وقاعدة البيانات:**
5. **تبديل الشهر كان يُلغى صامتًا**: من يبدّل الشهر ثم يحفظ قبل اكتمال التحميل يعود إلى الشهر السابق. أُضيف
   `pendingMonth` فصار أي تحميل لاحق يستهدف الشهر المقصود.
6. **إعادة التعريف كانت تغيّر العملة فوق بيانات قائمة**: كل المبالغ أعداد صحيحة بوحدات العملة الحالية، فتحويل
   OMR (٣ منازل) إلى SAR (٢) **يضرب كل رقم في التطبيق بعشرة**. الآن لا تتغيّر العملة ما دام هناك دخل أو مصروف.
7. وكانت تُعيد حدّ الميزانية إلى قيمة التعريف وتمحو تعديل المستخدم ← `INSERT OR IGNORE`.
8. **تصنيف مدمج كان يُحذف نهائيًّا** (لا يُعاد زرعه إلا في v1)، فيتعطّل «تسجيل سداد الالتزام كمصروف» إلى الأبد.
   الآن يُؤرشَف ولا يُحذف.
9. **دوران الشهر كان يُفقد** إذا استُؤنف التطبيق قبل جاهزيته. 10. تسريب اتصال قاعدة البيانات عند فشل بعد
   الفتح. 11. رفض غير ملتقط من تحميل جارٍ بعد إغلاق القاعدة. 12. نسخة احتياطية تُقرأ بعشر عمليات منفصلة فقد
   تتناقض جداولها؛ صارت لقطة واحدة داخل معاملة.

**ما رفضه الفاحصان صراحةً وكان سليمًا:** ترحيل v1→v2، المفاتيح الأجنبية، التصنيفات المؤرشفة في السجل، قيم
الإعدادات الافتراضية، حماية القسمة على صفر، `financeEngine` كاملًا، `core/currency` و`amountParser`،
ونوافذ «آخر ٣ أشهر».
**الاختبارات: ٣٦٧ (+١٣).** ملف `__tests__/dst.test.ts` يشغّل توقيت نيويورك لحراسة أخطاء التوقيت الصيفي.

### D-055 من تطبيق خليجي إلى تطبيق عربي: ٢٦ دولة، تقويم هجري، وأجهزة لوحية — 2026-11-25
التقييم الصادق في الرسالة السابقة قال إن التطبيق **خليجي لا عربي**: نصف دول الجامعة العربية خارج التغطية.
**ما نُفّذ:**
١. **العملات: ١٠ ← ٢٦.** كل عملات الجامعة العربية الـ٢٢ موجودة الآن (العراق، المغرب، تونس، الجزائر، ليبيا،
   لبنان، سوريا، السودان، اليمن، موريتانيا، الصومال، جيبوتي، جزر القمر، فلسطين) مع أُسُسها من ISO 4217:
   ثلاث منازل لدنانير الخليج وتونس وليبيا والعراق، و**صفر منازل** للفرنك الجيبوتي والقمري — وأُضيف اختبار
   يثبت أن عملة بلا كسور تحفظ الأرقام صحيحة بلا اختراع منازل.
٢. **«بلدك» إعداد مستقل عن العملة** (`src/core/countries.ts`). الاستنتاج القديم من العملة كان خطأً مفاهيميًّا:
   العملة ليست بلدًا (من يحمل الدولار قد يكون في أي مكان)، وعدة دول تتشارك عملة. نهاية الأسبوع الآن من البلد:
   الجمعة/السبت في عُمان والسعودية والعراق ومصر…، والسبت/الأحد في الإمارات والمغرب وتونس والجزائر ولبنان
   وجزر القمر. ومن لم يختر بلدًا بعد: تُستنتج من العملة، وإن لم تُعرف فالسبت/الأحد (الأشيع عالميًّا).
٣. **التقويم الهجري** تحت اسم الشهر في كل شاشة (`hijriMonthLabel`). مبني على تقويم النظام (أم القرى) لا على
   جدول مضمّن: الجدول يحتاج تمديدًا يدويًّا كل بضع سنوات ثم يُخطئ صامتًا. وإن لم يملك الجهاز البيانات —
   بعض نسخ أندرويد — **لا يُعرض شيء** بدل عرض تاريخ ميلادي بثوب هجري (الدالة تتحقق أن الناتج ليس ميلاديًّا).
٤. **الأجهزة اللوحية والوضع الأفقي**: `supportsTablet: true` و`orientation: default`، مع **حدّ عرض للقراءة
   (٧٢٠)** يُوسّط العمود بدل تمديده عبر شاشة iPad — طول السطر وأعمدة المبالغ تبقى مقروءة.
**ما لم يُنفَّذ بعد:** الفرنسية (لازمة للمغرب العربي) — ترجمة ٤٦٠+ نصًّا تحتاج مراجعة ناطق بالفرنسية قبل
الإطلاق، ولن أنشر ترجمة آلية في منتج مالي. الاختبارات: ٣٧٠.

### D-056 أحجام الأزرار: مقاسان بدل مقاس واحد، وزر عائم دائري — 2026-11-25
ملاحظة المالك على أحجام الأزرار صحيحة، والدليل في اللقطات نفسها: **الزر العائم كان يغطّي أزرار «خطوتك التالية»**
في كل لقطة للرئيسية تقريبًا. السبب أن كل الأزرار كانت بمقاس واحد (٤٨ ارتفاعًا و٢٤ حشوًا جانبيًّا)، والزر العائم
شريطًا عريضًا يحمل كلمة «إضافة مصروف».
**ما تغيّر:**
١. **مقاسان:** `md` (٤٨) للقرار الحقيقي، و`sm` (٤٠) للإجراءات الثانوية داخل البطاقات («ليس الآن»، «عرض الكل»،
   «إضافة مبلغ»، «سحب»). والمقاس الصغير **يحتفظ بهدف لمس ٤٨** عبر `hitSlop` — يبدو أصغر فقط، ولا يصعب لمسه.
٢. **أزرار بلا خلفية** (`text`/`danger`) حشوها الجانبي صار ١٢ بدل ٢٤: لا معنى لبرميل فراغ حول نصّ بلا خلفية.
٣. **الزر العائم دائري ٥٦×٥٦** بأيقونة فقط: مساحته صارت نحو **خُمس** ما كانت، فلم يعد يغطّي شيئًا. والكلمة
   باقية اسمًا لقارئ الشاشة وفي الضغط المطوّل، وهدف اللمس ٥٦ أي فوق الحد.
٣٧٠ اختبارًا تمرّ. صورة قبل/بعد: `docs/screenshots/22-buttons-before-after.jpg`.

### D-057 أحدث ما في الصناعة: ما تبنّيناه وما رفضناه — 2026-11-25
بحث في اتجاهات بناء التطبيقات وتصميمها أواخر ٢٠٢٦، ثم **تبنٍّ انتقائي**: ما يخدم تطبيقًا ماليًّا عربيًّا يُنفَّذ،
وما هو موضة تُضعف القراءة يُرفض صراحةً.

**ما نُفِّذ:**
١. **React Compiler** (`experiments.reactCompiler`): يُضيف الحفظ (memoisation) تلقائيًّا في البناء بدل كتابة
   `useMemo`/`memo` يدويًّا في كل شاشة — وهو بالضبط ما رفضته في D-048 بعد القياس لأن كلفته اليدوية تفوق مكسبه.
   الآن يأتي مجانًا. البناء يؤكّد التفعيل («React Compiler enabled»)، والتطبيق يعمل بلا تغيّر سلوكي
   (٣٧٠ اختبارًا + لقطة بعد التفعيل).
٢. **الزجاج السائل على طبقة التنقّل فقط** (شريط التبويب على iOS 26 عبر `tabBarBackground`): توصية Apple
   والممارسة السائدة أن تكون المادة على ما **يطفو فوق** المحتوى لا على المحتوى نفسه. محتوانا يبقى معتمًا،
   وعلى أي جهاز لا يرسم المادة يعود الشريط صلبًا تلقائيًّا.
٣. **إيماءة الرجوع التنبّؤية على أندرويد** (`predictiveBackGestureEnabled: true`): كانت معطّلة، وهي اتجاه
   المنصّة الذي يُفرض على ما يستهدف SDK 36. **لم تُختبر على جهاز** — بند تحقّق مفتوح لأن شاشة التعريف
   تستخدم `BackHandler`.

**ما رُفض عمدًا:**
- **إعادة تصميم كاملة على Material 3 Expressive**: لدينا هوية محدّدة (أخضر داكن + ذهب) ونظام رموز متماسك،
  واستبدالها بألوان النظام الديناميكية يمحو ما يميّز التطبيق بصريًّا. نأخذ مبدأها (تمييز العناصر المهمة) لا شكلها.
- **الزجاج خلف النصوص والأرقام**: يضرب التباين الذي نختبره آليًّا عند ٤٫٥:١، وتطبيق مالي يُقرأ فيه الرقم أهم
  من بريقه.
- **الترقية إلى React Native 0.87/0.88**: Expo SDK 57 مثبّت على 0.86.3، والقفز خارج ما تدعمه المنصّة يكسر
  الوحدات الأصلية بلا مكسب. نسختنا (expo 57.0.27) **فوق** الرقعة التي أصلحت تسريب ذاكرة Hermes (57.0.17).

**المصادر مدوّنات وتغييرات منشورة، لا دراسات**؛ ولم أنقل أي رقم أداء من مدوّنة كحقيقة.

### D-058 المرحلة ١ من «التحوّل الشامل»: الاستعادة من نسخة احتياطية، بلا ثقة في الملف — 2026-11-28
وصل «برومبت رئيسي» من ١٦ بندًا بثماني مراحل. **قبل أي تعديل** كُتب تقرير فحص مطابق للبرومبت بندًا بندًا
(`docs/TRANSFORMATION_PLAN.md`): ✅ لما له ملف واختبار، 🟡 جزئي، ❌ غائب. أخطر نقص في **حماية البيانات** —
عنوان المرحلة الأولى — كان أن **التصدير موجود والاستعادة لا**: هاتف ضائع يعني بيانات ضائعة، وبند القبول ١٢ يفشل.
**ما بُني:**
- `parseBackup` يقرأ الملف **دون أن يثق به**: لنا، بصيغة نعرفها، من مخطط لا أحدث من التطبيق؛ جداول من قائمتنا فقط؛
  أسماء الأعمدة معرّفات بسيطة فقط (**حارس حقن SQL**، لأن أسماء الأعمدة تدخل نصّ الاستعلام)؛ القيم نصوص أو أرقام
  أو null؛ وكل مبلغ `*_minor` عدد صحيح آمن.
- `restoreTables` يستبدل كل شيء **في معاملة واحدة**، ويتحقق من كل عمود مقابل الجدول الحقيقي (`PRAGMA table_info`).
  أي فشل — عمود مجهول، مصروف يشير لتصنيف غير موجود — **يُرجع كل شيء كما كان**.
- **إعداد قفل التطبيق يبقى للجهاز** ولا يُستعاد من الملف: هو ملك الهاتف لا البيانات (نسخة من جهاز بلا قفل لا تُسقط
  قفل جهاز يملكه).
- الواجهة: اختيار ملف ← تحقق ← **سؤال يعرض بالضبط ما سيُستبدل** (عدد المصروفات والدخل والأهداف وتاريخ النسخة)
  ← كتابة واحدة. الملف التالف لا يصل حتى إلى السؤال.
- قائمة جداول واحدة للتصدير والاستعادة، فلا يمكن أن يُنسخ جدول ولا يُستعاد.
**الاختبارات: ٣٧٥ (+٥)** — منها: تصدير ثم تعديل ثم استعادة يعيد البيانات حرفيًّا؛ ملف ينكسر في منتصفه لا يمسّ
البيانات؛ محاولة حقن SQL في اسم عمود تُرفض؛ مبلغ كسري أو ضخم يُرفض؛ القفل يبقى.
**تدقيق الشبكة والسجلات:** لا `fetch` ولا `XMLHttpRequest` ولا `WebSocket` في الكود، ولا `console` واحد؛
والحزمة الوحيدة القادرة على الاتصال `expo-updates` على `NEVER` في الإنتاج.
**لم يُختبر على جهاز:** اختيار الملف وقراءته (`expo-document-picker` 57.0.3، مضمّن في Expo Go).


### D-059 دفتر استثماراتي وسجلّ القرارات — 2026-11-28
**المحرّك** (`domain/ledger.ts`): يعيد تشغيل عمليات الاستثمار بترتيب التاريخ بطريقة **متوسط التكلفة المرجّح**؛
البيع الجزئي يحقّق مقابل المتوسط ويترك الباقي بنفس المتوسط؛ التوزيعات والرسوم المستقلة خارج التكلفة؛ الكميات
بالأجزاء من المليون (نصف غرام ذهب دقيق)؛ والقيمة **فقط** حين يُدخل المستخدم سعرًا، وإلا «مجهولة» لا صفر.
**لا جمع بين عملات أبدًا**: المجاميع لكل عملة، لأن الجمع يحتاج سعر تحويل ومصدرًا وتاريخًا لا نملكها.
**التخزين** (مخطط v3): `holdings` و`holding_txs` مع حقلَي سجلّ القرارات (لماذا، المخاطر المفهومة). المستودع
يعيد تشغيل السجلّ داخل المعاملة نفسها، فيرفض بيع وحدات أكثر مما كان مملوكًا **في ذلك التاريخ**، ويرفض حذف
شراء يعتمد عليه بيع لاحق. والجدولان ضمن النسخ والاستعادة.
**تصحيح من اللقطات قبل التسليم:** القيمة تُقارن بتكلفة **ما له سعر فقط**؛ مقارنتها بالتكلفة الكلية مع وجود
استثمار بلا سعر أظهرت خسارة وهمية — وهو بالضبط «النتيجة المضللة عند نقص البيانات» التي يمنعها البرومبت.

### D-060 تعليم الاستثمار: خمسة فحوص، ستة مفاهيم، ثلاث حاسبات — 2026-11-28
- **الاستعداد ٥ فحوص**: أُضيف «صرف شهري مستقر» (تفاوت الأشهر المكتملة ≤ ٢٠٪) و«أموال الطوارئ منفصلة» (هدف
  نشط باسم صندوق الطوارئ بأي من اللغتين). كلاهما يقول «يحتاج بيانات» بدل التخمين. لا تصنيف لملاءمة منتج.
- **ستة مفاهيم**: المخاطرة والعائد، التنويع، التضخم، تراكم الرسوم، الورقي مقابل المحقّق، الاستثمار مقابل المضاربة.
- **حاسبات**: الرسوم، القوة الشرائية، والانخفاض مع الارتفاع اللازم للعودة (−٥٠٪ يحتاج +١٠٠٪). **كل الحقول
  فارغة** — رقم مملوء مسبقًا يُقرأ توقعًا منّا (D-050) — والنتيجة مصاغة حسابًا لا توقعًا.

### D-061 الرئيسية «أين أنا»، وأساس كل خطوة، ووتيرة الأهداف — 2026-11-28
- **«نظرة سريعة»**: صندوق الطوارئ بأشهر الأساسيات (الهدف ٣)، الالتزامات المستحقة خلال ١٠ أيام (يوم ٣١ يُقصّ
  لآخر شهر قصير، والالتزام بلا يوم استحقاق يُتخطّى لا يُخمَّن)، وصافي الثروة المسجّل.
- **لكل خطوة إرشاد**: «البيانات: كافية/محدودة» (الخطوات التي تقارن الأشهر محدودة بأقل من شهرين) و«يُراجع في»
  (نهاية الشهر، أو بعد الراتب بثلاثة أيام لـ«ادفع لنفسك أولًا»).
- **وتيرة كل هدف**: ما أضافه المستخدم فعلًا في آخر ٩٠ يومًا (أو منذ إنشاء الهدف) مقابل ما يحتاجه الموعد —
  «على المسار» أو «أقل بـX شهريًّا، يمكنك تعديل المبلغ أو الموعد». لا حكم قبل مرور شهر، ولا وعد بتحقيق الهدف.
- **إصلاح تخطيط**: سطر الأرقام في «سجّل بلمسة» صار يلتف تحت العنوان بدل أن يفيض عن شاشة ٣٩٠ نقطة.

### D-062 نظرة للأمام داخل الشاشات — 2026-12-03
- **نفاد الميزانية** (`domain/forecast.ts`): وتيرة الشهر حتى اليوم (المصروف ÷ الأيام المنقضية) ممدودة لآخر الشهر.
  يظهر تحت كل ميزانية «بهذه الوتيرة تنفد يوم 24 أكتوبر» أو «نحو X آخر الشهر — ضمن الحد». لا حكم قبل اليوم الخامس،
  ولا وتيرة للفواتير الثابتة (إيجار، كهرباء…) لأنها تُدفع مرة واحدة.
- **موعد الوصول للهدف**: بما أضافه المستخدم فعلًا في آخر ٩٠ يومًا (القاعدة نفسها في D-061): «بوتيرتك الفعلية تصل في
  يوليو 2027» أو «… بعد موعدك». لا تاريخ قبل مرور شهر على الهدف، ولا تاريخ إن لم يُودَع شيء.
- **القادم للدفع**: الأقساط المسجّلة غير المدفوعة لشهر استحقاقها + المدفوعات التي تكرّرت شهريًّا في آخر ٣ أشهر
  (موسومة «متوقع»). القسط المدفوع يختفي، ومدفوعات فئة الديون لا تتكرر مع جدول القرض.
- «اسأل ثروتي» يجيب «وش المدفوعات القادمة؟»، ويضيف تاريخ النفاد لجواب الميزانية وشهر الوصول لجواب الهدف.

### D-063 «لك»: ترتيب شخصي يتعلّم على الجهاز — 2026-12-03
خطوات خوارزميات التواصل نفسها (مرشّحات ← تقييم ← ترتيب ← تعلّم من التفاعل) لكن **لمصلحة مال المستخدم لا وقته**:
- التقييم = قرب الأثر المالي + حجم المبلغ نسبةً للدخل، مضروبًا في اهتمام مُتعلَّم لكل موضوع
  (المدفوعات، الميزانيات، الأهداف، الصرف، التوفير).
- إشارتان فقط: فتح بطاقة أو السؤال عن الموضوع في «اسأل ثروتي» (نصف وزن) يرفعه، و«أقل من هذا» يخفضه بضعف السرعة
  ويخفي البطاقة بقية الشهر. الأوزان تتنصّف كل شهر فلا يحكم اهتمام عابر الترتيب للأبد.
- **ما لا تفعله**: لا تُخفي ولا تُنزّل العاجل (قسط اليوم/غدًا، ميزانية تنفد خلال ٣ أيام) مهما تعلّمت؛ ٣ بطاقات
  فقط، بلا تمرير لا نهائي ولا سلاسل؛ كل بطاقة تقول «لماذا»؛ وتعرض ما تعلّمته مع «ابدأ من جديد».
- التخزين: مفتاح `feed_prefs` في جدول الإعدادات الموجود (لا ترحيل)، على الجهاز فقط، ضمن النسخة الاحتياطية.

### D-064 الرئيسية v2: رقم واحد كبير، وأقسام بدل بطاقات متساوية — 2026-12-03
ملاحظة المالك: «التصميم سيئ جدًا وليس منافسًا عالميًا». المشكلة لم تكن الألوان بل **الترتيب**: ١٣ بطاقة بالوزن نفسه،
ونصوص رمادية طويلة، فلا شيء يقود العين. القرار:
- **رقم واحد كبير** (٤٦ نقطة، `Type.hero`): «متاح لك اليوم». تحته شريط واحد للشهر (المصروف من الدخل) والمتبقي على
  الطرف الآخر. حُذف شريط نسبة الادخار وفقرة الأساس من البطاقة؛ الأساس خلف زر «لماذا هذا الرقم؟».
- **رأس الشاشة**: اسم التطبيق والشهر الهجري، والتنقل بين الأشهر كبسولة صغيرة بدل سطر كامل.
- **«اسأل ثروتي» شريط بحث** بمثال من بيانات المستخدم نفسه.
- **«سجّل بلمسة» أيقونات دائرية** قابلة للسحب، و**«لك» بطاقات أفقية** قابلة للسحب (العاجل بخلفية تحذير).
- **«صورتك المالية» شبكة مربعات** بدل ست بطاقات (الصحة، المستحق، الطوارئ، التسريبات، الثروة، الاستثمار، المبادئ،
  الشخصية): لكل مربع عنوان وقيمة قصيرة ونقرة واحدة لشاشته. التنبيهات تظهر فقط حين يوجد تنبيه.
- بطاقة الأهداف خرجت من الرئيسية (تبويب الأهداف + بطاقة الوصول في «لك» يكفيان).
- النتيجة على البيانات التجريبية نفسها: طول الصفحة ٢٧٧٥ نقطة بدل ٣٢٩٧ (−١٦٪)، و١٠ أقسام بدل ١٥.

### D-065 لغة الرئيسية v2 على المصروفات والتحليلات والأهداف — 2026-12-03
وافق المالك على اتجاه D-064 («نعم amazing»)، فطُبّق على بقية التبويبات:
- **رأس موحّد** (`ScreenHeader`): عنوان التبويب والشهر الهجري، والشهر كبسولة صغيرة. يحلّ محل شريط العنوان + سطر الشهر.
- **رقم واحد كبير لكل شاشة**: المصروفات «صُرف في ديسمبر» مع شريط واحد لأين ذهب (أكبر ٣ تصنيفات والباقي)؛
  التحليلات الرقم نفسه مع شارتي المقارنة بالشهر الماضي وسطر التوقع؛ الأهداف «مدّخر في أهدافك» من مجموع الأهداف.
- **المصروفات مجمّعة حسب اليوم** («أمس»، «الخميس، 17 ديسمبر» ومجموع اليوم) كما في كشوف البنوك؛ الملاحظة («قهوة»)
  تتقدّم والتصنيف تحتها؛ البحث كبسولة؛ التصنيف المختار ممتلئ.
- **التحليلات مرتّبة بالسؤال**: الشهر ← إلى أين ذهب مالك (صعد من الأسفل) ← الصحة ← الأنماط ← آخر ٦ أشهر.
  بطاقة «مقارنة بالشهر الماضي» صارت شارتين في أعلى الشاشة.
- **الأهداف**: حلقة تقدّم بالنسبة بجانب الاسم والموعد، والخطة (المطلوب شهريًا، الوتيرة الفعلية، شهر الوصول) في لوح واحد.
- عناوين الأقسام (`SectionHeader`) بحجم ٢٠ بدل الشريط الذهبي الصغير.

### D-066 المرحلة ٠: تثبيت الأساس دون تغيير أي سلوك — 2026-12-05
وافق المالك على **المرحلة ٠ فقط**. القاعدة: لا ترحيل للقاعدة، لا تغيير في المنطق المالي، لا مكتبات أمان، لا تغيير في الواجهة، لا حذف.
- **نقطة استرجاع**: الفرع نظيف ومطابق للمستودع البعيد على `79eb225` قبل أي تعديل.
- **فهرس وثائق رسمي** `docs/INDEX.md`: كل وثيقة مصنّفة (مرجعية/مرجع/تاريخية). لم تُحذف أي وثيقة؛ أُضيف سطر إشارة فقط في `README.md` و`ARCHITECTURE.md`.
- **ESLint**: أُضيف بالإصدار الذي يعتمده Expo SDK 57 نفسه (`eslint@^9` و`eslint-config-expo ~57.0.2`) كاعتمادية تطوير فقط، بقالب Expo الرسمي.
  لم تتغيّر نسخة أي حزمة قائمة (فُحص ملف القفل مُدخلًا مُدخلًا). النتيجة: ٣٨ خطأً و٥٠ تحذيرًا.
  كل الأخطاء من قواعد React Compiler الجديدة في كود الحركة والإعداد والقفل، فلم تُصلَح جملةً لأن إصلاحها يمسّ سلوك القفل.
  اللنت في CI **للتقرير فقط** حتى تصل الأخطاء إلى صفر.
- **الدقة المالية**: فُحصت كل عمليات المال. أُضيف `__tests__/precision.test.ts` (١٧ اختبارًا جديدًا) يثبّت السلوك الحالي دون تغييره.
  وُجدت ثغرة واحدة مثبتة: الاستعادة تقبل كسورًا في أعمدة صحيحة لا تنتهي بـ `_minor` (مثل `quantity_micro`)، فيتعطّل حساب الاستثمار عند قراءتها.
  **لم تُصلَح** في المرحلة ٠، وهي أول بند في المرحلة التالية.
- **تطبيق Flutter**: ثبت بالفحص أنه لا يتداخل مع بناء Expo. اقتراح الأرشفة في `legacy/flutter-v0.1/` ينتظر موافقة المالك، ولم يُنقل شيء.
- التفاصيل: `docs/PHASE_0_COMPLETION_REPORT.md`.

### D-067 زر الإضافة العائم يتنحّى أثناء القراءة — 2026-12-05
وافق المالك على أول إصلاح من خطة الشاشة الرئيسية (المشكلة I1: زر «+» يغطي محتوى).
- **السلوك**: يختفي الزر (تلاشٍ وانزلاق ٢٠٠ مللي ثانية) عند النزول في الصفحة، ويعود عند أي صعود، وفي أعلى الصفحة، وفي نهايتها. نهاية الصفحة آمنة لأن كل شاشة فيها الزر تترك ١٢٠ نقطة فارغة في الأسفل.
  يطبَّق على الرئيسية والمصروفات والأهداف. لا يتغيّر ما يفعله الزر ولا مكانه ولا حجمه ولا لونه.
- **إمكانية الوصول**:
  - مع قارئ الشاشة (VoiceOver/TalkBack) لا يختفي أبدًا.
  - مخفيًّا، لا يستقبل لمسًا ويُخفى عن قارئ الشاشة.
  - مع «تقليل الحركة» يتبدّل دون حركة.
- **التنفيذ**: قاعدة نقية `fabScrollStep` في `src/ui/fabScroll.ts` (تتجاهل الاهتزاز تحت ٨ نقاط، وتجمع التمرير البطيء). أُضيف `onScroll` اختياري لـ `Screen` و`hidden` اختياري لـ `Fab`.
  لا تغيير في المنطق المالي أو التنقل أو قاعدة البيانات.
- **معاينة الويب فقط**: يوضع الزر على الجانب الفعلي (يسار في العربية) لأن react-native-web يضع `end` يمينًا دائمًا. الهاتف بلا تغيير.
  ولا يُستعلم عن قارئ الشاشة على الويب لأن react-native-web يجيب «نعم» دائمًا.
- **الاختبارات**: `__tests__/fab.test.tsx` (١٣ اختبارًا). المجموع ٥٠٧ ناجحًا. أخطاء اللنت ٣٨ كما هي، والتحذيرات من ٥٠ إلى ٤٨.

### D-068 أساسيات الشاشة الرئيسية: شريط تقدّم واحد، أيقونات بأربعة ألوان، طبقة خلفية جديدة — 2026-12-05
وافق المالك على باقي الخطوة H1 من خطة الشاشة الرئيسية.
- **طبقة `surfaceTonal`** (إضافة، لا يتغيّر أي لون قائم): طبقة محايدة لمسارات أشرطة التقدّم وأيقونات «لم يُعدّ بعد».
  - في الوضع الفاتح تساوي `surfaceMuted`، فلا يتغيّر شكل الشاشات الفاتحة.
  - في الوضع الداكن `#2A302D`: يظهر المسار على البطاقة بنسبة ١٫٣:١ بعد أن كان ١٫١:١ ويكاد يختفي.
  - كل ألوان النص عليها ≥ ٤٫٥:١، وكل ألوان التعبئة ≥ ٣:١.
- **`ProgressBar` واحد** بدل أربع نسخ (البطاقة الرئيسية، `LabeledProgress`، ملخص الأهداف، الاستبيان):
  - نفس الشكل في كل مكان: تعبئة مستديرة الطرفين من جهة البداية.
  - عتبات الميزانية كما هي: ٨٠٪ كهرماني، وفوق ١٠٠٪ أحمر.
  - التغيير المرئي الوحيد: طرف التعبئة في أشرطة الميزانيات والصحة والشخصية صار مستديرًا بدل المربّع.
- **`IconChip` بأربعة ألوان فقط**: أخضر الهوية، أخضر «جيد»، برتقالي «يحتاج انتباهًا»، رمادي «يحتاج بيانات».
  طُبّق على مربعات «صورتك المالية»، فصارت ٨ ألوان مختلفة ٤ ألوان كحد أقصى.
  - صحتك المالية: ممتازة/جيدة = أخضر «جيد»، وغير ذلك برتقالي. كانت «تحتاج عملاً» حمراء، والأحمر محجوز لتجاوز الميزانية والتدفق السالب (D-021).
  - صندوق الطوارئ: أقل من ٣ أشهر برتقالي، و٣ أشهر فأكثر أخضر «جيد»، وبلا بيانات رمادي.
  - باقي المربعات: أخضر الهوية إذا كانت لها بيانات، ورمادي إذا كانت تطلب بيانات.
  - المعنى دائمًا بالكلمات، والأيقونة مخفية عن قارئ الشاشة.
- **لم يتغيّر**: الأرقام، النصوص، الترتيب، التنقل، معرّفات الاختبار، ارتفاع الصفحة (٢٧٧٥ نقطة كما هو).
- **مؤجَّل إلى خطوة الوضع الداكن (H6)**: رفع طبقة البطاقات نفسها. تمسّ كل البطاقات في التطبيق والمساحات الغائرة داخلها، فتحتاج مراجعة بصرية لكل الشاشات.
- **الاختبارات**: `__tests__/indicators.test.tsx` (٥٨ اختبارًا). المجموع ٥٦٥ ناجحًا. أخطاء اللنت ٣٨ كما هي.

### D-069 الشاشة الرئيسية H2 + H3 + H5 + H6: القوس العُماني، نمطا بطاقات، أسبوع مضغوط، طبقات الوضع الداكن — 2026-12-05
وافق المالك على الخطوات الأربع («نفّذ الكل») وعلى القوس العُماني توقيعًا للبطاقة الرئيسية.
- **H2، القوس العُماني (`ArchMotif`)**: قوس أيقونة التطبيق نفسه بدل الدائرتين العامّتين.
  - خطّ القوس بالأبيض بشفافية ٩٪ في الفاتح و٧٫٥٪ في الداكن، ومعه إطار داخلي أخفت. ساقاه تنزلان خارج حافة البطاقة.
  - الخط الذهبي العائم أعلى البطاقة صار رأس القوس المدبّب. تباين الذهبي على الأخضر ٤٫٤:١ في الفاتح و٥٫٧:١ في الداكن، والمطلوب لخطّ غير نصّي ٣:١.
  - زخرفة فقط: مخفي عن قارئ الشاشة ولا يستقبل اللمس. متناظر فلا يُعكس، ويقع في جهة النهاية بعيدًا عن الرقم وعن زر إخفاء المبالغ.
  - طُبّق أيضًا على `HeroPanel` (تسريبات المال، صافي الثروة، المبادئ، الاستثمار، الشخصية) بحجم أصغر، لتكون الهوية واحدة.
- **H2، التاريخ الهجري**: سطر واحد في الترويسة. زرّا الشهر رُسما أصغر (٣٦×٤٠) مع بقاء منطقة اللمس ٤٨×٤٨، فاتّسع المكان للنص. «Jumada II – Rajab 1448 AH» لم يعد ينكسر على سطرين.
- **H2، خانة «اسأل ثروتي»**: ملاحظة المستخدم داخل المثال تُعزل اتجاهيًا (FSI…PDI)، فلا تقلب كلمةٌ عربية ترتيب الجملة الإنجليزية ولا العكس. للعرض فقط؛ قارئ الشاشة يقرأ النص كما هو.
- **H3، نمطان للبطاقات فقط**:
  - `surface`: بطاقة بيضاء + خط رفيع + ظل خفيف لكل محتوى.
  - `tonal`: لوح أخضر فاتح بلا خط ولا ظل لـ«خطوتك التالية» وحدها.
  - العناوين خارج البطاقات (الدخل، تنبيهات، الميزانيات، آخر ٧ أيام).
  - خانة «اسأل» صارت حقلًا مملوءًا لا بطاقة.
  - بطاقات «لك» بنمط واحد؛ العاجل منها بعلامة برتقالية رفيعة على حافة البداية.
  - الخطوات الإضافية في «خطوتك التالية» بزرّ محدّد بدل الزرّ الملوّن، لأن الزرّ الملوّن كان بلون اللوح نفسه.
- **H5، الأسبوع المضغوط**: الأعمدة بارتفاع ٥٦ بدل ٩٦، والأيام بلا صرف نقطة صغيرة بدل عمود فارغ.
- **H6، طبقات الوضع الداكن**: البطاقة درجة فوق الخلفية (`#1A201D`، ١٫١٤:١ بعد ١٫٠٨:١). الطبقات المحايدة ارتفعت معها بالترتيب نفسه. كل النصوص ما زالت ≥ ٤٫٥:١.
- **لم يتغيّر**: الأرقام والحسابات، النصوص، التنقل، معرّفات الاختبار، `ui.test.tsx`. مقارنة البكسل مع الصور السابقة: كل الشاشات الفاتحة الأخرى مطابقة تمامًا، والتغيير محصور في الرئيسية وأعلى ألواح `HeroPanel` وكبسولة الشهر.
- **لم يُنفَّذ (بانتظار قرار المالك)**:
  - I10: عدم تكرار الدفعة القادمة بين «لك» ومربّع «مستحق قريبًا».
  - ترتيب مربعات «صورتك المالية» حسب الإلحاح.
  - ألوان موسمية لرمضان والعيد.
- **الاختبارات**:
  - `__tests__/arch.test.tsx` (١٤ اختبارًا)؛
  - إضافات في `__tests__/indicators.test.tsx`: تباين اللوح الأخضر وترتيب الطبقات الداكنة؛
  - المجموع ٥٩٢ ناجحًا. `tsc` نظيف. أخطاء اللنت ٣٨ كما هي.

### D-070 التراجع عن القوس العُماني (شكل البوابة) — 2026-12-05
لم يعجب المالكَ شكلُ البوابة بعد رؤيته، وطلب الرجوع إلى السابق.
- عادت البطاقة الخضراء الرئيسية كما كانت قبل D-069: دائرتان هادئتان في الزاوية، وخط ذهبي رفيع أعلى البطاقة.
- عاد `HeroPanel` في الشاشات الأخرى إلى الخط الذهبي وحده.
- بقي ملف `src/ui/ArchMotif.tsx` واختباره دون استخدام، لأن حذف الملفات يحتاج إذن المالك.
- باقي D-069 كما هو: التاريخ الهجري في سطر واحد، عزل النص في خانة «اسأل»، نمطا البطاقات، الأسبوع المضغوط، طبقات الوضع الداكن.

### D-071 رسالة البنك صارت تُستخدم في التطبيق: لصق أو رابط ← مراجعة ← حفظ — 2026-12-05
طلب المالك البدء بأول بند في خطة التفوق: تسجيل المصروف من رسالة البنك، بلا ربط بنكي وبلا رفع بيانات. كان محرّك القراءة (D-047) جاهزًا ومختبرًا، لكنه غير موصول بأي شاشة.
- **شاشة جديدة `src/app/bank-sms.tsx`، «من رسالة البنك»**:
  - تُفتح من رابط صغير تحت حقل الملاحظة في «إضافة سريعة».
  - يلصق المستخدم الرسالة، فتظهر فورًا: المبلغ، والنوع، والمحل، وآخر أربعة أرقام من البطاقة.
  - زر «متابعة» يفتح «إضافة سريعة» والمبلغ والمحل معبّآن. التصنيف يُقترح من اسم المحل كما في الكتابة العادية.
- **لا شيء يُحفظ تلقائيًا**: الحفظ بزر «حفظ» في «إضافة سريعة» فقط، مع التراجع المعتاد.
- **الصدق**:
  - رسالة لا نفهمها، أو رمز تحقق، أو إعلان: لا نخمّن مبلغًا، ونعرض «أضفه يدويًا».
  - الإيداع والراتب لا يتحوّلان إلى مصروف أبدًا، ونعرض «افتح الدخل».
  - العملة الأجنبية تُعرض كما كتبها البنك ولا تُحوَّل، ولا يُنقل مبلغها كأنه بعملة المستخدم.
  - السحب النقدي والتحويل يأتيان مع تنبيه حتى لا يُحسب المبلغ مرتين.
  - المبلغ نفسه المسجّل اليوم أو أمس يظهر معه تنبيه «تأكد أنه ليس المصروف نفسه».
- **الرابط `tharwati://bank-sms?text=…`**:
  - يعبّئ الرسالة فقط ولا يحفظ شيئًا، والنص محدود بـ١٠٠٠ حرف.
  - يمكّن لاحقًا من اختصار iPhone يرسل رسالة البنك إلى التطبيق. **لم يُجرَّب على جهاز حقيقي بعد**، فلا نعرضه للمستخدم ولا نعد به قبل التجربة.
- **«إضافة سريعة»** تقبل الآن `amount` و`note` من الرابط:
  - يُقبل الرقم البسيط فقط (حتى ثلاث منازل)، وأي شيء آخر يُهمل.
  - بعد الحفظ تعود إلى الرئيسية إن لم تكن هناك شاشة قبلها.
- **أيقونة جديدة** `message` (Phosphor ChatCenteredText) عبر `scripts/gen-icons.py`.
- **لم يُبنَ (يحتاج المالك)**: زر «مشاركة ← ثروتي» في قائمة الرسائل يحتاج وحدة أصلية جديدة لاستقبال النص المشارَك، وتجربة على جهاز. سُجّل قرارًا مفتوحًا O-9.
- **الاختبارات**: `__tests__/bankSms.test.tsx` (٧ رحلات كاملة على المسارات الحقيقية وقاعدة SQLite، كل الرسائل فيها مصطنعة). المجموع ٥٩٩ ناجحًا، `tsc` نظيف، أخطاء اللنت ٣٨ كما هي، و`ui.test.tsx` لم يُلمس.

### D-072 مظهر زجاجي مستقبلي: خلفية «شفق» وبطاقات زجاج مُصنفَر — 2026-12-05
طلب المالك «Glassy design futuristic». هذا يعدّل ما رفضه D-057 («الزجاج خلف النصوص والأرقام»)، والسبب أن الخطر الذي رُفض من أجله، أي ضرب التباين، صار مقيسًا ومضمونًا باختبار آلي بدل أن يُفترض.
- **الخلفية (`Aurora` في `src/ui/glass.tsx`)**: خلف كل شاشة رئيسية تدرّج هادئ من لون الخلفية إلى درجة أعمق قليلًا، وثلاث هالات لونية ناعمة من ألوان الهوية: نعناعي وذهبي وفيروزي في الفاتح، وزمردي وسماوي ونيلي في الداكن. الخلفية ثابتة والمحتوى ينزلق فوقها، وهي زينة فقط: مخفية عن قارئ الشاشة ولا تستقبل اللمس.
- **البطاقات**: صارت زجاجًا شفافًا بحافة علوية أفتح تحاكي انعكاس الضوء، وظل ناعم في الفاتح. على الويب يُضاف تمويه حقيقي لما خلفها، وعلى الهاتف تُرسم التعبئة الشفافة نفسها بلا تمويه.
- **البطاقة الخضراء الرئيسية (Hero)**: توهّج أخضر حولها، ولمعة ضوء خفيفة في زاويتها العليا، وحافة زجاجية رفيعة. في الداكن يتوهّج الرقم الكبير توهّجًا خفيفًا. الدائرتان والخط الذهبي باقية كما في D-070.
- **التباين مضمون باختبار (`__tests__/glass.test.tsx`، ٤٩ اختبارًا)**: كل لون نص يحقق ٤٫٥:١ على كل نقطة من الخلفية (مركز كل هالة حيث هي أقوى، وأعلى الشاشة وأسفلها)، ثم على البطاقة الزجاجية فوق كل تلك النقاط، في الوضعين. والهالات نفسها مقيّدة بأن تبقى «مسحة لون» لا كتلة (تباين الهالة مع الخلفية ≤ ١٫٤). لا تفاصيل حادة خلف أي نص.
- **«تقليل الشفافية» في إعدادات الوصول على iOS** يطفئ كل ذلك فورًا: خلفية سادة وبطاقات معتمة كما كانت قبل هذا القرار.
- **لم يتغيّر**: شريط التبويب (زجاج iOS 26 السائل كما في D-057)، وكل معرّفات الاختبار، و`ui.test.tsx`.
- **قابل للتراجع**: كله في التزام واحد. الرموز في `theme.ts` (القسم 5b) والمكوّنات في `glass.tsx`.
- **الاختبارات**: ٦٤٨ ناجحًا، `tsc` نظيف، أخطاء اللنت ٣٨ كما هي.

### D-073 إزالة الهالات اللونية من الخلفية، وبقاء الزجاج — 2026-12-05
أعجب المالكَ المظهرُ الزجاجي، لكنه لم يرد التدرّج اللوني والتباين بين أجزاء الخلفية.
- عادت خلفية كل الشاشات لونًا واحدًا سادة: العاجي في الفاتح، والداكن في الداكن. حُذف مكوّن `Aurora` ورموز `orbs` و`canvasBottom`.
- بقي الزجاج كما هو: بطاقات شفافة بحافة علوية لامعة، وتوهّج البطاقة الخضراء ولمعتها، وتوهّج الرقم الكبير في الداكن.
- صارت البطاقة الزجاجية في الفاتح أنصع قليلًا (شفافية الأبيض ٠٫٧٥ بدل ٠٫٥٥)، لأن الخلفية السادة لم تعد تحتاج إلى أن يظهر ما خلفها.
- اختبار جديد يتحقق أن الشاشات على الخلفية السادة وبلا هالات. المجموع ٦٣٠ ناجحًا (نقصت ١٨ مع حذف اختبارات الهالات)، `tsc` نظيف، أخطاء اللنت ٣٨ كما هي.

### D-074 «أيام حريتك»: رقم واحد للرحلة كلها نحو الحرية المالية — 2026-12-07
طلب المالك أن يُدار التطبيق كشركة عريقة: انتشار واسع، وعادة يومية، وذكاء مالي، وجانب اجتماعي، وطريق واضح إلى الحرية المالية. كان في التطبيق قطع كثيرة (صندوق الطوارئ، وصافي الثروة، والمبادئ، وجاهزية الاستثمار)، لكن لا رقمًا واحدًا يجمعها ويقيس التقدّم. هذا هو «النجم الشمالي» للمنتج.
- **الرقم**: لو توقف دخلك اليوم، كم يومًا يكفيك مالك السريع لمصاريفك الأساسية؟ هو مقياس صندوق الطوارئ نفسه (المال السريع ÷ متوسط المصروف الأساسي)، لكن بالأيام، فلا يختلف الرقمان أبدًا.
- **سلّم الحرية**: أسبوع أمان ← شهر أمان ← درع الطوارئ (٣ أشهر، الهدف نفسه في كل التطبيق) ← راحة البال (٦ أشهر) ← سنة حرية. لكل درجة: ما ينقص بالمبلغ، ومتى تصل بوتيرتك الفعلية (ما بقي لك في الأشهر الكاملة)، أو بخطتك إن لم تكن وتيرة.
- **القمة: الحرية المالية**: مال يعمل لك بقيمة ٢٥ ضعف مصروف سنتك. نحسب المدخرات والاستثمار والذهب ناقص الديون، ولا نحسب البيت والسيارة. مكتوب صراحة أنها **قاعدة تقريبية للتعلّم، وليست نصيحة استثمارية**، ومعها زر إلى أساسيات الاستثمار.
- **كيف يكبر الرقم**: ثلاث روافع من أرقام المستخدم: «كل X تدّخرها تضيف يومًا»، و«تسريباتك السنوية تساوي N يومًا من الحرية»، وتخفيض المصروف الأساسي. كل رافعة تفتح الشاشة التي يُنفَّذ فيها.
- **العادة الصحيحة لا الإدمان**: الرقم يكبر بالادخار أو بتقليل الحاجة فقط، ولا يكبر بالصرف أبدًا. لا عدّاد مخيف، ولا لوم، ولا مقارنة بالآخرين (D-037، الدراسة السلوكية).
- **الجانب الاجتماعي بلا خادم**: زر «شارك إنجازك» يرسل نصًّا عبر قائمة المشاركة في الهاتف: المرحلة وعدد الأيام فقط، **دون أي مبلغ**. اختبار يتحقق ألا يظهر مبلغ في النص.
- **الفئات**: من دخله غير ثابت يرى تنبيهًا بأن يجعل هدفه ٦ أشهر على الأقل.
- **في الرئيسية**: بطاقة «أيام حريتك» أولًا في «صورتك المالية». بقيت بطاقة «صندوق الطوارئ» كما هي حفاظًا على معرّفاتها. دمج البطاقتين قرار للمالك لاحقًا.
- **بلا بيانات كافية** (أقل من شهرين من المصروف الأساسي): نقول ما ينقص، ولا نخترع رقمًا.
- **الملفات**: `src/domain/freedom.ts`، `src/app/freedom.tsx`، أيقونتان جديدتان (`freedom` جبال، `share`) عبر `scripts/gen-icons.py`.
- **الاختبارات**: `__tests__/freedom.test.ts` (٨) و`__tests__/freedomScreen.test.tsx` (رحلتان كاملتان على المسارات الحقيقية وقاعدة SQLite). كل الأرقام مصطنعة. المجموع ٦٤٠ ناجحًا، `tsc` نظيف، أخطاء اللنت ٣٨ كما هي، و`ui.test.tsx` لم يُلمس.

### D-075 «مراجعة الأسبوع»: دقيقتان هادئتان مع بداية العطلة — 2026-12-07
تكملة لـ D-074: الرقم وحده لا يصنع عادة. أقوى عادة مالية مثبتة هي النظر إلى المال بانتظام، لا الصرف ولا الدخول اليومي. لذلك صارت للتطبيق لحظة أسبوعية واحدة قصيرة.
- **متى**: في أول يوم من عطلة نهاية الأسبوع حسب بلد المستخدم (الجمعة حيث العطلة جمعة وسبت، والسبت حيث هي سبت وأحد). تظهر بطاقة في الرئيسية «مراجعة الأسبوع جاهزة» حتى يُنهيها المستخدم أو يقول «ليس الآن»، فتختفي حتى الأسبوع التالي. لا تظهر لمن ليس عنده أي تسجيل في آخر ٢٨ يومًا، فلا مهمة بلا معنى.
- **الشاشة** (`src/app/review.tsx`):
  - صرف آخر ٧ أيام وعدد العمليات.
  - مقارنته بأسبوعك المعتاد، وهو متوسط الأسابيع الأربعة السابقة التي فيها صرف، ويُشترط أسبوعان على الأقل. لا حكم داخل ±١٠٪، فلا نعلّق على ضجيج.
  - أكثر ما صرفت عليه.
  - تغيّر «أيام حريتك» منذ آخر مراجعة.
  - ما يستحق في الأيام السبعة القادمة.
- **بلا لوم**: الأسبوع الأعلى من المعتاد يُقال كما هو بلا لون أحمر ولا توبيخ. والأسبوع الأقل يُقال خبرًا طيبًا، ومعه اقتراح: «انقل الفرق إلى هدف فيضيف N يومًا من الحرية» وزر إلى الأهداف.
- **السلسلة الوحيدة في التطبيق تعدّ المراجعات**: أسابيع متتالية فيها مراجعة، ولا تعدّ أيامًا فيها صرف (D-037). إن فات أسبوع تبدأ من ١ بلا عقوبة ولا رسالة مخيفة، ومراجعتان في الأسبوع نفسه تُعدّان أسبوعًا واحدًا.
- **التخزين**: في جدول الإعدادات الموجود تحت المفتاح `weekly_review` (JSON: آخر مراجعة، والسلسلة، وأيام الحرية عندها، ويوم «ليس الآن»). بلا migration وعلى الجهاز فقط. والقيمة التالفة تُقرأ فارغة.
- **الملفات**: `src/domain/weeklyReview.ts`، `src/app/review.tsx`، بطاقة `home.review` في الرئيسية، `completeWeeklyReview` و`skipWeeklyReview` في المتحكّم.
- **الاختبارات**: `__tests__/weeklyReview.test.ts` (٥) و`__tests__/weeklyReviewScreen.test.tsx` (٣ رحلات على المسارات الحقيقية وقاعدة SQLite). كل الأرقام مصطنعة. المجموع ٦٤٨ ناجحًا، `tsc` نظيف، اللنت ٣٨ خطأ و٥٠ تحذيرًا كما هي، و`ui.test.tsx` لم يُلمس.
- **معلّق على إذن المالك**: بطاقة المشاركة كصورة (بدل النص) تحتاج مكتبة `react-native-view-shot`. محاولة تثبيتها رُفضت هنا، فلن تُضاف دون إذن صريح.

---

## قرارات مفتوحة من وثيقة FINTECH APP SPEC (§18) — 2026-12-07
طلب المالك اعتماد `FINTECH_APP_SPEC_FOR_CLAUDE_CODE.md` وثيقةً أساسية للمتطلبات. الخطة والتحليل في `IMPLEMENTATION_PLAN.md`.
- **قاعدة هذا القسم:** لا قيمة مخترعة. «TBD» تعني أن القرار للمالك. «قائم» تعني قرارًا سابقًا موثقًا، وهو باقٍ حتى يغيّره المالك.
- **السؤال الحاكم (S-0):** هل تغيّر الوثيقة اتجاه ثروتي إلى محفظة وتحويلات بخادم وحسابات، أم تُطبَّق معاييرها على التطبيق الحالي الذي يعمل على الجهاز؟ **TBD**. التوصية: الثاني (`IMPLEMENTATION_PLAN.md` §6).

| # | القرار (§18) | الحالة |
|---|---|---|
| S-1 | اسم المنتج والهوية | قائم: «ثروتي / Tharwati»، والمعرّف `om.tharwati.tharwati`، وهوية خضراء وذهبية. الوثيقة تقترح الكحلي والأزرق، ولا تغيير دون طلب صريح |
| S-2 | Flutter أم React Native أم الموجود | قائم: Expo / React Native (D-019). أرشفة Flutter تنتظر O-3 وO-8 |
| S-3 | محفظة تقنية، أم خدمة دفع مرخصة، أم واجهة لشريك مصرفي | **TBD**. اليوم: لا شيء من الثلاثة، فثروتي مدير مال شخصي يسجّل فيه المستخدم بنفسه |
| S-4 | الدولة الأولى والجهة التنظيمية | السوق الأول عُمان والخليج (الافتراض في الوثيقة وفي التطبيق). الجهة التنظيمية لأي خدمة دفع: **TBD بعد مراجعة قانونية** |
| S-5 | مزود KYC/AML | **TBD**. لا ينطبق ما دام لا حسابات |
| S-6 | مزود الدفع والبطاقات | **TBD**. لا ينطبق ما دام لا تحويلات |
| S-7 | حساب حقيقي أم عرض بيانات فقط | قائم: بيانات يدخلها المستخدم على جهازه، بلا حساب (D-002). المستقبل **TBD** |
| S-8 | العملات المدعومة | قائم للتسجيل والعرض: ٢٦ عملة بمنازل ISO 4217 (D-055). للتحويل: **TBD** |
| S-9 | سياسة الرسوم وسعر الصرف | **TBD**. التطبيق بلا رسوم. سعر الصرف ينتظر O-4 |
| S-10 | حدود التحويل والمخاطر | **TBD** |
| S-11 | مزود الإشعارات | **TBD**. الإشعارات المحلية تنتظر O-6، ولا مزود سحابي (قاعدة المالك) |
| S-12 | مزود الهوية والمصادقة | قائم: قفل الجهاز بالبصمة أو الرمز، بلا حسابات. مزود هوية: **TBD** إن اعتُمدت حسابات |
| S-13 | استضافة البيانات والإقامة | قائم: على جهاز المستخدم فقط. أي استضافة: **TBD** وتحتاج قرارًا ومراجعة قانونية |
| S-14 | الخصوصية والاحتفاظ | قائم: `PRIVACY.md` و`docs/PRIVACY_POLICY_AR.md`. البيانات على الجهاز ويحذفها المستخدم متى شاء. أي تغيير: **TBD** |
| S-15 | الدعم والشكاوى وتسوية النزاعات | **TBD** |

**أذونات معلّقة مرتبطة بالوثيقة:**
- O-2: مكتبات أصلية للأمان (منع لقطة الشاشة، وsecure store، وSQLCipher)، للبند §11.2.
- `react-native-view-shot`: بطاقة المشاركة كصورة (D-075).
- حسابا المطوّر المدفوعان: للتجربة المغلقة.

### D-076 المرحلة 1: تقوية نظام التصميم، وتنظيم الأيقونات والبيانات، وتنظيف الشاشات — 2026-12-07
**طلب المالك:**
- «تقوية نظام التصميم والتنظيم للأيقونات والبيانات ونظافة الشاشات».
- «اتبع أنظمة وتصاميم أفضل التقنيات والتطبيقات في العالم».

هذه المرحلة 1 من `IMPLEMENTATION_PLAN.md`، وكل قاعدة فيها مأخوذة من مرجع عالمي.
- **مقياس واحد للأيقونات** (`IconSize` في `theme.ts`)، على نهج Material 3 ومقاييس رموز Apple:
  - xs ١٤ بجانب النص الصغير.
  - sm ١٦ بجانب العناوين والرقائق.
  - md ١٨ بجانب نص القوائم.
  - lg ٢٠ داخل الأزرار والحقول.
  - xl ٢٤ للأيقونة المستقلة، وهو الافتراضي ومعيار Material.
  - feature وhero وdisplay للشارات والرسوم الكبيرة.

  كانت في التطبيق ١٠ أحجام متفرقة، صارت ٥ درجات. اختبار يمنع أي رقم خام لحجم أيقونة في الشاشات والمكوّنات.
- **ضغطة واحدة = عملية واحدة** (كما في Wise وRevolut):
  - إن أعاد `Button` وعدًا (promise)، يعرض مؤشر انتظار داخل الزر ويتجاهل أي ضغطة أخرى حتى ينتهي، نجح أو فشل.
  - هذا يحمي كل أزرار الحفظ في التطبيق من الحفظ المزدوج دون تعديل كل شاشة.
  - أُضيفت خاصية `loading` للحالات التي تتابعها الشاشة بنفسها.
  - للقارئ الصوتي: `busy` ومعها `disabled`.
- **زر الحذف منفصل عن زر الحفظ** (`DangerZone`، الوثيقة §5.4، وكما في إعدادات Apple وGoogle):
  - خط رفيع ومسافة فوقه، ووحده في سطره.
  - طُبّق على تعديل المصروف والهدف والدين والأصل، وعلى المحرّر السريع، وعلى «حذف جميع بياناتي».
- **اختيار البلد في شاشة مستقلة** (كما في إعدادات iOS):
  - كانت ٢٢ دولة تظهر دفعة واحدة داخل الإعدادات. صارت صفًّا واحدًا: البلد ونهاية أسبوعه وسهم.
  - الصف يفتح قائمة مجمّعة فيها علامة ✓ على المختار، والاختيار يعيدك تلقائيًا.
  - معرّفات `settings.country.<code>` باقية كما هي.
- **بيانات أوضح:**
  - في التحليلات صار «أكثر من الضعف» بدل «أكثر بنسبة 5247%»، لأن نسبة فوق ١٠٠٪ بعد بداية شهر هادئة ضجيج لا معلومة.
  - يوم فيه مصروف واحد لا يكرّر مبلغه في عنوان اليوم.
  - تواريخ السنة الحالية بلا سنة، كما في Mail وMessages: «7 ديسمبر» بدل «7 ديسمبر 2026». طُبّق في صافي الثروة وشاشة «لماذا هذا الرقم؟» وسجل الاستثمار. التواريخ في سنة أخرى تبقى كاملة.
- **الوصولية:** اختبار أن حدود الحقول والعناصر المحدّدة ≥ ٣:١ في الوضعين (WCAG 2.2، البند 1.4.11).
- **لم يتغيّر:**
  - الألوان والهوية.
  - كل معرّفات الاختبار.
  - `ui.test.tsx` لم يُلمس.
- **الاختبارات:**
  - `__tests__/designSystem.test.tsx` (١٠؛ أُعيدت تسميته `designRules.test.tsx` في D-078 لأن `designSystem.test.ts` كان يحجبه عن فحص الأنواع).
  - `__tests__/screensCleanup.test.tsx` (رحلتان على المسارات الحقيقية وقاعدة SQLite، بأرقام مصطنعة).
  - المجموع ٦٦٠ ناجحًا، و`tsc` نظيف، واللنت ٣٨ خطأ و٥٠ تحذيرًا كما هي.

### D-077 سلّم خطوط هادئ على معايير Apple وGoogle — 2026-12-07
**ملاحظة المالك:** «لا يعجبني أنني أرى في كل صفحة نصوصًا كبيرة. أين النظافة حسب المواصفات العالمية للنصوص والخطوط وأحجامها؟»
- **كل حجم صار من أحجام Apple القياسية** (Dynamic Type في HIG):

  | الاستخدام | قبل | بعد | المرجع |
  |---|---|---|---|
  | الرقم الرئيسي في الشاشة | ٤٦ عريض | ٣٤ متوسط | Large Title |
  | المبالغ الكبيرة الثانوية | ٣٢ عريض | ٢٨ متوسط | Title 1 |
  | عناوين الشاشات | ٢٤ عريض | ٢٢ متوسط | Title 2 |
  | عناوين الأقسام | ٢٠ عريض | ٢٠ متوسط | Title 3 |
  | المبالغ في القوائم | ١٦ عريض | ١٦ متوسط | Callout |
  | نص القراءة والملاحظات | ١٥ و١٣ | كما هي | Subheadline وFootnote |
- **لا خط عريضًا في التطبيق:**
  - كما في سلّمي Apple وMaterial 3، يأخذ النص الكبير وزنه من حجمه لا من سماكته، فيُستعمل له الوزن المتوسط (Medium).
  - أُزيل كل استعمال مباشر للعريض: إجمالي الصفوف، وسطر الخطة المميّز، وعنوان شريط التنقل. عنوان شريط التنقل صار ١٧ متوسطًا كما في iOS.
- **ارتفاع السطر ١٫٤ إلى ١٫٦ من الحجم**، لأن العربية تحتاجه لعلاماتها.
- **مبلغ الإدخال السريع** صار ٤٠ بدل ٤٤. يبقى الأكبر لأنه محور تلك الشاشة.
- **اختبار يثبت كل ذلك:**
  - كل حجم من أحجام Apple.
  - لا وزن عريض.
  - التدرّج من الأكبر إلى الأصغر محفوظ.
  - ارتفاع السطر ≥ ١٫٣٥.
  - الرقم الرئيسي ≤ ٣٤.
- **لم يتغيّر:**
  - الألوان والهوية والخط (IBM Plex Sans Arabic).
  - كل معرّفات الاختبار.
  - `ui.test.tsx` لم يُلمس.
- **الاختبارات:** ٦٦٤ ناجحًا، و`tsc` نظيف، واللنت ٣٨ خطأ و٥٠ تحذيرًا كما هي.

### D-078 مواكبة معايير تقييم التطبيقات 2026–2027 — 2026-12-07
**طلب المالك:** «يوجد معايير عالمية في تقييم التطبيقات الهاتفية لعام 2027، واكب تطبيق ثروتي معها».
- **لا يوجد معيار واحد اسمه 2027.** التقييم يقوم على ثلاثة أشياء:
  - متطلبات Google Play وApp Store، ولها مواعيد.
  - أطر الجودة: WCAG 2.2 AA، وملصقات إمكانية الوصول من Apple، وOWASP MASVS v2.1، ودليل جودة Android.
  - مؤشرات Android vitals بعد الإطلاق.
  - البطاقة الكاملة مع المصادر الرسمية في `docs/STANDARDS_2027.md`.
- **ما أُصلح وأُثبت باختبار:**
  - **اختبار إمكانية وصول على ٢٦ شاشة** بالمسارات الحقيقية (`accessibility.test.tsx`):
    - كل عنصر قابل للضغط له دور واسم يُقرأ.
    - كل حقل ومفتاح له تسمية.
    - لا هدف معلنًا أصغر من 24.
    - الشاشات كانت تجتازه أصلًا، وهو الآن حارس لكل شاشة جديدة.
  - **شاشة عطل هادئة:** `ErrorBoundary` في الجذر يعرض `CrashScreen` بالعربية والإنجليزية، بدل إغلاق التطبيق. هذا يحمي نسبة الأعطال التي يقيسها Play.
  - **عرض قراءة على الأجهزة اللوحية:**
    - `Screen` يتوقف عند `READABLE_WIDTH` ويتوسّط، لأن Android 16 يفرض ملء الشاشات الكبيرة.
    - على الهاتف لا تغيير.
  - **ملف الخصوصية لـ iOS** (`ios.privacyManifests`):
    - لا تتبّع، ولا بيانات مجمّعة.
    - مع أسباب كل واجهة حساسة تعلنها المكتبات المثبتة.
    - الاختبار يفشل إن أضافت مكتبة جديدة واجهة غير مصرّح بها.
  - **`npm audit --omit=dev` في CI** للتقرير فقط.
- **لم يُغيَّر:**
  - **إصدارات الاعتماديات.** أغلب التنبيهات في أدوات البناء. الوحيد الذي يصل إلى التطبيق (`query-string` في expo-router) يُصلح بترقية Expo SDK 58، وهذا قرار للمالك.
  - **`expo-build-properties`.** تفعيل UIScene المطلوب مع SDK iOS 27 يحتاج إذنًا وتجربة على جهاز.
  - **قرار O-2** (SQLCipher و`FLAG_SECURE`) ما زال مفتوحًا.
- **إصلاح جانبي:**
  - `designSystem.test.tsx` لم يكن يمرّ على `tsc`، لأن `designSystem.test.ts` يحجبه بالاسم نفسه. أُعيدت تسميته `designRules.test.tsx`.
  - أُضيف `__tests__/helpers/node.d.ts` لأنواع Node القليلة التي تستعملها الاختبارات.
- **لم يتغيّر:**
  - معرّفات الاختبار.
  - `ui.test.tsx`.
  - الاسم والحزم والمعرّفات.
  - لا خدمة خارجية ولا اعتمادية جديدة.
- **الاختبارات:** ٦٩٨ ناجحًا في ٤٣ ملفًا، و`tsc` نظيف، واللنت ٣٨ خطأ و٥٠ تحذيرًا كما هي.

## D-079 — شريط سفلي عائم بزر إضافة دائري مستقل

- **الطلب:** شريط سفلي بنفس نوع الصورة المرجعية التي أرسلها المالك: كبسولة عائمة تضم التبويبات، وكبسولة ناعمة خلف التبويب المفتوح، وزر «+» دائري مستقل بجانبها.
- **ما تغيّر:**
  - `src/ui/tabBar.tsx` (جديد): شريط مخصص يُمرَّر إلى `Tabs` عبر `tabBar`.
    - على iOS 26 الكبسولة والدائرة بزجاج Liquid Glass.
    - في غيره سطح صلب بخط رفيع وظل خفيف.
    - عرضه الأقصى 560 على الأجهزة اللوحية، وعلى Android يختفي أثناء فتح لوحة المفاتيح.
  - زر «+» صار داخل الشريط بدل الزر العائم فوق المحتوى في الرئيسية والمصروفات والأهداف.
    - يضيف هدفًا في تبويب الأهداف، ومصروفًا في غيره.
    - يحمل معرّفات الاختبار القديمة نفسها (`dashboard.addExpense`، `expenses.add`، `goals.add`).
  - `Fab` و`fabScroll.ts` باقيان في الكود ومختبَران، لكن لم تعد الشاشات تستخدمهما. حذفهما قرار للمالك.
- **الاختبارات:** ٦٩٨ ناجحًا في ٤٣ ملفًا، و`tsc` نظيف، واللنت ٣٨ خطأ و٥٠ تحذيرًا كما هي.
  - التحقق في معاينة الويب: ضغط تبويب الأهداف يفتح الأهداف، و«+» فيه يفتح نموذج الهدف، و«+» في المصروفات يفتح الإضافة السريعة.

## D-080 — صوت خليجي محايد لكل نصوص الواجهة العربية

- **القرار:** أعدنا كتابة نصوص `ar` في `src/ui/i18n.ts` (~350 مفتاحًا) بصوت خليجي محايد حسب «Gulf Neutral Arabic Language & Voice Guidelines». الدليل في `docs/VOICE_GUIDE.md`.
- **النبرة:** الواجهة قصيرة، والمساعد تفاعلي، والتنبيهات تبدأ بـ«انتبه،»، والنجاح «تمام، أضفنا…». القانوني والأمني وحذف البيانات بقي فصحى دقيقة عمدًا.
- **التخصيص:** `src/ui/voice.ts` يضيف طبقة تخصيص حسب الدولة، فارغة افتراضيًا، ولا تُطبَّق إلا باختيار صريح من المستخدم. لا استنتاج للدولة من اللهجة ولا تبديل تلقائي. `AppContext` يقرأ النصوص عبر `stringsFor`.
- **الحماية:** `__tests__/voice.test.ts` يمنع العبارات الرسمية الجامدة وكلمات لهجة بلد واحد في الواجهة اليومية، ويمنع النص الإنجليزي في الواجهة العربية، ويتحقق من أن طبقة التخصيص لا تعمل بدون اختيار.
- **لم يتغير:** المفاتيح وأسماء الحزم والمعرفات وtestIDs. `ui.test.tsx` بلا تعديل.

## D-081 — الاحتفاظ الصحي: سجل استخدام محلي، مراجعة أسبوعية أعمق، وتذكيرات محلية

- **السياق:** خطة الاحتفاظ في `docs/retention/` (وافق المالك على مهام P0 وعلى القرار D1: الإشعارات المحلية).
- **سجل الاستخدام (L1):** `src/domain/events.ts` يحفظ عدد كل حدث في كل يوم وأول وقت حدوثه (بدقة الدقيقة) لآخر 120 يومًا، في إعداد `usage_events` على الجهاز فقط. بلا مبالغ أو نصوص أو معرّفات، ويُحذف مع «حذف جميع بياناتي». يقيس الإعداد الأول والوقت لأول قيمة (TTFV). أحداث «العرض» تُحسب مرة في اليوم، والعودة من نافذة نظام (Face ID، المشاركة) لا تُحسب زيارة إلا بعد 30 ثانية في الخلفية.
- **المراجعة الأسبوعية v2:** مقارنة بالأسبوع الماضي (فقط إذا فيه صرف مسجّل)، الميزانيات ضمن الحد هذا الشهر، تقدم الأهداف النشطة، واقتراح واحد (ميزانية تجاوزت ← قرّبت ← حد لأكبر تصنيف إذا ما فيه ميزانيات). لا مقارنة بدون بيانات.
- **بداية الشهر:** بطاقة الدخل في الرئيسية تقول «شهر جديد! سجّل راتبك…» عندما يوجد دخل الشهر الماضي (زر «استخدم دخل الشهر الماضي» كان موجودًا).
- **التذكيرات المحلية (D1):** `expo-notifications` بلا config plugin (لا صلاحية Push على iOS، ولا معرّف Push). المخطط النقي `src/domain/notifyPlan.ts`: مطفأة افتراضيًا، تذكير واحد يوميًا كحد أقصى و4 في أي 7 أيام، لا شيء بين 10 مساءً و8 صباحًا، ونصوص بلا أرقام أو مبالغ (اختبار آلي). الأنواع: التزام قريب (قبل يومين)، يوم الراتب بلا دخل، المراجعة الأسبوعية، خطة الصباح (مطفأة افتراضيًا). الجدول يُعاد بناؤه عند كل تغيير، فيختفي التذكير إذا زال سببه. **لا إشعار** لاقتراب الميزانية أو محطات الأهداف: تتغير فقط والمستخدم داخل التطبيق ويراها هناك.
- **الإذن:** يُطلب فقط عند تفعيل التذكيرات من «الإعدادات ← التذكيرات» أو من زر «ذكّرني كل أسبوع» في المراجعة، وليس عند أول فتح.
- **لم يتغير:** لا خادم، لا تتبع، لا بيانات تخرج من الجهاز. القرارات D2–D5 ما زالت بانتظار المالك.
- **لم يُتحقق منه على جهاز حقيقي:** وصول التذكيرات وفتحها على iOS/Android (يحتاج build تطوير)؛ تم التحقق بالاختبارات ومعاينة الويب فقط.

## D-082 — Leftover money rolls into the next month (bug fix, owner report)

**Problem (owner):** a salary recorded in one month, with money still left at the month's end, showed nothing in the next month: «الباقي» and «متاح لك اليوم» started from zero until a new salary was recorded. Income is stored per month and nothing carried it forward.

**Decision:** each month starts with what earlier months left over.
- `carriedIn(months)` (domain/analytics.ts): month by month, `carry = max(0, carry + income − expenses)`. An overspent month carries nothing: the excess came from savings, not from the next salary, so it never eats into the next month's income.
- Repository `totalsBefore(month)` reads the totals of every earlier month. State gains `carryOverMinor`. No schema change and no migration.
- `availableTotal = income + carry`. «الباقي هذا الشهر», the progress bar, «متاح لك اليوم», the «ليش هذا الرقم؟» lines (new line: «متبقي من الشهر الماضي»), the analytics explanation, the month-end forecast card and the assistant's "can I afford" all measure against it.
- The planned saving is still taken from this month's recorded income only. Net cash flow, savings rate and the trend charts stay per month.

**Not changed:** goal deposits are not expenses (as before), so money moved into a goal is not taken out of the carry. If that matters to the owner, it is a separate decision.

Tests: `__tests__/carryOver.test.ts` (domain rules plus a real month rollover in the controller).

## D-083 — Pre-release sweep: reminders must not crash older installs on an OTA update

**Found:** `runtimeVersion.policy` is `sdkVersion`, so an EAS Update published now reaches every installed build on SDK 57, including builds made before `expo-notifications` was added (D-081). `expo-notifications` calls `requireNativeModule` at import, which throws when the native code is missing: the app would crash at start on those phones.

**Fix:** `ui/notifier.ts` no longer imports expo-notifications at the top level. It checks for the native module with `requireOptionalNativeModule` and only then loads the library. Without it, reminders report «unsupported»: the reminders screen shows «التذكيرات تحتاج آخر نسخة من التطبيق من المتجر» with the switch disabled, the review's «ذكّرني» button is hidden, and nothing else changes.

**Runtime version (owner said «رأيك», applied):** `runtimeVersion.policy` is now `fingerprint`, so an update only reaches builds whose native code matches it. The app is not in the stores yet, so only internal and test installs are affected. They need one new build (`eas build --profile preview`, or `development`) and then receive updates as before. The guard above stays as a second safety net.

**Tests added:** `notifier.test.ts` (builds with and without the native module), `screensFlows.test.tsx` (income add/edit/delete/copy, categories add/rename/delete/archive, persona, ask, reminders settings incl. refused permission and older build, settings navigation, month carry-over on the home screen). The iOS and Android production bundles export cleanly; expo-doctor 19/21 (the other two need Expo's servers, unreachable from here).

## D-084 — Revolut-inspired home header (identity kept)
- Home top is now a full-bleed green wallpaper (brand green + soft gold/teal glows) with a large centred "available today" number, a "why this number?" pill and four round quick actions (add, income, budgets, goals).
- Month figures moved to a flat card under the header; a "Latest" card lists the 4 newest expenses with category icons.
- Name, colours (#0F513F, gold) and all existing testIDs are unchanged. Other screens not yet restyled.
- Follow-up: «سجّل بلمسة» moved directly under the month card (daily logging stays above the fold); the duplicate «أضف» action (same as the + button) became «الثروة» (/wealth); the header fade is eased over 96px so green no longer blends into a grey band; «آخر العمليات» amounts use the same style as the expenses list.
- Follow-up 2: the header is ~100px shorter — the month card now overlaps the wallpaper's fade (layered, as wallet apps do), tighter header spacing, 48px action circles (still the minimum tap size). «سجّل بلمسة» and its category buttons now fit on the first screen of a 390×844 phone.

## D-085 — Professional neutral colour system
- Owner: «يحتاج رفع مستوى الاحترافية والنظام اللوني العالمي للتطبيقات الاحترافية».
- Canvas is now neutral, as professional finance apps use: light #F3F4F4 (was ivory #F7F5EF) with solid white cards; dark near-black #0A0B0B with #1A1C1C cards (was green-tinted). Muted surfaces, outlines and the disabled fill moved to the same neutral family.
- Light cards are near-solid (glass fill 0.94) with a quieter shadow; the home wallpaper's gold and teal glows are much softer.
- Quick-log buttons are filled tinted discs instead of coloured rings.
- Brand green #0F513F, gold, semantic colours and category colours are unchanged; every contrast rule in designSystem.test.ts still passes.

## D-086 — One accent, monochrome chrome
- Owner: «الألوان والتناسق مستوى مبتدئ». Diagnosis: too many hues on one screen (a pastel per category on every row, tinted cards, tinted segmented controls, gold and teal glows on the header).
- Category icons on rows, quick log, chips and pickers are now ink on a neutral disc (`iconTone`). Category colour stays only where it is data: charts and the spending bar.
- Header: one clean vertical gradient on the brand green; the gold and teal glows are gone.
- Segmented controls follow the platform pattern: neutral track, raised white thumb, selected label in medium weight. Search is a filled field, not an outlined pill. The next-step card is a plain card, not tinted.
- Brand green stays the only accent; semantic red/green/amber unchanged.

## D-087 — Home: depth, a larger headline, cards that settle in
- Owner asked for luxury, futurism, wow, trust, control, visual comfort, harmony, order, ease, clarity and speed.
- Header: three-stop deep emerald lit from the top (depth of a premium card, not a flat fill).
- The headline figure is 44pt (was 34), still shrinking to fit; it is the only large number on the screen.
- Month card, quick log, weekly review, next step and latest records settle in one after another (Reveal: 320ms, 60ms stagger; skipped under reduce motion and in tests).

## D-088 — Clear glass on every card
- Owner: «كل التصميم زجاجي واضح يعطي احساس الفخامة والمستقبل».
- Cards are clear glass: see-through fill (light 0.62, was 0.94; tonal 0.72), a full-white top edge, a gloss across the top half of every card (`GlassSheen`, light 0.85 / dark 0.07), a wider soft shadow. Dark rims a little brighter.
- The home quick actions are glass discs with a fine white rim.
- Background stays one plain colour (D-073 holds: the owner did not want colour washes). On the plain light canvas the glass reads through its gloss, edge and shadow; it shows fully where something sits behind it (the month card over the green header, and dark mode).
- Reduce Transparency still turns all of it into opaque cards. Contrast rules in glass.test.tsx pass with the new fill.

## D-089 — Simplify: fewer words, one block of essentials, a lighter goal card
- From a new-user review: the app "talks a lot", the home is long, two prompts in a row read as pressure, goal cards are dense.
- Shorter lines: «لين راتبك بعد ١٨ يومًا» (the savings-plan clause lives in «ليش هذا الرقم؟»), «من تسجيلاتك فقط، لا من رصيد البنك.», «مقارنة بأول ٧ أيام من الشهر الماضي.»; quick log shows one line (streak + today), the 7-day figure stays in analytics.
- Home: the essentials (number, month, quick log, next step, latest) come first; everything else sits under a quiet «المزيد لك» heading. The weekly review is now one slim row (start / close) instead of a second full card. Nothing was removed — every feature and testID stays.
- Goal card: ring, name and date, saved/target and what is left, one line of what the date needs a month, a warning only when behind; the «nearest» chip, the plan panel and the ETA line are gone; withdraw is a text button.
- Home action label: «صافي الثروة» (was «الثروة»).

## D-090 — لوحة الإضافة الذكية (زر +)
- **القرار:** الضغط المطوّل على + يفتح لوحة زجاجية: بطاقة «الأنسب الآن» تقترح الإجراء الأنسب للحظة (دخل الشهر إن لم يُسجَّل، مراجعة الأسبوع إن حان وقتها، وإلا مصروف اليوم مع مجموعه)، ثم شبكة بلاطات زجاجية لبقية الإضافات (مصروف، دخل، رسالة بنك، هدف، ميزانية، التزام) دون تكرار المقترح. دخول نابضي متتابع، و+ يدور إلى × للإغلاق، ولمسة اهتزاز عند الاختيار.
- **لماذا:** المراجع تعرض قائمة ثابتة؛ نحن نرتّب حسب حال المستخدم لتقليل التفكير. النقرة الواحدة تبقى «أضف مصروف» فورًا لأنها الإجراء الأكثر تكرارًا (ومحميّة باختبار ui.test).
- **وصول:** accessibilityViewIsModal على المجموعة الخارجية كي يبقى زر الإغلاق قابلًا للوصول؛ اتجاه القراءة يُعاد داخل Modal؛ احترام تقليل الحركة.
- **اختبارات:** 7 اختبارات جديدة في screensFlows (كل زر في الرئيسية يفتح وجهته، النقر/المطوّل، المقترح الذكي).

## D-091 — النقرة على + تفتح لوحة الإضافة
- **القرار (بإذن المالك):** النقرة تفتح اللوحة (D-090)، والضغط المطوّل اختصار يضيف مباشرة (مصروف، أو هدف في تبويب الأهداف). قارئ الشاشة: الاسم «إضافة»، والتلميح يذكر الاختصار، والإجراء البديل ينفّذه.
- **اختبارات:** عُدّل `__tests__/ui.test.tsx` و`bankSms.test.tsx` بإذن المالك لتمرّ إضافة المصروف عبر اللوحة (`addExpenseFromPanel`)؛ عُكس اختبار النقر/المطوّل في screensFlows.

## D-092 — شريط الهوية على كل التبويبات + «تفاصيل الشهر»
- **القرار:** الشريط الأخضر العميق للرئيسية صار مكوّنًا مشتركًا (`src/ui/heroBand.tsx`: `Wallpaper`, `HeroHeader`) ويظهر في رأس المصاريف والتحليلات والأهداف؛ أول بطاقة تجلس على التلاشي فيظهر الزجاج في الوضع الفاتح دون غسلات لونية في الخلفية (يحترم D-073). الإعدادات تبقى برأس النظام.
- **بطاقة الشهر:** زر نصي «تفاصيل الشهر» يفتح التحليلات (`home.month.details`)، مع اختبار.

## D-093 — مراجعة النظام اللوني
- **التشخيص:** (1) أربعة أخضر بدرجات مختلفة (الأساسي H170، النجاح H146، التقدّم H172، السكن H163) فلا يعني الأخضر شيئًا محددًا. (2) 12 لونًا للتصنيفات عند إضاءة 0.50، منها بني وزيتوني، فتبدو الرسوم باهتة كمكتبة رسوم افتراضية. (3) تلاشي الأخضر إلى خلفية رمادية فاتحة يمرّ بلون رمادي-أخضر عكر. (4) حبوب المقارنة بخلفيات باستيل وردية ونعناعية.
- **القرار:**
  - الرسوم تُلوَّن **بالترتيب** لا بالتصنيف: خمسة ألوان منسّقة يقودها زمرّد الهوية والذهب (`p.data`)، و«البقية» محايد هادئ (`p.dataOther`). كل لون ≥ 3:1 على السطح و ΔE ≥ 0.09 (اختبار).
  - شريط الرأس ينتهي بحافة منحنية نظيفة (28) بدل التلاشي الطويل؛ أول بطاقة تتداخل معه.
  - لون التقدّم على نفس درجة الأخضر الأساسي (#1B825F).
  - حبوب المقارنة بخلفية محايدة واحدة؛ المعنى في السهم والكلمات الملوّنة.
  - بطاقة إجمالي المصاريف أخذت لمعة الزجاج العلوية مثل بقية البطاقات.
- **لم يتغيّر:** ألوان النص الدلالية (نجاح/تحذير/خطأ) وتباينها، وألوان التصنيفات للنص.

## D-094 — الهوية اللونية الثلاثية (بطلب المالك)
- **الهوية:** أخضر عميق (الهوية، الأزرار، الأخبار الجيدة، الدخل، المعلومة، التقدّم، حلقة التركيز) + ذهبي (الإنجاز، النصائح، وبدرجته البرونزية «يحتاج انتباهًا») + رمادي محايد واحد. الأحمر **وظيفي فقط** للأخطاء وتجاوز الميزانية ولا يُعدّ من الهوية.
- **أزيل:** الأزرق (معلومة/تركيز)، الأخضر الورقي (النجاح)، التيراكوتا، و12 لونًا للتصنيفات (صارت نبرة الهوية الواحدة؛ الأيقونة والاسم يميّزانها).
- **الرسوم:** أخضر عميق، ذهبي، أخضر متوسط، برونزي، رمادي — كلها ≥ 3:1 و ΔE ≥ 0.09.
- **شريحة «إيجابي»** صارت النسخة الممتلئة من شريحة الهوية (أخضر بنص أبيض) لتبقى الأربع مختلفة.
- **اختبارات:** «الأخضر الجيد منفصل عن الأزرار» استُبدل بـ«الأخبار الجيدة بلون الهوية»، و«ألوان التصنيفات متمايزة» بـ«نبرة واحدة»، وأُضيف اختبار يقصر الألوان على درجات الهوية.
- **مستخدم جديد:** العملات الخليجية الست أولًا وزر «عملات أخرى» (كانت 26 عملة تدفع حقل الراتب خارج الشاشة)؛ الشريط الأخضر لا يتداخل مع شاشة فارغة؛ مقبض المفتاح أبيض على الويب.

## D-095 — تخفيف الازدحام (المرحلة 1، دون لمس ui.test)
- **أزيل من الرئيسية:** دوائر الإجراءات الأربع تحت الرقم (تكرّر التبويبات ولوحة +)، وقائمة التنبيهات المكرّرة (الخطوة التالية تقولها).
- **أزيل من رؤوس التبويبات:** سطر الشهر الهجري (يبقى في الرئيسية فقط).
- **المرحلة 2 مقترحة:** نقل «اسأل ثروتي»، «لك»، الميزانيات، آخر 7 أيام، «صورتك المالية» من الرئيسية إلى شاشة واحدة؛ تحتاج تعديل ui.test بإذن المالك.

## مبدأ عمل دائم (من المالك)
> «دائمًا قبل تثبيت التغيير ادرسه، وإذا كان للأفضل ويخدم مصلحة التطبيق والمستخدمين»
كل تغيير يُقيَّم (قبل/بعد بصور، المكسب، الخطر، ما يضيع) قبل الدمج، ويُسجَّل الحكم هنا.

## D-096 — تخفيف الازدحام (المرحلة 2، بعد دراسة)
- **رُفض المقترح الأصلي** (نقل 5 أقسام إلى شاشة «استكشف»): يدفن ميزات أساسية (أيام الحرية — نجم الشمال D-074، الاستثمار، المبادئ)، وشاشات «استكشف» العامة ضعيفة الاستخدام عادة، ويضيف خطوة تنقّل.
- **المعتمد بدلًا منه:**
  - الميزانيات في الرئيسية تعرض فقط ما يحتاج نظرة (≥ 80٪)؛ إن لم يوجد: سطر «ميزانياتك كلها ضمن الحد (n)». القائمة الكاملة بزر «شوف الكل».
  - «صورتك المالية»: 9 مربعات طويلة صارت قائمة واحدة مجمّعة (أيقونة، عنوان، قيمة، سهم) — نفس المحتوى ونفس الوجهات بنحو نصف الطول.
- **الحكم بعد المقارنة:** أفضل — لا ميزة اختفت، أقل صناديق، أقصر. لم يتطلب تعديل ui.test.

## D-097 — تدقيق الإتقان (الجولة 1)
- **فحص آلي للمقاسات:** المسافات من النظام في كل التطبيق إلا 5 قيم (منها هامش 120 أسفل القوائم لشريط التبويب — مبرّر). الزوايا خارج السلّم 16 قيمة، أغلبها دوائر (نصف العرض) أو نقاط وسيلة إيضاح — مبرّرة. **أحجام الخط:** لوحة الإضافة (D-090) استعملت 12/13/14/17 خارج السلّم → صارت `Type.label/small/subtitle`. الباقي مبرّر: 16 في حقول الإدخال (يمنع تكبير iOS)، 17 لعناوين رأس النظام، 11 لتسميات شريط التبويب (معيار Apple).
- **الأرقام المتطرفة** (أقصى مبلغ 999,999,999، أسماء طويلة): مركز الحلقة في التحليلات كان يطفح فوق الحلقة → يُحصر داخل الفتحة ويصغر للمبالغ الطويلة. في «آخر العمليات» كان التاريخ هو ما يُقصّ → التاريخ أولًا ثم التصنيف.
- **أرقام بعرض ثابت:** كل متغيرات المبالغ (hero/display/amount) تستعمل tabular — سليم.
- **لم يُختبر (قيد صادق):** الخط الكبير للنظام وزجاج iOS الضبابي يحتاجان جهازًا حقيقيًا؛ الويب لا يحاكيهما.
- **ملاحظة محتوى مفتوحة (لم تُغيَّر):** النبرة تمزج الخليجية («شوف الكل»، «سوّ الهدف»، «ليش») مع الفصحى («أضف مصروف»، «تقدر تصرفه»). قرار نبرة للمالك.

## D-098 — نبرة موحّدة: خليجية خفيفة (قرار المالك)
- **القاعدة:** كل نص يومي في الواجهة بخليجية خفيفة مشتركة بين دول الخليج (يحرسها `voice.test.ts`: لا كلمات بلد واحد مثل «وش/ما راح/تبي»). **الاستثناء المقصود:** إخلاءات المسؤولية القانونية، تأكيدات الحذف النهائي، وملاحظات الدقة (مثل «ليس سعر سوق») تبقى فصحى واضحة — الدقة هنا ثقة. كلمات النظام المعيارية (حفظ، حذف، إلغاء) تبقى.
- **حُوّل:** حاسبات الاستثمار، رسائل النسخ الاحتياطي والاستعادة، سداد الدين، تذكير الراتب، «الأنسب الحين».

## D-099 — تدقيق الإتقان (الجولة 2)
- **النطاق:** كل الشاشات الفرعية (لماذا، المال، الإعدادات، الشخصية، المبادئ، الاستثمار، الأصل، الثروة، الميزانيات، الخطة، الإضافة السريعة، الدخل، الحرية، المراجعة، الدولة، اسأل، رسائل البنك، التصنيفات، التنبيهات، المزيد) ونماذج الهدف/الدين/الأصل/المصروف وحالة الخطأ.
- **وُجد وأُصلح:** حقول الإدخال على الويب كانت تُظهر إطار تركيز مزدوجًا (إطار المتصفح + إطارنا الأخضر) → أُخفي إطار المتصفح في `Field` فقط لأن له إطاره الخاص. الحقول الأخرى تُركت عمدًا (لا بديل مرئي لها).
- **الحركة:** مُدد النظام 120/200/320 مستعملة باتساق؛ حلقة 1800ms هادئة في الترحيب فقط — سليمة.
- **اتساق:** الشاشات الفرعية تتبع الهوية الثلاثية والسلّم؛ لم يظهر انحراف آخر.
- **ملاحظة مفتوحة (لم تُغيَّر):** مداخيل بنفس الاسم لا تتميّز لأن الدخل بلا تاريخ؛ الحل يحتاج تغيير مخطط البيانات — يُعرض على المالك.

## D-100 — تخفيف التحليلات + تدقيق الوضع الداكن
- **التحليلات (بعد دراسة):** بطاقة «تقدر تصرفه يوميًا» المستقلة دُمجت سطرًا هادئًا داخل بطاقة الشهر (فوق التوقع). السبب: الرقم نفسه يظهر كبيرًا في بطل الرئيسية، فبطاقة كاملة له هنا تكرار. بقيت المعادلة («كيف انحسب؟») بنقرة. النتيجة: بطاقة أقل، ونفس المعلومات، ونفس معرّفات الاختبار.
- **دُرس ورُفض:** دمج التقويم مع اتجاه 6 أشهر في مبدّل (يخفي معلومة خلف نقرة)، وحذف ملاحظات التوضيح (مثل «ليس تقييمًا ائتمانيًا» و«بدون الإيجار والفواتير») لأنها تبني الثقة.
- **الوضع الداكن:** صُوّرت كل الشاشات (76 لقطة) بالداكن. فحص التباين الآلي: كل ألوان النصوص ≥ 4.5:1 على كل الأسطح؛ أزواج الحاويات (تلميح، تحذير، زر أساسي) 6.8–10:1. ما ظهر تحت الحد كان ألوان خلفيات لا نصوص، ونص «معطّل» (مستثنى في WCAG). لم يظهر خلل بصري يحتاج إصلاحًا.

## D-101 — مظهر فاتح فقط + لمسات فخامة (قرار المالك)
- **فاتح فقط:** المالك لم يعجبه الداكن. التطبيق يعرض الفاتح دائمًا: أُزيل خيار «المظهر» من الإعدادات، و`userInterfaceStyle: light` في app.json، والعناصر الأصلية (منتقي التاريخ، التنبيهات) تتبع الفاتح. **لم يُحذف شيء:** لوحة الداكن باقية في theme.ts (موقوفة، وتغطيها الاختبارات)، والاختيار المخزّن عند المستخدم يُتجاهل ولا يُمسح — الرجوع ممكن بسطرين.
- **أفخم (بعد دراسة بالصور):**
  - الزجاج الفاتح صار «مصنفرًا» (شفافية 0.62 → 0.90) بظل أنعم وأعمق: كان الأخضر يتسرّب عبر البطاقة فيظهر شريط رمادي باهت أعلاها.
  - «متاح لك اليوم» فوق الرقم الكبير صار بالذهبي (لون الهوية الثالث، تباين 4.6:1 على الأخضر) — الذهب كان غائبًا عن الواجهة الفاتحة.
- **جُرّب ورُفض:** خط ذهبي رفيع على منحنى الشريط الأخضر — البطاقة تغطي أغلبه فيظهر كبقع عند الزوايا تشبه الخلل.

## D-102 — الرقم الرئيسي بخط أنحف (فخامة هادئة)
- **التغيير:** الرقم الرئيسي في كل شاشة (بطل الرئيسية، ومجموع المصاريف، والتحليلات، والأهداف) صار بوزن IBM Plex Sans Arabic **Light** بدل Medium. الأحجام لم تتغير (34، و44 في بطل الرئيسية)، فسلّم Apple (D-077) باقٍ.
- **رمز العملة:** بجانب أرقام نحيفة كان الرمز بحجمه الكامل أثقل من الرقم نفسه → في الرقم الرئيسي فقط يُرسم بوزنه العادي وبـ70٪ من الحجم، فيتقدّم الرقم ويتراجع الرمز (عادة تطبيقات المصارف الخاصة).
- **الخط:** ملف Light من نفس عائلة الخط ونفس الإصدار (1.101، رخصة OFL الموجودة في assets/fonts)، مقصوص على نفس مجموعة الحروف التي يستعملها التطبيق (195 KB). لا خدمة خارجية.
- **حدود مقصودة:** Light للرقم الرئيسي فقط؛ أي نص آخر به يضعف القراءة. اختبار في designRules يحرس هذا.
- **فُحص:** أرقام متطرفة (611,111,110 و59,052,287) تبقى داخل البطاقات؛ التباين لم يتغير (اللون نفسه).

## D-103 — رفع المعايير: الإدخال والدقة
- **الإدخال (أضعف معيار، 6/10):** الفواتير والاشتراكات الشهرية المكتشفة من أشهر المستخدم نفسه (إيجار، فواتير، نتفليكس…) تظهر في «سجّل بلمسة» **وقت استحقاقها فقط** (من يوم قبل موعدها المعتاد إلى 5 أيام بعده) إذا لم تُسجَّل هذا الشهر: نقرة واحدة تضيفها لليوم بنفس المبلغ والتصنيف والملاحظة، مع «تراجع». حدّ أقصى سطران؛ أقساط الديون لها مسارها الخاص. لا ربط بنكي، لا قراءة رسائل، كله من بيانات الجهاز.
  - **لماذا هنا لا بطاقة جديدة:** منطقة التسجيل اليومي هي مكانها الطبيعي، ولا تظهر إلا حين تفيد — لا تضيف ازدحامًا في بقية الأيام.
- **الدقة (9/10):** اختبارات خصائص بمولّد عشوائي ثابت البذرة (~19 ألف حالة لكل تشغيل): نص المبلغ ↔ الوحدات الصغيرة بلا فقد لأي عملة وأي حجم، الرقم المعروض = المخزّن حرفيًا، رفض الكسور الزائدة بدل تقريبها، شرائح التصنيفات تجمع للإجمالي، «تقدر تصرفه يوميًا» لا يَعِد بأكثر من المتبقي ولا يصير سالبًا، حساب يوم الراتب وأيام الشهر. نجحت كلها دون تعديل في الكود.

## D-104 — One look on every page: the green band everywhere, and a canvas on the brand hue

**Problem.** Only Home, Expenses, Analytics and Goals wore the green band. Settings, the 16 pushed pages and the 7 sheets kept the system's plain white bar. Moving from a tab into a page felt like entering another app.

**Decision.**
- The system bar is gone (`headerShown: false`). `Screen` draws `StackHero` itself, looking up its route in `STACK_PAGES`.
  - The band uses the same `Wallpaper` as the tabs, with the white title at the tabs' exact height (gutter + safe area), so the title does not jump between pages.
  - Pushed pages get a back button (`header.back`). Sheets get a close button (`modal.cancel`) on every platform; it was iOS-only before.
  - Edit forms pass their own title (`title={existing ? edit : add}`).
- The first card rests on the band where the page opens with a card: wealth, investing, holdings, freedom, review, persona, principles, money, country, plus.
  - On pages that open with grey text or a control, the band ends above the content (`overlap: false`), because grey text on green is unreadable: why, budgets, plan, ask, notifications, income, categories, bank SMS, the forms, quick-add.
- Settings now uses `HeroHeader` like the other tabs.
- The status bar is light on every signed-in page.
- The back and close icons use the regular line weight. Duotone made the back chevron read as a "play" triangle.
- The band has a solid `p.hero` base, so it is green from the first frame. Before, it was white until the gradient measured itself, behind a white title.
- **Colour.** The canvas was the only neutral off the brand hue: #F3F4F4, H180 cyan-grey. The others sit on H150–164. It is now #F3F5F4 (H150, same lightness). A test keeps every light neutral within 20° of the brand green.

**Verified.**
- tsc clean; jest 787 passed. New tests:
  - back on a pushed page, close on a sheet, no back on a tab;
  - neutral hues.
- Before/after screenshots of all 76 shots. No new lint findings in the touched files: two unused imports were removed.

**Risk.** Low. No data, schema or stored setting changed, and every existing testID is kept. On a real iOS sheet, the band's top padding is a guess (Space.sm) until it is seen on a device.

## D-105 — The green band is for the tabs only; pages get one calm header

**Owner feedback on D-104.** "Not every page needs that design — it feels lost." With a green band on all 29 screens, nothing stood out. A page's own content had to compete with the green, including its green hero card.

**Decision.**
- **Tabs.** The band stays on the five tabs: Home, Expenses, Analytics, Goals and Settings. These are the doors into the app.
- **Pages and sheets.** Every pushed page and every sheet gets the same calm header on the canvas:
  - a line chevron back, or a close button on a sheet;
  - the title in ink, with dark status-bar text;
  - no green band and no overlap.
- **What D-104 left in place.** Every page still has the same header, in the same place, with the same buttons, and none uses the system's white bar. The canvas stays on the brand hue (H150). The line-weight chevron and the green-from-the-first-frame band also stay.
- **Green inside pages.** Where a page has green, it is that page's own hero card (net worth, freedom days, Plus). There it reads as emphasis, not wallpaper.

**Verified.**
- tsc clean; jest 788 passed.
- Screenshots of all 76 shots.

## D-106 — Expert review fixes: navigation glyphs and broken phrases

**Owner asked:** does the design still have mistakes an expert would not accept? A screen-by-screen review of the 58 light screenshots found two real defects:
1. **The back and month arrows were filled triangles.** In the duotone weight, `back`, `forward` and `close` read as a media "play" button. This showed on the onboarding back button and in the month switcher (Expenses, Analytics, Income). `PhIcon` now draws these three glyphs in the line weight by default, as every platform's own navigation does.
2. **"باقي ١٢ شهر" broke mid-phrase.** "شهر" was left alone on the next line. The phrase is now joined with no-break spaces, so the line breaks at the "·" between the date and the remaining time.

**Verified.** jest 788 passed; screenshots taken before and after.

## D-107 — Order by use: faster entry, one place for each alert

- **Expense form categories, most-used first.** The full expense form now lists categories by how often this person uses them (`categoriesByUse`), as quick-add already did. Before, the form kept a fixed order of 12 chips, so the same category sat in a different place on each entry point.
- **Home: urgent budget alerts moved up.** A budget at 80% or more is something to act on, so it now sits with the essentials, right after recent transactions. Before, it was below "More for you".
  - A budget the next-step card already names is left out of this list, so the same warning is not shown twice. On the earlier screenshots, "Shopping over its limit" appeared twice.
  - The calm line ("all budgets on track") stays lower down, where it was.

**Verified.** jest 789 passed; a new test checks the form's order.

## D-108 — Page header: pinned, on glass

**Owner asked for:** clean, glassy, smooth, pro.

**Decision.** The header of every page and sheet now stays put while the content scrolls under it (`stickyHeaderIndices`).
- **iOS 26:** the header is real Liquid Glass (`GlassView`, already a dependency).
- **Everywhere else:** a near-opaque frost of the canvas (98.5%).
- A hairline appears under the header only once content is underneath it.

**Rejected: a see-through header without real blur.** At 94% the text underneath ghosted behind the title, which is not clean.

**Blocked: real background blur on Android and older iOS.** This needs `expo-blur`, Expo's own library, which runs on the device only. Adding a dependency was not permitted in this session, so it waits for the owner's go-ahead.

**Verified.** jest 789 passed; scrolled screenshots checked.

### D-108a: real blur on iOS (owner approved `expo-blur`)

- **Dependency.** `expo-blur ~57.0.3` is installed with the owner's approval. It is Expo's own module, runs on the device and sends nothing. `npm install` was used, because `expo install` needs api.expo.dev, which this environment blocks. The version matches SDK 57.
- **iOS 26:** the header uses Liquid Glass.
- **Older iOS:** the system chrome material (`systemChromeMaterialLight`), a real blur, with a 60% veil of the canvas on top.
- **Android:** the near-opaque frost.
  - Android blurs only a `BlurTargetView` it is pointed at, and a header inside the scroll view it covers cannot be one.
  - The frost is Material's own surface for a pinned bar.
- **Web preview:** the near-opaque frost too. In the headless preview, text behind the header stayed sharp, so the web blur could not be confirmed.
- **Still to check on a device:** the exact iOS look, which needs a TestFlight build.

## D-109 — Less reading: explanations behind a small "ⓘ" link

**Why.** The owner said the app "reads like a book". We measured it in the web preview by counting visible words on each of the 76 screenshots. The worst screens showed 100–135 words in one view, and 28 screens showed more than 80. Studies of reading on screens (NN/g) find people read only about a fifth of the words on a page. Calm reference apps, Surra among them, show a title, one line, and the action.

**What changed.**
- New `Footnote` component: a small "ⓘ" link with a short label. Tapping it shows the paragraph, and tapping again hides it. It reports `expanded` to screen readers.
- Moved behind a link (the content is unchanged):
  - **Investments:** the ledger intro, the holdings note, the calculator intro, the learn note, and the currency-mixing note.
  - **Wealth:** the goals note and the payoff assumptions.
  - **Freedom:** the "how we calculate" text.
  - **Persona:** the intro and the basis.
  - **Why this number:** the data note.
  - **Analytics:** the calendar note.
- Removed outright:
  - The "For you" feed subtitle on home.
  - The "tap any day" hint under the week bars, because the bars already look tappable.
- **Still visible:** every warning or safety text, namely the investment disclaimer, "not a forecast or a promise", the share privacy line and the principles disclaimer.

**Result** (same seeded data):
- Words in the whole app went from 12,791 to 12,006.
- Screens over 80 visible words went from 28 to 22.
- Persona went from 107 to 82 visible words, wealth from 116 to 90, freedom from 104 to 83, and why from 93 to 74.

**Test.** `screensFlows` › less reading (D-109) checks that the text is hidden by default and that the link opens and closes it.

## D-110 — One app in the repository: the Flutter prototype is removed

**Why.** The repository held two apps: the old Flutter prototype at the root (`lib`, `test`, `android`, `ios`, `pubspec.*`) and the real app in `expo-app/`. CI built both, and a newcomer could not tell which one was real. The owner approved the removal («اصلح الكل»).

**What changed.**
- Deleted the Flutter files. The root `assets/fonts` stays, because the Expo app loads its fonts from there.
- Dropped the Flutter CI job.
- Shortened the README section to a note on how to recover the prototype.

**Recovery.** The files are still in git history: `git checkout 56cdcaa -- lib test pubspec.yaml`.

## D-111 — Lint is clean and is now a CI gate

**Before.** Lint reported 38 errors and 49 warnings.
- The errors came from React's new hook rules: refs read during render, and state set inside effects.
- Lint ran in report-only mode, so CI passed anyway.

**Fixes** (behaviour unchanged):
- **Animated values:** created once with `useState(() => new Animated.Value(…))` instead of `useRef(…).current`. This is in `motion.tsx` and `onboarding.tsx`.
- **`useCountUp`:** when motion is off, it returns the value directly instead of syncing it with an extra render.
- **App lock (`_layout`):**
  - The lock is checked once, on the first ready render, by setting state during render. Before, it was checked in an effect, which takes an extra pass.
  - The background listener reads the current setting through a ref that is updated in an effect.
- **Income:** switching month closes the editor by setting state during render instead of in an effect.
- **Autofix:** duplicate imports merged and stray imports moved to the top.
- **Tests:** `require()` after `jest.mock` and separate type and value imports are allowed under `__tests__/`.

**Result.**
- Lint shows 0 errors and 0 warnings.
- CI runs `eslint . --max-warnings 0` as a gate.
- All 790 tests pass.

## D-112 — Large shared files split by concern

**Why.** Two shared files were too large to read or review:
- `src/ui/i18n.ts`: 2,044 lines, both languages in one file.
- `src/ui/components.tsx`: 1,032 lines, every UI building block in one file.

**What changed** (code moved only, nothing rewritten):
- **`src/ui/i18n/`:**
  - `en.ts` holds the English strings and defines the `Strings` type.
  - `ar.ts` holds the Arabic strings and the Arabic plural helpers.
  - `index.ts` exports `STRINGS`.
- **`src/ui/components/`:**
  - `Text`: T, Icon, and the handling of digits and currency signs.
  - `Screen`: the scroll body, the stack-page header and the wallpaper.
  - `Layout`: Row, section headers, Card and Footnote.
  - `Buttons`: Button, IconButton, DangerZone and Fab.
  - `Display`: amounts, progress bars, chips, totals, badges, HeroPanel and StatusChip.
  - `Inputs`: Field and Toggle.
  - `Feedback`: EmptyState, Loading, MonthSwitcher, confirm and runGuarded.
  - `index.ts` re-exports everything, so every existing import of `ui/components` and `ui/i18n` still works.
- Two stale duplicate doc comments were dropped.

**Check.**
- The type check passes.
- Lint shows 0 errors and 0 warnings.
- All 790 tests pass.
- No file in `ui/components/` is longer than 230 lines.

## D-113 — The home screen is a composition of section files

**Why.** `src/app/(tabs)/index.tsx` was 970 lines. Eleven components lived in one route file.

**What changed.**
- The code moved to `src/features/home/`, one file per section, each 22–201 lines:
  - `HomeScreen`
  - `HomeTop`
  - `MonthCard`
  - `RecentCard`
  - `AskBar`
  - `WeeklyReviewCard`
  - `QuickBar`
  - `ForYou`
  - `WeekCard`
  - `Overview`
  - `Section`
- The route file is now two lines that re-export the screen. Expo Router keeps the same URL.
- An orphaned doc comment was dropped. Nothing else was rewritten.

**Check.**
- The type check passes.
- Lint shows 0 errors and 0 warnings.
- All 790 tests pass.

## D-114 — Feature folders, thin routes and an enforced layering

**What changed.**
- **Screens:**
  - Every screen moved from `src/app/` to `src/features/<feature>/`. The features are home, expenses, income, analytics, goals, wealth, invest, settings and onboarding.
  - Each route file is now one line that re-exports its screen, so URLs are unchanged.
  - Three UI modules used by one feature only moved into that feature: `Guidance`, `exportData`/`settingsRows` and `principlesText`.
- **Layering fix:** `state/selectors` imported the UI strings to find the emergency goal. That name is data, so it now lives in `domain/models` as `EMERGENCY_GOAL_NAMES`, and the string files reuse it.
- **Repository:** went from 808 to 685 lines. It was split into `settingKeys`, `validation`, `rows` and `backupTables`, and the old imports still work through re-exports.
- **New test `__tests__/structure.test.ts`:**
  - Layers import only downwards.
  - A feature never imports another feature.
  - Routes stay thin.
  - No source file is over 700 lines (string files excepted).
- **`ARCHITECTURE.md`:** rewritten for the Expo app. It still described the removed Flutter prototype.

**Check.**
- The type check passes.
- Lint shows 0 errors and 0 warnings.
- All 794 tests pass.

## D-115 — Components subscribe only to the state they use

**Why.** `useUi()` (strings, palette and formatters) subscribed to the whole app state, and nearly every component uses it, down to each piece of text and each icon. As a result, adding one expense re-rendered every label on screen.

**What changed.**
- New `useAppSelector(select, equal)`. It uses `useSyncExternalStore`, caches the selected value per state, and re-renders only when that slice changes.
- New `shallowEqual` helper.
- `useUi()` now selects only the five settings it depends on: locale, currency, hideAmounts, arabicDigits and classicSign.
- Screens that show records still use `useAppState()`.

**Tests** (`__tests__/selectiveState.test.tsx`):
- A strings-only component does not re-render when an expense is added, and does re-render when the language changes. This test fails on the old `useUi` and passes on the new one.
- A selected slice re-renders only when that slice changes.

**Visual check for the whole restructure (D-110 to D-115).** The pre-restructure commit (56cdcaa) and the new code were both built and screenshotted on the same day: 76 screens, light, dark and English.
- 75 screens are pixel-identical.
- The only difference is the onboarding intro, whose badges drift in a continuous animation. It differs between two runs of the old code as well.

**Check.**
- The type check passes.
- Lint shows 0 errors and 0 warnings.
- All 797 tests pass.

## D-116 — A simple app: three tabs, a minimal home, one menu, a guide page

**Why.** The owner asked for a simple, easy app with few details and only the text that is needed. Explanations should move to a separate "how to use" page, and every page should sit in one list under «ملفك», following the structure of [3Things – Daily Todo List](https://apps.apple.com/qa/app/3things-daily-todo-list/id6475672390?l=ar). Three choices were confirmed:
- Tabs: Home + Expenses + «ملفك».
- Home: the number, add, and the latest records only.
- `ui.test` may be updated by moving checks to their new places, without deleting any.

**What changed.**
- **Tabs:** three instead of five. Analytics and Goals became stack pages (`src/app/analytics.tsx`, `src/app/goals.tsx`). The third tab is «ملفك» (UserCircle icon). The + button always adds an expense.
- **Home:** the day's number with two links («ليش هذا الرقم؟», «ملخصك»), then log-by-tap, then the latest 3 records. The hero no longer overlaps the content below it. Words on the first screen dropped from 236 to 62.
- **«ملخصك» (`/summary`, new):** everything that used to be lower on home. That covers:
  - the month card and the weekly review;
  - the next step and the income prompt;
  - budgets and Ask;
  - For you, the last 7 days, and the financial picture.
- **«ملفك»:** one list.
  - «صفحاتك»: summary, analytics, goals, budgets, income, categories.
  - «أدواتك المالية»: net worth, freedom days, investing, principles, persona, money leaks, weekly review, Ask, the savings calculator.
  - Then the settings, and «مساعدة → طريقة الاستخدام» before About.
- **Guide page (`/guide`, new):**
  - All explanations live here: start, the number, analytics, net worth, freedom days, persona and investing.
  - Pages with an explanation show a ⓘ button in their header. It opens the guide on that topic only, with «كل المواضيع» to see the rest.
  - The in-page `Footnote` links (D-109) are gone. Analytics and Goals use a plain month switcher instead of a big hero.
- **Removed strings:** howItWorks, hideDetails, aboutNumbers, assumptionsLabel, noteLabel, personaBasis, homeMore.

**Tests.** Checks moved, none deleted (assertion counts did not go down):
- **ui:** 240 → 241. Home-section checks now open «ملخصك» first, through the `onSummary`/`toSummary` helpers. The `why.note` check became "header ⓘ opens `guide.why`".
- **screensFlows:** 56 → 57. The D-109 toggle test became a guide-page test. `persona.basis` became `guide.persona`.
- **bankSms:** 35 → 37.
- **weeklyReview and freedom:** each opens «ملخصك» first.

**Check.**
- The type check passes.
- Lint shows 0 errors and 0 warnings.
- All 797 tests pass.
- Screenshots of home, summary, «ملفك», the guide, freedom days, analytics, goals and investing were studied before keeping the change.

## D-117 — Clarity pass: every page opens on its numbers, and a new user sees what to do first

**Why.** The owner asked to raise ease of use and clarity as far as possible. All 79 screens were reviewed as a full set, plus a brand-new user's screens with no data.

**Problems found:**
- Six pages still opened with a paragraph of explanation: «ليش هذا الرقم؟», «تسريبات المال», «حاسبة الادخار», «الميزانيات الشهرية», «مبادئ الثراء» and «اسأل ثروتي». The investing hero had one too.
- A new user's home showed a bare 0.000 with no next step.
- When budgets needed attention, «ملخصك» showed a section whose only line pointed back to the next-step card above it.

**What changed:**
- **Explanations moved to the guide.** These texts now live in «طريقة الاستخدام», under new topics budgets, money, principles, plan and ask:
  - whyIntro, moneyIntro and moneyNote;
  - calcIntro and budgetsScreenHint;
  - principlesIntro, askIntro and investIntro.
- **Header ⓘ added** to each of those pages, opening its own topic.
- **Disclaimers stay where the number is:** calcDisclaimer, investDisclaimer, principlesDisclaimer, waitNote and dataNote (D-050).
- **No income yet this month:** home says «سجّل دخلك، ونحسب لك كم تقدر تصرف كل يوم.» and shows a white «أضف دخل» button that opens Income. The bare definition line is gone.
- **«ملخصك» budgets section:** shown only when every budget is within its limit. Anything that needs attention is already the next step.
- **Removed strings:** whyIntroMonth, budgetsSeeNext.

**Tests.** New: "no income yet: home says so and offers to add it" (screensFlows). No checks deleted.

**Check.**
- The type check passes.
- Lint shows 0 errors and 0 warnings.
- All 798 tests pass.
- Before and after screenshots of home (new user), why, money leaks, calculator, budgets and «ملخصك» were compared before keeping the change.

## D-118 — Habit algorithms: faster logging and a better-timed reminder, on the device only

**Why.** The owner asked to study the app's algorithms and develop them to raise usage. Usage in this app means logging spending day after day, the habit everything else depends on.

**Current algorithms reviewed:**
- the «For you» ranking (D-090);
- category suggestion from a note;
- shortcut ordering by total count;
- a streak that any day without spending breaks;
- reminders at fixed hours.

**Applied principles** (cited in `domain/habit.ts`):
- **Prompt timing:** a prompt works at the moment the person usually acts (Fogg, B = MAP).
- **A missed day is not fatal:** repetition in a stable context builds a habit, and one missed day does not undo it (Lally et al., 2010).
- **Fewer steps:** removing steps raises the odds of doing it.

**Hard limits kept:** no pressure, no shame, no fake urgency, nothing sent off the device, and nobody compared with others.

**What changed:**
- **Usual logging time** (`usualLogMinute`):
  - The median local minute of entries recorded on the day they happened, over the last 45 days.
  - It needs at least 5 entries on 3 different days, and is rounded to a quarter hour.
  - Back-filled entries do not count.
  - It is read from the existing `created_at` column as the read-only `Expense.loggedAt`. There is no migration.
- **Logging reminder** (`logNudge`, a new kind under Notifications, on by default once the user enables reminders):
  - It comes 45 minutes after the usual time, only when nothing has been recorded today.
  - It is scheduled only for the 3 days from the last open, so a user who stops opening the app gets 3 reminders at most, then silence.
  - It yields to due payments, payday and the weekly review. The existing limits still apply: one a day, four a week, quiet hours, and no amounts or names in the text.
- **Shortcuts** (`rankShortcuts`):
  - Ordering uses frecency instead of total count: each use fades with a 21-day half-life.
  - A use within ±2 hours of the current time counts ×1.5, so coffee leads in the morning and dinner at night.
- **«ما صرفت شي اليوم»:**
  - A one-tap chip on home when nothing has been recorded today. It becomes «يوم بدون صرف ✓».
  - The day counts for the logging streak and is stored in the `rest_days` setting: the last 120 days, deleted with all data.
  - It also cancels that day's reminder.
- **Usual amount:** a note repeated with one amount (at least twice, and more often than any other amount) offers «1.500 مثل عادتك» in Quick add. It is applied only on tap, never by itself.

**Measurement.** The real effect on usage is not known yet. It can be read on the device from the existing event log (`expense_added`, active days, `notification_opened`), and from the store dashboards once the app is published. No number is claimed before then.

**Tests:**
- `__tests__/habit.test.ts`: 14 tests covering usual time, frecency, usual amount, rest days and the reminder plan.
- Two screen tests in screensFlows: the no-spend tap keeps the streak and survives a restart; the usual-amount chip fills only on tap.
- `dataV2`: the expense read now includes `loggedAt`. The same fields are still checked.

**Check.**
- The type check passes.
- Lint shows 0 errors and 0 warnings.
- All 814 tests pass.
- Screenshots of home before and after «ما صرفت», and of Quick add with the chip, were studied before keeping the change.

## D-119 — One look for chips, and one verb for logging money

**Why.** The owner asked to unify some details and left the choice to us. The most visible drift was the small pills. Five screens each drew their own, with different heights (28 to 48 points), borders (1 or 1.5), and selected colours. The Expenses filter used a solid green fill; the others used a light tint.

**What changed.**
- **New `ui/components/Chips.tsx`** has three components:
  - `Chip`: one choice in a set.
    - 40 points high, with hitSlop to reach the touch target.
    - Selected: tonal fill, primary border, and a check mark in place of the icon, so selection is never shown by colour alone.
  - `ActionChip`: a one-tap suggestion, primary text on a muted fill.
  - `Tag`: a read-only label.
- **Now using them:**
  - Quick add: today/yesterday, categories, and the «مثل عادتك» amount.
  - Expense form categories.
  - Expenses filters, which drop the solid fill.
  - Asset kind.
  - The home «ما صرفت شي اليوم» pill.
  - The «تقديري» tag on Wealth.
  - The existing `ui/Chips` group (Invest, Holding form) now renders `Chip`.
- **Wording:** spending and income use «سجّل»; things you own or set up (goal, budget, asset, obligation, category) keep «أضف».
  - addExpense becomes «سجّل مصروف».
  - addIncome and gAddIncomeAction become «سجّل دخل» and «سجّل الدخل».
  - English uses "Log".
- **Unchanged:** every testID and accessibility role and state.
- **Not touched:** the settings segmented control and the list-style radio rows (currency, country, quiz). They are different patterns on purpose.

**Guard.** `__tests__/chips.test.ts` fails if any screen outside the shared file styles a radio element as a pill. It was checked against the old AssetForm code and caught it.

**Check.**
- The type check passes.
- Lint shows 0 warnings.
- 816 tests pass.
- 79 screenshots were taken before and after and compared: Quick add, expense form, Expenses filters (light, dark), asset form, home, and Wealth.

## D-120 — Lifting the weakest screens from the design ranking

**Why.** The owner asked to raise every screen toward 90+ on the ranking (33 screens scored on six criteria). This batch fixes the cheapest, safest wins on the lowest-scoring screens.

**What changed.**
- **Tab bar labels:** 11 → 12 points. The smallest text in the app is now 12, the Material minimum.
- **Categories:**
  - The delete button no longer sits on every row beside edit.
  - It lives inside the edit card, as a danger button, still behind a confirm. One stray tap can't start it.
- **Budgets:**
  - Categories with a limit come first.
  - The rest gather under one «بدون حد» heading, each with a «حط حد» link, instead of repeating «بدون حد» on every row.
- **Freedom:**
  - Large day counts also read in years («يعني حوالي 17 سنة»).
  - Once every step is reached, the five «وصلت» rows give way to the one-line summary.
- **Investing:** a passed readiness check shows its chip only. Only checks that still need work explain themselves. First-screen words: 129 → 98.
- **Summary:** row subtitles may take two lines, so no text is cut with «…».
- **Goals:**
  - The net-worth shortcut is dropped; it stays one tap away in «ملفك».
  - The savings calculator is a text button, so the actions fit one line.
- **Left as is, on purpose:**
  - The ×12 line in Money leaks, which is checked by the protected `ui.test`.
  - Income rows, which store a month and no date.
  - The holding page's two saves, which do different jobs.

**Re-scored honestly.** Not every screen is 90+ yet.
- Home, Expenses and «ملفك» rose by a point each.
- Categories 81 → 85. Budgets 81 → 88. Freedom 85 → 88. Goals 84 → 87. Summary 80 → 81. Investing 74 → 77.
- The rest need deeper redesigns: Investing split into pages, Principles and Persona shortened, Money leaks restructured (needs permission to touch `ui.test`).

**Check.**
- The type check passes.
- Lint shows 0 warnings.
- 818 tests pass, including 2 new D-120 tests.
- 79 screenshots were re-taken, re-measured and reviewed.

## D-121 — Master-audit fixes: dependency vulnerabilities, Invest index, duplicate income
**Problem.**
- `npm audit` on production dependencies reported 37 vulnerabilities: 1 critical and 7 high.
- The Invest screen is long and has no way to jump to a section.
- Logging the same income twice by mistake silently doubles the month's income.

**Decision.**
- **Dependencies:** ran `npm audit fix` without `--force`. Only package-lock.json changed. The result is 28 vulnerabilities: 0 critical and 3 high.
- **Remaining highs:** all 3 are decode-uri-component and query-string inside expo-router. Fixing them needs a major SDK upgrade, so that is deferred to a planned upgrade.
- **Invest:** added a row of jump chips (جاهزيتك / دفتري / تعلّم / الحاسبات). It scrolls to each section through a new `scrollRef` on `Screen`. All content stays on one page, as the existing tests require.
- **Income:** a new entry with the same name and amount in the same month asks for confirmation first. Nothing is saved unless the user says yes. Editing an existing entry is not affected.

**Check.**
- The type check passes.
- Lint shows 0 warnings.
- 819 tests pass, including a new D-121 test.

## D-122 — Analytics: no empty six-month chart for a new user
**Problem.** A new user with only one month of numbers saw six bars, five of them empty. It looked broken and added nothing.

**Decision.** The trend section (heading, chart and average) appears once two months have income or expenses. The average uses the same months.

**Check.**
- The type check passes.
- Lint shows 0 warnings.
- 821 tests pass, including 2 new D-122 tests.

## D-123 — Investing calculators on their own page
**Problem.** The Invest page held readiness, ledger, learning and two calculators, so it ran to six screens. It ranked lowest in the design review (77).

**Decision.** With the owner's approval, and including the edit to the protected `__tests__/ui.test.tsx`:
- **New page:** "cost of waiting" and the three learning calculators move to `/invest-calc` («حاسبات الاستثمار»). The page has its own header and opens with the same investing disclaimer (D-050).
- **Invest page:** a card «افتح الحاسبات» leads to the new page, and the jump index keeps three sections.
- **Unchanged:** every field still starts empty, and every result is arithmetic on the user's own assumptions.
- **Tests:** `ui.test.tsx` now reaches the calculators through the new page. Every assertion was kept; none was removed.

**Check.**
- The type check passes.
- Lint shows 0 warnings.
- 823 tests pass. New: a D-123 flow test and an accessibility check of the new page.
- Both pages were screenshotted in the web preview.

## D-124 — Dark is optional again, on a calm green-grey night (supersedes D-101's "light only")
**Why.** The design brief asks for a real dark mode. The owner chose "a new optional dark; light stays the default" (9 Dec 2026). D-101 removed dark because the near-black version was disliked. The owner's other D-101 choices (frosted glass, gold accent) stay.

**What changed.**
- **Palette:** the dark neutrals sit on the brand hue (H≈160) instead of near-black:
  - canvas `#0B1210`;
  - card `#18201D`;
  - muted `#1E2723`;
  - tonal `#28332F`;
  - outline `#2B3632`.
  The layer order and contrast tests (card ≥ 1.12:1 above the canvas, track ≥ 1.25:1 on a card) pass unchanged.
- **Setting:** «المظهر» in «ملفك» offers فاتح / داكن / حسب النظام. The default is still light, for new and existing users.
- **Native pieces:** `Appearance.setColorScheme` follows the choice, `app.json` uses `userInterfaceStyle: automatic`, and page headers flip the status bar.
- **Unchanged:** the crash screen stays light; it must render without the app state.

**Check.**
- The type check passes.
- Lint shows 0 warnings.
- 824 tests pass, including a new D-124 test.
- Eight main screens were screenshotted in dark in the web preview.

## D-125 — A customizable Home that stays simple by default
**Why.** The design brief proposes a ten-part home. The owner chose "simple + customizable": D-116's minimal home stays, with two short sections on by default and the rest opt-in (owner's answer, 9 Dec 2026).

**What changed.**
- **Always on Home:** the day's number, «سجّل بلمسة» and the latest records.
- **On by default:**
  - «هذا الشهر»: income, spent and left as three rows. It opens «ملخصك».
  - «القادم»: the next three instalments or expected bills within 10 days, from D-062.
- **Opt-in:**
  - «الميزانيات»: the two closest to their limit (≥ 80 %), or one calm line saying all are within their limits.
  - «الأهداف»: the two active goals nearest to done.
  - «صافي الثروة»: one figure, plus what you own and what you owe.
- **Hidden when empty:** each section renders nothing until it has real data, so a new user sees no zeros and no empty cards.
- **«خصّص الرئيسية»** (`/home-sections`): reached from a link at the bottom of Home and from «ملفك». It is stored in the `home_sections` setting (key/value, no migration).
- **Bug fixed during the work:** two quick toggles used to overwrite each other. State now updates before the save, and rolls back if the save fails.

**Tried and changed.** Three amounts side by side clipped on a 390 pt screen («… 2,400.000» lost its currency sign). The month section uses rows instead.

**Check.**
- The type check passes.
- Lint shows 0 warnings.
- 830 tests pass. New: `homeSections.test.ts`, two flow tests, and an accessibility check of the new page.
- Home was screenshotted with the default sections, with all sections, and in dark.

## D-126 — Investment principles: what needs action first
**Why.** The principles check listed results in the fixed order of the principles. A user who passes most of them had to scroll past several "good" cards, each with a box and a button that did nothing new, to reach the one that needed them.

**What changed.**
- Results are sorted: an opportunity first, then a check that needs more data, then the ones already met.
- A met principle shows its line as quiet small text, with no box and no action button.
- Cards that need something keep the box and their action.

**Check.**
- The type check passes.
- Lint shows 0 warnings.
- The `ui` and `principles` tests pass.

## D-127 — Money personality: a trait line without the repeated percentage
**Why.** Each trait showed its share twice. The bar's trailing number said "18%", and the line below repeated "18% of your everyday spending, against 28% if spread evenly".

**What changed.**
- The line now gives only what the bar does not: «المعتاد لو توزّع بالتساوي: 28%».
- The English line reads "Even spread would be 28%".

**Check.**
- The type check passes.
- Lint shows 0 warnings.
- 830 tests pass, including the voice test.

## D-128 — Five tabs: Home, Activity, Budget, Goals, More (supersedes D-116's three tabs)
**Why.** The "zero distraction" brief asks for five fixed tabs, with budget and goals one tap away. The owner chose this option on 9 Dec 2026. Under D-116 both sat inside a long «ملفك» list next to switches and settings.

**What changed.**
- **Tabs:**
  - الرئيسية
  - العمليات / Activity
  - الميزانية
  - الأهداف
  - المزيد
- **Labels:** «المعاملات» and «Transactions» were cut off at 360 pt, so the second tab uses the shorter «العمليات» and «Activity».
- **Moved to tabs:** `budgets` and `goals` moved from stack pages into `(tabs)`. Their URLs are unchanged, and both open on the green band like every tab.
- **Activity tab:** the expenses list, plus one row «دخلك هذا الشهر: X» that opens the income page. Both kinds of transaction live in one tab.
- **«المزيد»** (`/more`, new `MoreScreen`) holds three named groups:
  - «أموالك»: net worth, investing, freedom days.
  - «التحليلات والمراجعة»: summary, analytics, weekly review, money leaks, persona, Ask.
  - «تعلّم»: principles, plan, guide.
  - After the groups comes one row, «الإعدادات», with a hint saying what is behind it. Nothing in this list is also a tab.
- **Settings** is now its own page (`/settings`):
  - It holds language, appearance, digits, currency sign, country, haptics, reminders, plan, privacy, backup and about.
  - Categories moved here.
- **No function was removed.** Every page that was in «ملفك» is reachable, and a flow test opens each row.

**Behaviour change.** A step that opens budgets from «ملخصك» now switches to the Budget tab. Going back no longer returns to «ملخصك»: the user opens it again from «المزيد».
- Three `ui.test` checks were moved to match this (owner's permission, 9 Dec 2026). No assertion was deleted.

**Check.**
- The type check passes.
- Lint shows 0 warnings.
- 831 tests pass.
- The tab bar was screenshotted at 360 (Arabic) and 375 (English) with no clipped label.

## D-129 — Home answers four questions in one fixed order (supersedes D-125's opt-in sections)
**Why.** The brief asks Home to answer four questions: how much do I own, how much did I spend, how much is left, and what needs my attention. It also asks for one useful chart and the latest records, in that order. The owner chose this over D-125's switches (9 Dec 2026). A fixed order means no setup screen and no decisions before the app is useful.

**What changed.**
- **Order:**
  1. The day's number and «سجّل بلمسة». These are unchanged; the number is what is left for today.
  2. **«صافي الثروة»** (كم أملك؟): one figure, plus what you own and what you owe. It opens net worth.
  3. **«هذا الشهر»** (كم أنفقت / كم تبقى؟): income, spent and left. It opens «ملخصك».
  4. **One chart:** the last 7 days. It moved here from «ملخصك», so it is not shown twice.
  5. **«يحتاج انتباهك»:** **one** item, chosen in this order:
     - a payment due within 3 days;
     - a budget over its limit;
     - a budget at 80 % or more;
     - a payment within 10 days.
     Similar items are not listed one by one: the page behind the row holds the rest.
  6. The latest records.
- **Empty parts are not drawn.** A new user sees the number, logging and the first step: no zero, no empty chart, no alert.
- **Removed:**
  - «خصّص الرئيسية», its page and its setting;
  - the goals section (goals is a tab now, D-128);
  - the budgets section and the three-item upcoming list (both are replaced by the one alert).
- **Data:** the stored `home_sections` row is no longer read. It is left in place: there is no migration and no data deleted.

**Check.**
- The type check passes.
- Lint shows 0 warnings.
- 827 tests pass.
  - The 6 D-125 tests (its unit-test file and two flow tests) are replaced by two D-129 flow tests: a new user sees no section, and a full month shows the order and a single alert.
  - The week-chart check in `ui.test` now reads Home instead of «ملخصك».
- Screenshotted at 360 in light and dark.

## D-130 — Progressive disclosure on three busy pages: money leaks, weekly review, «ملخصك»
**Why.** The brief asks each page to show the essentials first and keep the details one tap away, without repeating anything.

**What changed.**
- **Money leaks:**
  - Each card shows the item, its tag, and one quiet line: «X في الشهر · Y في السنة».
  - The «× 12» formula and the "cut it by half" line no longer repeat on every card.
  - The formula is explained **once**, under «كيف انحسب؟» in the hero.
  - «خلّها هدف» still prefills half the yearly amount.
  - The `ui.test` checks on `money.leak.N.math` still pass unchanged, because the line still contains the yearly amount.
- **Weekly review:** the page now shows, in this order:
  1. **one result**: the week's spending against the usual week;
  2. **one improvement**: the "saved" card, or else savings added this week, or else more freedom days;
  3. **one suggestion**: the budget tip.
  - «التقرير الكامل» opens the rest: the change from last week, the top category, budgets and savings, freedom days and the next 7 days.
  - «تمّت المراجعة» stays at the bottom.
- **«ملخصك»:**
  - **Above:** the month card (spent, left, income), the weekly-review card when one is due, one next step, and the income prompt when needed.
  - **Behind «كل التفاصيل»:** Ask, «لك» and the tiles.
  - **Removed:** the budget list and the "all within limits" line. Budgets is a tab (D-128), and Home names the one budget that needs a look (D-129).

**Tests.** Checks were moved, and none were deleted (owner's permission, 9 Dec 2026):
- The `ui.test` helpers `toSummary` and `onSummary` press «كل التفاصيل» after opening the page.
- The weekly-review test opens «التقرير الكامل» before reading freedom days.
- The freedom test opens «كل التفاصيل» before reading its tile.

**Check.**
- The type check passes.
- Lint shows 0 warnings.
- 827 tests pass.

## D-131 — Principle card reads: title, idea, your numbers, action

**Why.** The brief asks for each principle as «العنوان، الفكرة، المثال، التطبيق». The old card opened with the book's name and mixed the title into the idea line.

**Change.**
- **Header:** a short title (`principleName`), the idea in one muted line, and the status chip.
- **«على أرقامك»:** a box with the user's own figures. It is plain when the status is good.
- **Action:** the button shows only when the status is not good.
- **Book:** the attribution is small and last.

**Tests.** No checks moved. The `ui.test` principle checks still find the book line and the status, text and action IDs.

**Check.**
- The type check passes.
- Lint shows 0 warnings.
- 827 tests pass.

## D-132 — Holding detail: one save, grouped fields, clear result

**Why.** The brief says: «احذف التكرار البصري. اجمع الحقول ذات الصلة. استخدم خطوة واحدة للحفظ. وضح الحالات والنتائج». The old page had three cards above the history, two save buttons on screen at once, and six transaction fields always open.

**Change.**
- **Price:** the unit price moves into the summary card, under a divider.
  - With no price, the field is open, because that is the next step.
  - With a price, the field waits behind «حدّث السعر».
  - The label is now just «سعر الوحدة»; the as-of line already says «ليس سعر سوق».
- **New transaction:** the card shows the kind, units and price (or amount), and the date.
  - The fee, the reason and the risks sit behind «أضف عمولة أو سبب القرار».
- **Result:** after a save the card says «تم التسجيل. الأرقام فوق محدّثة.» An error replaces it.

**Tests.** One step was added and none removed: the ledger test presses `tx.more` before typing the fee.

**Check.**
- The type check passes.
- Lint shows 0 warnings.
- 827 tests pass.

## D-133 — Analytics: summary first, the rest behind «كل التحليلات»

**Why.** The brief asks for analytics with «الملخص أولاً، التفاصيل قابلة للتوسيع». The page stacked five sections into one long scroll.

**Change.**
- **Always shown:** the month card (comparison, safe-to-spend, forecast) and where the money went (donut and list).
- **Behind «كل التحليلات»:** the health score, patterns (unusual spend, recurring payments, calendar) and the six-month trend. Nothing was removed.

**Tests.** Checks were moved, and none were removed:
- Three `ui.test` analytics tests press `analytics.more` before waiting for the health card.
- The two D-122 trend tests open it first, so "no chart for a new user" is still checked with the section open.

**Check.**
- The type check passes.
- Lint shows 0 warnings.
- 827 tests pass.

## D-134 — Investing: one part at a time

**Why.** The brief asks to separate investing into education, planning, calculators, recording, details and performance. The page stacked all of it, with jump chips that scrolled within one long page.

**Change.**
- **Three chips switch the content** instead of scrolling. Each part is a different job, so the user sees one at a time:
  - **«جاهزيتك»** (planning) is the default. It shows the five readiness checks.
  - **«دفتري»** (recording and performance) holds the ledger and the holdings.
  - **«تعلّم»** (education) holds the calculators card (D-123 page), the concepts, the lessons and the safety notes.
- **The disclaimer stays above the chips**, so it is read first in every part (D-050).
- **No duplicated title:**
  - The hero no longer repeats the page title from the header.
  - «أساسك المالي» appears once, on the hero.

**Tests.** Checks were moved, and none were removed. The tests press `invest.jump.ledger` or `invest.jump.learn` before reading those parts:
- two in the investing flow;
- one in the ledger test;
- one in the concepts test;
- one in the D-123 calculators test.

**Check.**
- The type check passes.
- Lint shows 0 warnings.
- 827 tests pass.

## D-135 — Plain words for money terms

**Why.** The brief asks for simpler terms and gives examples. Finance jargon was replaced on the screens where it shows; the lessons still teach the terms themselves.

| Before | After |
|---|---|
| صافي التدفق | المتبقي بعد دخلك ومصروفاتك |
| نسبة الادخار | كم تدّخر من دخلك |
| الحد الشهري / عدّل الحد / ضمن الحد / حط حد شهري | المبلغ المخصص كل شهر / عدّل المبلغ المخصص / ضمن المبلغ المخصص / خصّص مبلغ شهري |
| مستحق قريبًا / القادم | مدفوعات قادمة |
| متوسط المصاريف الشهرية | متوسط مصروفاتك الشهرية |
| تغيّر على الورق / محقّق من البيع | ربح أو خسارة قبل البيع / بعد البيع |
| فائض شهري | يتبقى لك شي كل شهر |

The English strings changed in the same places.

**Tests.** The tests read the strings from `ar`, so nothing moved. 827 tests pass.

## D-136 — Transactions: category filters behind one button; last "limit" wording

**Why.**
- The brief says «الفلاتر مخفية». On «العمليات» the category chips were always visible. With them, the page scored 63 on the complexity index, the only "high" page left (see `docs/THARWATI_SCREEN_COMPLEXITY_AUDIT.md`).
- Five strings still said «حدّه» or «حدود» after D-135.

**Change.**
- **Search stays in view.** The chips show behind «تصفية حسب التصنيف», and they stay open while a category is selected.
- **Wording:** «حدّه» became «المبلغ المخصص له» in the near-budget, over-budget and Home attention lines. «حط حدود» became «خصّص مبلغ».
- **Measurement scripts:** saved in `expo-app/scripts/ux/` (`scen.js` and `cx.js`). They run against a local web build.

**Tests.** One step was added and none removed: the search test presses `expenses.filterToggle` before choosing a category.

**Check.**
- The type check passes.
- Lint shows 0 warnings.
- 827 tests pass.

## D-137 — Expo Go opens EAS updates through a permanent link (corrects D-046)

**Why.** The owner wants to open the app in Expo Go from a link that keeps working with the laptop off and on any network.
- D-046 said Expo Go cannot load EAS updates. That holds only for our `fingerprint` runtime version.
- Expo Go loads an update whose runtime version is the SDK version (`exposdk:57.0.0`).

**Change.**
- **`app.config.ts`:** when `THARWATI_EXPO_GO=1`, the runtime version becomes `exposdk:<SDK>.0.0`. Without that variable nothing changes: installed builds keep `fingerprint`, and production keeps `checkAutomatically: NEVER`.
- **`npm run expo-go:update -- "message"`** (`scripts/expo-go-update.mjs`):
  - It publishes to the `expo-go` channel with that variable set.
  - It prints the permanent link `exp://u.expo.dev/<projectId>?channel-name=expo-go&runtime-version=exposdk:57.0.0` and a QR code.
- **The owner runs it from their own laptop and their own Expo account.** No token is stored, and nothing was published from this session.

**Docs.** `docs/EAS_UPDATE.md` was rewritten at the top.

**Not verified here.** No device or Expo account is available in this session, so loading the link in Expo Go has not been tried. If it fails, the first thing to check is that Expo Go supports SDK 57.

## D-138 — Fix: Windows quoting bug in `expo-go:update` broke multi-word messages

**Why.** On Windows, `child_process.spawnSync(..., { shell: true })` builds the `cmd.exe` command line by joining the argv array with plain spaces — it does not quote an argument that itself contains spaces (that only happens when `shell` is false). A message like `"آخر التحديثات"` therefore split into two separate cmd.exe arguments, and `eas-cli` rejected the second one as `Unexpected argument: التحديثات`. Found live: the owner hit it on their first real run (PowerShell, Windows 10).

**Fix.** `scripts/expo-go-update.mjs` now wraps any argument containing whitespace in double quotes itself before building the Windows command line (`shell: false`, i.e. macOS/Linux, needs no change — Node already quotes correctly there).

**Check.** `node --check`, `tsc --noEmit`, 827 tests — all pass. Not re-run on a real Windows machine from this session; the owner is re-running it.

## D-139 — `expo-go:update` passes `--environment preview` (required for SDK 55+)

**Why.** The owner's second real run stopped with: "The `--environment` flag must be set when running in `--non-interactive` mode." `eas-cli` requires it for Expo SDK 55 or greater; it selects which server-side EAS environment variables apply.

**Change.** The script now adds `--environment preview`. The project defines no EAS environment variables, so the value is only a label and changes nothing in the built update.

**Check.** `node --check` passes. The Windows quoting fix from D-138 worked on the same run (the Arabic message was accepted as one argument).

## D-140 — Upgrade Expo SDK 57 → 58 (Expo Go on iOS only runs the latest SDK)

**Why.** The owner's iPhone has Expo Go for SDK 58 and refused the project: "Project is incompatible with this version of Expo Go… not possible to install an older version of Expo Go for iOS". The EAS update itself worked; only the SDK differed.

**Change.** `expo` 58.1.2, React Native 0.88.2, React 19.3.0, and every Expo package moved to the versions in `expo/bundledNativeModules.json` (the `expo install --fix` command needs `api.expo.dev`, which this environment blocks). Added `@react-native/jest-preset` and `expo-modules-core` (needed by `jest-expo` 58) and moved `react-test-renderer` to 19.3.0. The Expo Go runtime and link follow the installed SDK automatically (`exposdk:58.0.0`), so the script needs no change.

**Code fixes.** The tab bar uses `emitter` and `navigateToTab` (the `navigation` prop is gone); `renderRouter` is async in tests; three small type fixes.

**Check.** `tsc` clean, eslint clean, 827 tests pass. Not run on a device from here: the owner opens the new link in Expo Go.

## D-141 — `expo-go:update` quotes arguments containing `&` on Windows

**Why.** The permanent link contains `&`; with `shell: true` on Windows `cmd` treated it as a command separator, so the QR step failed with "'runtime-version' is not recognized". The upload itself had already succeeded.

**Change.** `winQuote` now also quotes arguments that contain `&`.

## D-142 — The Home headline is the remaining balance; the daily amount moves under it (owner report)

**Problem (owner).** December showed «متاح لك اليوم 10.747» in large type while November ended with 95.938 left. The owner read the big number as the balance and concluded the carry-over was lost. It was not: the daily figure is (December income + carried leftover − reserved) ÷ days left. (Supersedes the headline choice of D-051/D-064; the carry-over of D-082 is unchanged.)

**Decision.** The headline is `monthRemaining` (income + carry − spent), the same number as past months, labelled «المتبقي بعد دخلك ومصروفاتك · الشهر». The daily amount stays one line below: «متاح لك اليوم: X · لباقي الشهر (N يوماً)». The «ليش هذا الرقم؟» link and the test ids are unchanged.

**Check.** `tsc` clean, 827 tests pass. Not seen on a device from here.

## D-143 — Expense date: one-tap chips for today, yesterday and two days ago (owner request)

**Why.** Picking the spending date meant opening the calendar every time, even for the usual "I spent this yesterday".

**Change.** The expense form shows three chips (اليوم / أمس / قبل يومين) above the calendar field, today preselected, the chosen one marked. The calendar field stays, relabelled «تاريخ آخر», for anything older; future dates are still refused (D-107 rule). No data or schema change.

**Check.** `tsc` and eslint clean, 828 tests pass (new test covers the chips). Not seen on a device from here.

## D-144 — A calendar sheet for every date field (owner request; supersedes the chips of D-143)

**Why.** The owner wanted one button that opens a professional, smooth calendar where the exact date is easy to pick — not chips beside the platform picker, and not the iOS inline picker or the Android dialog, which look different on every phone.

**Change.** `DateField` keeps its API (`value`, `onChange`, `min`, `max`) but opens a bottom sheet with its own month grid (`src/ui/DateField.tsx`), written in plain React Native (no native module, so identical on iOS, Android and Expo Go):
- the sheet slides up and away; tapping a day picks it and closes it with a light haptic;
- month arrows and a horizontal swipe move between months (swipe direction follows RTL), never past `min`/`max`; the grid nudges sideways on change; reduced-motion is honoured;
- today is ringed, the chosen day filled, days outside the range dimmed and not tappable;
- smart parts: `shortcuts` (the expense form offers today / yesterday / two days ago inside the sheet) and `marked` (a dot under every day that already has an expense).
Goal and holding forms get the same sheet without shortcuts. The D-143 chips are removed from the expense form. `@react-native-community/datetimepicker` is no longer used by the app (left installed; nothing else changes).

**Check.** `tsc` and eslint clean, 828 tests pass (a new test opens the sheet, picks «yesterday», walks back a month, picks a day). Not seen on a device from here.

## D-145 — The calendar sheet is glass (owner request)

**Why.** The owner asked for the date picker of «سجّل مصروف» to open a professional, state-of-the-art glass calendar.

**Change** (`src/ui/DateField.tsx`, same API as D-144): the sheet itself is glass.
- iOS 26: the system's Liquid Glass (`expo-glass-effect`, already used for the add button and headers).
- Older iOS: a real blur material (`expo-blur`) under a translucent veil; the screen behind is softly blurred too.
- Web: `backdrop-filter`. Android, which blurs only a named target: the same translucent veil with a bright top rim, no blur.
- A top gloss (`GlassSheen`), a bright rim from the glass tokens, glass pills for the shortcuts and month arrows, the chosen day a green pill with a soft glow; dark mode has its own tones.
- «Reduce transparency» gives an opaque sheet, like every other glass card (D-072).

**Check.** `tsc`, eslint and 828 tests pass. Seen in the web preview in light and dark (390 px, Arabic); the real iOS/Android blur is not visible from here.

## D-146 — The Home headline names what it is made of; every month shows the same number (owner report)

**Problem (owner).** "What does the number on the home screen show, and what is its value?" After D-142 the current month's headline was the remaining balance (income + carry − spent), but past months and a month without income still showed income − spent *without* the carry, so the same word «المتبقي» meant two different amounts, and nothing said what the figure contained.

**Decision.** (1) The carry-over rule is unchanged: asked, the owner kept the cumulative one (D-082: whatever is left of any month moves to the next). (2) The headline is `monthRemaining` in every case (current month, past month, month with no income yet). (3) A line under it spells the sum out: «الدخل X · من الشهر الماضي Y · صُرف هذا الشهر Z» (the carry part only when there is one). (4) «متاح لك اليوم» stays one line below, as D-142 set.

**Check.** `tsc`, eslint and 829 tests pass (new test: carry-over month shows 400 with its «من الشهر الماضي» part). Seen in the web preview: headline 1,550.000 = income 1,700.000 − spent 150.000, equal to the card below it.

## D-147 — Home: no repeated numbers, a short title, no Hijri line in the hero (owner: every criterion excellent)

**Review found** (my own assessment of the screen after D-146): the green header listed income and spent, and the «هذا الشهر» card right below listed income, spent and left again — the same figures twice; the title was long and repeated the month already in the month picker; the Hijri line under «ثروتي» added a date the number does not need.

**Change.** (1) The «هذا الشهر» card is removed from Home (`MonthLine` deleted): the hero's itemised line says it, and «ملخصك» keeps the full month. (2) The hero label is «المتبقي لك» (the month stays in the picker). (3) `ScreenHeader` on Home gets `hijri={false}`; the other tabs keep it (D-055). Order of Home is now: headline, log-by-touch, net worth (when recorded), last-7-days chart, one alert, latest records.

**Check.** `tsc`, eslint and 829 tests pass (tests updated for the removed card). Seen in the web preview at 390 px. Not a usability test with people: ratings of "excellent" remain my judgement, not measured.

## D-148 — Home header: one big number and one line (owner: "ten scattered numbers"; reverses the itemised line of D-146)

**Problem (owner).** The header showed the remaining balance, then income, carried-over and spent, then the daily amount: about six figures stacked on the green band. The itemised line added in D-146 made the clutter, even though it answered a real question (what is this number made of).

**Decision.** The header is the remaining balance, and under it one line: «متاح لك اليوم X · لين راتبك بعد N يوم». The sum behind the balance (income, carried-over, spent) is not repeated there: it is already on the page behind «ليش هذا الرقم؟» (`why.income`, `why.carried`, `why.spent`). Months with no daily figure get a plain sentence instead of a number: «دخلك زائد المرحّل ناقص ما صرفت». Rule kept for later changes: the header may carry at most two figures.

**Check.** `tsc`, eslint and 829 tests pass (the D-146 test now checks that the breakdown line is gone and that the carried amount is on the why page). Seen in the web preview at 390 px.

## D-149 — آخر 7 أيام: مخطط تفاعلي (تجربة أحدث التقنيات)
- السحب بالإصبع عبر المخطط يحرّك اليوم المحدد (PanResponder المدمج، بلا مكتبات native جديدة) مع نقرة haptic لكل يوم؛ النقر المباشر على العمود ما زال يعمل.
- خط متوسط متقطّع بعنوان «المعدل»، ونقطة تحت «اليوم»، والعمود المحدد بلون الأساس.
- يحترم تقليل الحركة، واتجاه RTL (ترتيب الأعمدة يتبع I18nManager)، وتسميات الوصول كما هي.
- معرّفات الاختبار لم تتغير: home.week / week.bars / week.bar.N / week.detail.

## D-150 — الرئيسية بلا مخطط
- جُرّب دونات توزيع الصرف في الرئيسية، ثم قرر المالك إبقاء الموضع فارغاً كما كان. لا مخطط في الرئيسية: الرقم الواحد + سطر + الإجراءات. الدونات والأعمدة (WeekBars) باقية في التحليلات.

## D-151 — معيار التقنيات 2026
- فُحصت الإصدارات من npm: Expo 58 كله أحدث. RN/Reanimated/svg أحدث منها موجودة لكنها خارج توافق Expo Go فلا نرقّي (الرابط الدائم أهم). اعتُمد TypeScript 7 للفحص السريع فقط. التفاصيل: docs/TECH_BENCHMARK_2026.md.

## D-152 — اهتزاز خفيف عند الضغط على الأزرار
- `haptic.tap()` (Light) داخل مكونات الضغط المشتركة: Button وIconButton وPressScale (بطاقات، اختصارات التصنيفات…). يحترم إعداد «الاهتزاز» في الإعدادات (setHapticsEnabled) ولا يعمل على الويب. اهتزاز النجاح/التحذير بعد الحفظ يبقى كما هو.

## D-153 — تحكم يدوي بالمبلغ المرحَّل
- شكوى المالك: المتبقي من نوفمبر (95.938) يجب أن يظهر في ديسمبر، وطريقة تحكم سهلة. الترحيل التلقائي يبقى (D-082)؛ أُضيف تجاوز يدوي لكل شهر: إعداد `carry_overrides` (JSON شهر→مبلغ)، `setCarryOver(month, minor|null)`، وفي «ليش هذا الرقم؟» زر «عدّل المرحّل» و«رجّع للتلقائي». الحالة تحمل `carryAutoMinor` و`carryManual`.

## D-154 — استبيان البداية التكيّفي
- طلب المالك: أسئلة تتغير تدريجياً حسب الإجابات (طالب؟ راتب؟…) لا ثابتة. السؤال الأول «وش/ايش وضعك؟» (طالب، موظف، يعمل لحسابه، متقاعد، ربّة بيت، يبحث عن عمل)، ثم مسار لكل فئة (domain/quizFlow.ts، دوال صرفة قابلة للاختبار): سكن للطالب، ديون/معالين للموظف، مدة الكفاية للعامل لحسابه ومن يبحث عن عمل… والإجابات اللاحقة تقصّ المسار (هدف «سداد ديون» يلغي سؤال الديون؛ بلا دخل يلغي الراتب وعادة الادخار).
- الإجابات تغيّر الخطة فعلاً (suggestPlan): من يبحث عن عمل 0% ادخار، الطالب ≤10%، مديون بثقل ≤10%، ومن يعيل أو دخله متذبذب يبني صندوق طوارئ ضعف الدخل بدل 1.5. الملف القديم يُقرأ كما هو (الحقول الجديدة اختيارية). الأسئلة نفسها تُعاد من الإعدادات → «خطتك».

## D-155 — «فهمت وضعك»: نتيجة الاستبيان وتغيّر التطبيق
- بعد الأسئلة بطاقة تقول للمستخدم ما فُهم من وضعه وماذا سيفعل التطبيق له (ui/UnderstoodCard، نص لكل فئة)، ثم في الرئيسية بطاقة «لوضعك» بنصيحة واحدة قابلة للإغلاق للشهر ومرتبطة بصفحة مناسبة. اختصارات التصنيفات قبل وجود سجل تتبع فئة المستخدم ثم تصنيفه الأهم.

## D-156 — الراتب التلقائي
- طلب المالك: راتب ثابت ⇒ يُسأل عن المبلغ واليوم، ويُضاف الدخل تلقائياً في تاريخه. الاستبيان يسأل اليوم أصلاً؛ شاشة الإعداد تعرض مفتاح «سجّل راتبي تلقائيًا كل شهر» (مفعّل افتراضياً حين يُعرف اليوم والمبلغ). الدخل مخزّن بالشهر لا باليوم، فيُضاف الراتب حين يحين اليوم (أو أول فتح للتطبيق بعده) مرة واحدة في الشهر، فيرتفع «المتبقي لك» يوم الراتب كالواقع.
- ضمانات: لا تكرار (شهر فيه دخل يُترك كما هو)، يوم 31 في شهر أقصر يقع في آخر يوم، بطاقة «الراتب التلقائي» في شاشة الدخل للإيقاف، والإعداد محفوظ بين التشغيلات (salary_plan/salary_applied). التنفيذ عند فتح التطبيق، لا في الخلفية.

## D-157 — محرّك النمو داخل المنتج
- المالك: إعادة صياغة التطبيق على مبادئ الاستخدام والتحويل والولاء، تسويق ذاتي لضعف الميزانية، ونمو بدوائر (عُمان ← الخليج ← العرب ← العالم). أُضيف `domain/growth.ts`: `lifecycle()` (جديد/مفعّل/عادة/وفيّ) فتتوقف الرئيسية عن التوجيه حين يثبت الاستخدام، و`reachedMilestone()` مع بطاقة مشاركة إنجاز بلا أرقام مالية، وجدول `FEATURE_TIER` (مجاني/Plus) دون دفع بعد. الخطة كاملة وبوابات الانتقال بين الدوائر في docs/GROWTH_ENGINE.md؛ كل الأهداف فرضيات.

## D-158 — قراءة رسائل البنك أوسع وبلا طريق مسدود
- المالك جرّب لصق رسالة بنك ولم يتعرف التطبيق. فُحص المحلل بـ12 صيغة محتملة (إنجليزية وعربية) فسقط 9: «RO» وهو اختصار شائع للريال العُماني، «RO12.500» ملتصقاً، وأفعال مثل spent/paid/withdrawn/txn/تم استخدام/عملية. وُسّع القاموس، و«ريال» وحدها تُقرأ بعملة التطبيق إن كانت ريالاً، وكلمة «بطاقة/card» بجوار مبلغ تكفي لاعتبارها عملية. بقيت قواعد الصدق: رمز التحقق والرصيد والإعلان تبقى null.
- ما لا يُفهم لا يُترك: يُعرض أول رقم يشبه المبلغ (له كسور) كزر «هل المبلغ X؟» يفتح شاشة الإضافة للتأكيد، ولا يُحفظ شيء تلقائياً. الصيغ المختبَرة أعادت بناءها من الأنماط الشائعة وليست قوالب بنوك مؤكدة، لذا الخطوة التالية: نص رسالة حقيقية من المالك (بعد إخفاء الأرقام الحساسة).

## D-159 — رسالة البنك: نقرة واحدة بدل ثلاث

**Why.** The owner: after pasting a bank message, picking a category and a note meant more taps; the target is the fewest taps possible.

**What.**
- The result card now saves straight from the SMS screen. The shop name becomes the note automatically.
- Category guess (`src/domain/smsCategory.ts`): (1) the shop the user already filed (`SettingKeys.merchantCats`, learned each time), (2) the user's history and keyword list on the shop name.
- Known category → one button «سجّله الحين في «X»». Unknown → the 4 categories the user logs most as chips; one tap saves. Both give the usual toast with undo, and remember shop → category for next time.
- «غيّر الصنف أو أضف ملاحظة» still opens quick add for the rare case.
- Not offered (still goes through quick add): foreign-currency amounts, money coming in. The duplicate warning stays visible above the button.
- Tests: `__tests__/smsCategory.test.ts`, three new cases in `__tests__/bankSms.test.tsx`.

**Not verified on a device** — tests only.

## D-160 — إلغاء لصق رسالة البنك

**Why.** The owner: drop pasting bank messages; it is either a bank link or fast manual entry.
**What.** Removed the screen, route, long-press menu entry, quick-add link, SMS parser, learned shop→category setting and their tests/strings (supersedes D-071, D-158, D-159). Manual entry stays the path: quick add is amount keypad → category (suggested or most-used first) → Save, with undo.
**Bank link not built.** It needs a licensed Open Banking provider and a server, which breaks the on-device privacy promise; revisit only with a funded licence.

## D-161 — التاريخ ظاهر في الإضافة السريعة

**Why.** A new user adding an expense from last week had to know to press «تفاصيل أكثر». Rule from the owner: every action with the fewest taps and nothing hidden behind an unclear button.
**What.** Quick add's date row is now `اليوم · أمس · تاريخ آخر`. The third chip opens the calendar sheet (shortcuts «قبل يومين», «قبل أسبوع»; no future days) and then shows the chosen date, selected. `CalendarSheet` is exported from `ui/DateField`. Test in `__tests__/ui.test.tsx`.
**Next (not done).** Same pass over the other add flows: income, goal deposit, debt payment, budget.

## D-162 — إضاءة الرقم الرئيسي بدون مستطيل

**Why.** In the dark theme the owner saw a lighter rectangle around the hero number on a real phone. Cause: the glow was a `textShadow` with a wide blur; Android clips a text shadow to the text's box, so the blur ends in a hard edge.
**What.** `heroGlowText` is replaced by `HeroGlow` (`src/ui/glass.tsx`): an SVG radial gradient behind the number that fades to fully transparent at its edge, so it has no box. Off when the theme has no glow or transparency is reduced. Hidden from screen readers.
**Checked.** Web render (dark): soft halo, no edge. Not yet seen on the owner's Android phone.

## D-163 — لا إشعاع حول الأرقام

**Why.** The owner: the most premium look has no luminous halo around numbers.
**What.** Removed `HeroGlow` (D-162), the `heroTextGlow` token and every use. No text shadow remains in `src`. The hero number is plain white on the green panel. The card/hero panel glows (box shadows) are unchanged.

## D-164 — اختصارات حسب الصرف + الكيبورد لا يغطي الخانة

**Why.** (1) The owner: the quick-log icons should follow where the user spends most (transport and fuel, etc.). (2) Typing fields were hidden behind the keyboard.
**What.**
- `rankShortcuts` now weights each expense by its amount (still fading with age, still boosted near the same time of day), so the categories with the most spending lead; ties keep a stable order. Test in `__tests__/habit.test.ts`.
- `KeyboardAware` (`ui/components/Screen.tsx`, a `KeyboardAvoidingView`, `behavior="padding"`) wraps every page `Screen`, the expenses list (search field) and quick add. Android 15+ draws edge to edge, where the system no longer resizes the window for the keyboard, which is the likely cause. In quick add the keypad hides while the keyboard is up.
**Checked.** Tests, tsc, eslint only. The keyboard behaviour cannot be seen in jest or on web; it needs a phone.

## D-165 — مراجعة بقية الشاشات بقاعدة «أقل نقرات، لا شي مخفي»

**Found and fixed.**
- Bug from D-161: quick add → «تفاصيل أكثر» dropped the chosen date back to today. It now carries it (`date=YYYY-MM-DD`). Test added.
- New goal: the target date offers «بعد 6 شهور · سنة · سنتين · 5 سنين» inside the calendar (clamped to short months).
- New goal, debt and asset forms open with the keyboard on the first field (`autoFocus`, new records only), saving one tap.
**Reviewed and left as is.** Budget (tap row → amount → save), income (per month, no daily date), goal deposit and debt payment (one amount, one button), expense form (date field already shows shortcuts today/yesterday/2 days).
**Not reviewed in depth.** Holding form (263 lines), onboarding setup, settings pages.

## D-166 — مراجعة الزجاج: عمق أكثر بدون تدرجات خلفية

**Reviewed.** Home, transactions, budgets, goals, more, summary, income, settings, light and dark (web render at 390 px).
**Tried and reverted.** Soft green/teal light pools behind the glass (so it has something to catch). It worked visually but contradicts D-073, where the owner rejected colour washes in the background. Reverted; D-073 stands.
**Changed (dark theme, `GLASS.dark`).** Fill 5.5% → 7% white, brighter top rim (0.28 → 0.34), a real soft shadow (black 38%, radius 22), stronger top gloss (0.07 → 0.10). Cards now lift off the canvas instead of sitting flat. Light theme unchanged. All text-on-glass contrast rules (≥ 4.5:1) still pass; Reduce Transparency still gives opaque cards.
**Not verified.** Real-device rendering of shadows and blur (iOS Liquid Glass, Android) — only the web render was seen.

## D-167 — حجم الخط داخل التطبيق (راحة لكل الفئات)

**Audit (comfort and access, by reading code and renders).** Already in place: contrast ≥ 4.5:1 tested on glass in both themes, 44 pt minimum tap targets, system text size respected (up to 2×), reduce transparency and reduce motion honoured, RTL, labels on controls, no colour-only meaning in budgets. **Gap found:** body text is 15 pt and notes 13 pt, with no way to enlarge them inside the app for people who never opened the phone's accessibility settings (older users, low vision).
**Added.** Settings → «حجم الخط»: عادي / كبير (×1.15) / أكبر (×1.3). Scales every `T` text and the input fields; stored in settings (`text_scale`), applied at once. The hero figure still fits to its width. Checked in a web render at ×1.3: home, quick add, budgets and settings keep their layout. Test in `__tests__/ui.test.tsx`.
**Not done.** Tab-bar labels (12 pt) and a few fixed-size texts do not scale with the setting; a high-contrast theme; a real-device check with TalkBack/VoiceOver.

## D-168 — الإضافة السريعة بدون «تفاصيل أكثر»

**Why.** The owner: quick add never needs «تفاصيل أكثر»; keep the note as an optional field. Fewer choices, faster and more uniform.
**What.** Removed the button and its string. Quick add is now: amount → (optional) date chip, note, category → Save. The note placeholder says «ملاحظة (اختياري)». The full expense form still exists for editing a recorded expense from the list. Removed the two tests that went through the button; the full-form tests open the route directly.

## D-169 — تبسيط للجميع، لا كخيار

**Why.** The owner: simplify tasks and operations to the maximum for new users, young and old — in every part of the app, for everyone, not as an option. (A first attempt with a «simple mode» switch was dropped for that reason.)
**What.**
- «المزيد» now shows five doors: ملخصك، صافي الثروة والالتزامات، اسأل ثروتي، طريقة الاستخدام، الإعدادات. The other eight pages (investing, freedom days, analytics, weekly review, money leaks, persona, principles, plan) sit behind one quiet row «أدوات أكثر». Nothing was removed; every testID is kept.
- Reading text is larger for everyone: body 15 → 16 pt, notes and labels 13 → 15 pt (Apple's Callout and Subheadline sizes; the type-scale rules still pass). Quick add already has no «more details» (D-168).
- Home already draws only what is real (D-129), so it was left as is.
**Not done.** Budgets still lists every category at once; forms still show all fields; onboarding questionnaire length is unchanged. Next candidates, in that order.

## D-170 — Quick add: save button never hidden by the keyboard
The keyboard still covered «حفظ» on a real iPhone (sheet offset made the padding too small). Instead of relying on keyboard-height maths, while the keyboard is up the save button now sits directly under the category chips; otherwise it stays at the bottom. Not verified on a real device.

## D-171 — Motion audit
Every animation was read (count-up, reveal, press, chart draw-in, FAB, calendar sheet, tab menu, onboarding). All honour «Reduce Motion», use the native driver where possible, and stop on unmount. One real defect fixed: a number whose count-up was interrupted (value changed mid-animation) restarted from its old *target*, so it jumped; it now continues from what is on screen. Not verified: frame rate on a real phone.

## D-172 — Master prompt mapped to the code
Wrote docs/MASTER_PROMPT_GAP.md: what exists, what is missing, what needs a backend or an owner decision. No code changed; the prompt largely repeats work already done (audit docs exist) and its backend items conflict with the on-device privacy promise until the owner decides.

## D-173 — Fixed monthly payments record themselves
Rent, instalments and subscriptions are added once (More → «المصاريف الثابتة») and the app records each month's payment on its day. Rules (domain/recurringPlans.ts, tested): a plan starts at its next occurrence — never back-dated, never doubling what the user typed; a day past the month's end uses its last day; after the phone was off, missed months are recorded on their own dates (newest three; older ones are settled, not invented); payments and «settled through» are written in ONE transaction, so a crash cannot record twice. Stored as a setting (no schema change), so backups carry it. The controller was at its line limit: auto-salary moved to state/autoPlans.ts and the simple setters share one helper. Not verified on a real phone.

## D-174 — Backup reminder
Data lives only on the phone, so losing the phone loses everything. A card on «المزيد» asks for a saved copy once there are ≥10 entries and the user has used the app a week; then every 30 days (domain/backupReminder.ts, tested). One tap shares the full JSON backup. Settings shows «آخر نسخة» — it records that the share sheet was opened, not that the user kept the file (the app cannot know). Controller line budget: simple setters now share `pref()`.

## D-175 — CSV import
Settings → «استيراد من ملف CSV» reads Tharwati's own export or a bank/spreadsheet CSV (domain/csvImport.ts, 8 tests). Needs a header row with a date and an amount column; dates are ISO or DAY/MONTH/YEAR (never guessed month-first) and never in the future; if the file has negatives they are the spending and credits are skipped; unreadable rows are counted, not invented; rows already in the app (same day, amount, note — counted as a multiset) are skipped so a re-import never doubles; max 5,000 rows. The user sees what will be added and confirms; the write is all-or-nothing. Categories: by name from the file, else the quick-add guess from the note, else «other». Not tested with real bank files (formats differ by bank) — send a sample and the column names can be added.

## D-176 — Month can start on payday
Most people here are paid on the 25th, not the 1st. Settings → «بداية الشهر المالي» picks a start day 1–28 (default 1 = the calendar month, so nothing changes for anyone who does not touch it). A cycle is named by the month it starts in (25 Dec → 24 Jan is «December»). Nothing stored is rewritten: expenses keep their dates and the cycle only changes how they are grouped (SQL grouping in the repository, `core/cycle.ts`, 5 + 8 tests). Cycle-aware: home remaining and daily allowance (days left in the cycle), month-end forecast and budget run-out (pace maths on a day shifted by start−1, so day-in-cycle and cycle length come out right), month totals and carry-over, month rollover on the start day, auto-salary (payday is inside the cycle; a plan day before the start day falls in the next calendar month), the Ask assistant's «this/last month» and comparisons, the month switcher (shows the date range), the analytics calendar. Guidance, principles and readiness read a view shifted by start−1 days (amounts only, never shown dates). Still calendar-based on purpose: weekly strip, habit, seasons, due dates of debts/bills, holdings, «freedom» and money-leak pages (they look at a rolling past, not «this month»); goals use real dates. Split the investments ledger out of repository.ts (700-line rule). Verified by tests and tsc/eslint only; not on a device.

## D-177 — Accounts and transfers
More → «حساباتك»: cash, bank, savings, card. Nothing appears until the user adds a first account (no empty UI for people who do not need it); everything recorded before then counts on the first account. Schema v4, additive only: `accounts`, `transfers`, and a nullable `account_id` on expenses and incomes (NULL = the first account, so no row is rewritten). A balance = the opening balance the user typed + income/spending/transfers recorded AFTER the account was created (what already existed is taken to be inside the typed balance, so nothing counts twice); it is stated in the app that it is not read from a bank. A card's opening figure is entered as «what you owe» and stored negative. A transfer is neither income nor spending: totals, budgets and forecasts ignore it, the net across accounts is unchanged. Quick add shows an account row only with 2+ accounts and defaults to the account of the latest expense (no extra tap for a card user). Editing an expense keeps its account. Hiding an account folds its rows into the first one; the last account cannot be hidden. Backups include both tables (older backups restore fine). Max 12 accounts. Not done: choosing the account for income (salary lands on the first account; move it with a transfer), per-account spending reports, bank sync. Moved the usage log and investments ledger out of the controller/repository (700-line rule). Verified by 8 new tests + the full suite (875), tsc and eslint; not on a device.

## D-178 — Fewer things on screen
Settings: language, theme, text size, digits and currency sign sit in ONE «look and read» card (each with its own label) instead of five cards; the payday-month and country cards follow. More: «guide» moves behind the quiet «more» row, so the first view has six doors (summary, net worth, accounts, fixed payments, ask, settings). Accounts: the «default account» caption is gone (it explained an internal rule nobody needs to read). No behaviour changed; test IDs unchanged except that «more.guide» now sits under «more».

## D-179 — One entitlement switchboard, and net-worth history
`domain/entitlements.ts` is the only place that says what Free, Plus and Pro get (limits per tier + features table, monotonic by test). `plus.ts` now reads from it. Account and fixed-payment limits join the existing holdings/leaks limits and are enforced in the controller; at a limit the button opens the plan page. The master switch stays OFF, so nothing changes for users today. Pro exists as a tier but has no feature of its own — none is invented. Net worth: one figure per financial month (latest wins, max 36) is kept in settings (so backups carry it) and the wealth page says «up/down X since <month>» once there is an earlier month; it is never back-filled. Plan and measurable criteria: docs/PRODUCT_EVOLUTION_2026.md.

## D-180 — Free vs Premium strategy (documents only, nothing locked)
Six documents (THARWATI_FEATURE_INVENTORY, _FREE_VS_PREMIUM, _MONETIZATION_STRATEGY, _TRIAL_EXPERIENCE, _SUBSCRIPTION_ARCHITECTURE, _RETENTION_STRATEGY) audit what exists, classify every feature Free/Premium/Future, design a 3-day no-card trial, and plan subscriptions. No code changed and no feature was locked; the entitlement switch stays off. Findings that the owner must know: there is no backend, no account, no sync and no store billing, so server-side validation, server trial-abuse control, «sync/account access» as a free feature, and webhooks do not exist; the built Premium set is modest and a paid launch should wait for reports and one more deep feature; the draft limits from D-179 are too tight for basics (proposed: accounts 5, recurring 15, holdings 3, goals 3, 3 months of deep history). A no-card trial must be app-managed (store trials require a payment method); price arms are hypotheses. Implementation waits for approval.

## D-181 — Entitlement state model (build step 1; switch still off)
Added `domain/entitlementState.ts`: the `Entitlement` record, `entitlementTier(e, now)` (access by `trialEndsAt`/`paidThrough`, never by state name), trial helpers, and `LIMITED_MODE` (every limited capability must declare read-only or manage-existing; a test enforces it). Additive: `tierOf(boolean)` and the controller are unchanged, the master switch stays off, users see no difference. Price test arm A ($1.99 / $14.99) recorded as the first arm to test; the other strategy questions (free-first launch, RevenueCat, changed free limits) are still open.

### D-181 update — owner's price choice
Owner chose: monthly $3.99, annual $14.99 (monthly equivalent ≈ $1.25; annual saves ≈ 69% vs 12 months). This replaces test arm A as the working price; still a hypothesis to verify against store price tiers (OMR/GCC) and to revisit with real conversion data. Prices live in the stores/provider, not in code, so changing them later needs no release.

## D-182 — First-run guided tour + fresh-user test build
After the questions and the plan, Home opens and a 6-step tour (`ui/tour.tsx`) points at the real controls (daily number, hide-amounts eye, category shortcuts, the + button, the tab bar), then offers «أضف مصروفي الأول». Strings come from the chosen language (ar/en). «التالي» advances, «تخطّي الجولة» leaves; it is shown once (setting `tour_done`, in backups) and never again. It only draws on top: no screen logic changed, every step can be skipped. Targets register by `useTourTarget(id)` and are measured live, so it follows any phone size or direction. Test seam: `tourTargetsForTest`.
Test build: `npm run expo-go:fresh -- "msg"` publishes on channel `expo-go-fresh` with a unique id; the app then opens its own empty database (`tharwati-fresh-<id>.db`), i.e. a brand-new user, without touching the real data in the same Expo Go. Every publish is a new user. Tests: `tour.test.tsx`; full jest 891/891. Not verified on a real phone.

## D-183 — Quick add: the keypad no longer climbs and vanishes when the note keyboard opens
Cause: the keypad was hidden on the keyboard's `keyboardDidShow` event, which fires only after the keyboard finished rising; meanwhile the page's keyboard-avoiding padding squeezed the screen and the keypad visibly rode up and then disappeared. Fix: hide it on the note field's focus (before the keyboard moves) and restore it on blur; `keyboardDidHide` stays as a fallback for a keyboard closed by the system. Test added (`screensFlows`). Verified in tests only; the real-keyboard animation needs the owner's phone.

## D-184 — Calmer green (trial): one tone switch for the light theme
Owner asked for a more restful green that feels like control. `ui/brandTone.ts` now holds every brand-green token of the light theme, the home wallpaper, tab-bar tint and glow; four tones: `classic` (old deep emerald), `calm` (default: lighter, less saturated, same hue family), `sage`, `fresh`. Hues stay inside the design-system rules (brand hue range, neutrals tinted to it, light/dark status hue gap), and each tone carries its own gold so hero text keeps 4.5:1. Dark mode unchanged. All existing contrast/design tests pass (892). Compare shades on a phone with `EXPO_PUBLIC_BRAND_TONE=sage npm run expo-go:fresh -- "msg"`; changing the shipped default is the one word `ACTIVE`. Judged on web renders only; the owner's eye on a real phone decides.

## D-185 — Bottom bar: الرئيسية · العمليات · التحليل · الحسابات · المزيد; green back to the original
Owner: the bar should hold the standard, essential pages (first pick, summary/wealth, was not what they meant). Bar is now الرئيسية · العمليات · التحليل · الحسابات · المزيد. `analytics`, `accounts`, `summary` and `wealth` are real tabs under `(tabs)` (URLs unchanged); the custom `FloatingTabBar` shows only the routes in `BAR_TABS` (`ui/tabBar.tsx`), so swapping a page is a one-line change. Every other tab (budgets, goals, summary, wealth) stays reachable by `router.push` and deep links, and «المزيد» is highlighted while one is open; «المزيد» lists الميزانيات الشهرية, الأهداف, ملخصك and الثروة first. Analytics and Accounts wear the green band header (`HeroHeader`). No two navigation buttons share an icon (accounts=savings, wealth=coins, More=profile, recurring=repeat). Tour step text updated. The calmer green (D-184) was reverted by the owner: default tone `classic`. Target audience noted by the owner: all categories, ages 18–45. Full jest passing; web render checked; not on a real phone.

## D-186 — Bottom bar by industry norm + a page-aware «+»
Owner asked for the five most important pages by global standards (YNAB, Monarch, Copilot, Mint, Revolut all lead with home, transactions, budget, accounts and a «more» overflow) and then for the + button to follow. Bar is now الرئيسية · العمليات · الميزانية · الحسابات · المزيد (`BAR_TABS`); التحليل moved to «المزيد». The + still opens the add panel on tap and quick-adds an expense on long press elsewhere, but on Budget and Accounts the panel's top card (and the long press) is that page's own add: a budget, or a new account (`/accounts?add=1` opens the form). The panel gained an «إضافة حساب» tile. Tour text updated. Full jest passing; not tried on a real phone.

## D-187 — Large text: home shortcuts grow with the font size
Owner screenshot (large system font, Arabic): the category shortcuts were fixed 86 px wide, so «المواصلات والوقود» broke inside a word and the tiles looked uneven. The tiles now scale with the system font size times the in-app text size (cap 1.8×), the disc grows up to 1.3×, labels may take three lines. Language-neutral, so Arabic and English behave the same. One test (`large text (D-187)`). Only the home shortcut row was changed in this step; other screens at the largest sizes have not been audited and the check was in tests, not on a phone.

## D-188 — Category icon library (89 icons) + picker + suggestions, for ages 18–45
Owner: know what people 18–45 spend on, give better icons (e.g. a haircut), and let a custom category choose from a large, matching list. `src/ui/categoryIcons.json` (read by `scripts/gen-icons.py` and the app) lists 89 Phosphor icons in 11 groups (food, home, transport, care & fashion, health & sport, fun, tech & subscriptions, family & pets, work & learning, money & giving, travel), each with an Arabic and English name. Codes 100+ are stored in `categories.icon_code` and must never be renumbered; 0..11 stay the built-ins; an unknown code shows the «other» icon. «Add a category» shows 16 one-tap suggestions (name + icon: حلاقة وصالون, قهوة, نادٍ رياضي, اشتراكات…) and an «All icons» grid; a custom category's icon can be changed later; built-ins keep theirs. No alcohol or tobacco icons by design. Standards: one family and one 256-unit grid and stroke weight (Apple HIG: consistent weight and scale), icons hidden from screen readers while their button carries the Arabic/English label, picker targets 48 pt (HIG minimum 44), a test forbids a repeated drawing in the library. App Store app icon checked: 1024×1024 RGB without alpha. Tests: `categoryIcons.test.ts`, one flow test. Not seen on a phone.

## D-189 — Pick an icon with the phone's emoji keyboard
Owner idea: choose an emoji on the phone keyboard and have it become an icon in the same design and colour. A colour emoji cannot be recoloured, and a native emoji drawn next to the line icons would break the set, so the emoji is translated: `ui/categoryEmoji.ts` maps about 300 common emoji (food, home, transport, grooming, sport, fun, tech, family, pets, money, travel…) to the 89 library icons or the built-in categories; skin tones, variation selectors and joiners are ignored. In «add a category» an extra field takes the emoji; the matching icon is selected (and the name is filled when empty). An emoji with no listed match says so and the person picks from the grid; nothing is invented. Coverage is a hand-made table, not every emoji. Tests: `categoryEmoji.test.ts` (at least 80 % of the library reachable) and the flow test.

## D-190 — Three weakest features removed for now (archived, not lost)
Owner: keep the app to what is very useful and bring the rest back in later updates. Ranked worst: الحرية المالية، المبادئ، شخصيتك المالية. Their routes, screens, «المزيد» rows, home tiles, review link, guide topics and screen tests are removed. Domain logic and strings stay (shared with guidance, the home streak and the weekly review). Everything is restorable: commit `0972d36` (a tag could not be pushed from this environment), a copy in `archive/d190-freedom-principles-persona/` (outside the app, not compiled) and restore steps in its README. Full jest 893 passing. Investing was also on the worst list; it was not removed because only three were asked.

## D-191 — Investing hidden (not deleted)
Owner: hide investing too. Unlike D-190 this one is a switch, not a removal: `Features.investing = false` in `src/domain/features.ts`. While off, the «المزيد» row (and its card), the home overview tile, the button on the wealth page and the guide topic are gone. The routes (`/invest`, `/invest-calc`, `/holding/*`), the holdings ledger, its data and all its tests stay, so a deep link still opens it and nobody's recorded holdings are touched; set the flag to true and everything returns. Backups still include holdings. Full jest 894 passing.

## D-192 — The daily loop: week stamps, a truthful reward line, a close next step
Owner asked for an inventive way to make people return daily and feel accomplished, with a sharp marketing layer, suitable for ages 18–45. Built: seven stamps on Home (one per day, filled when a day counts: an expense or «nothing spent»), today's stamp pops with a light haptic when the day counts, one *true* line about today (under the person's own six-day average by X, or N of the last 7 days counted; silence when history is too thin), and the distance to the next streak step (3, 7, 14, 30, 60, 100, 200, 365). Deliberately no countdowns, guilt or fake urgency. The wider plan (share cards, friend challenge, badges, payday ritual, per-age copy) is in `docs/DAILY_LOOP.md` and is not built. Full jest 898 passing; not seen on a phone.

## D-193 — The daily card redrawn (Duolingo-style) + share on a real milestone
Owner found the D-192 card plain and asked for a share option on real achievements, quoting Duolingo. The card is now: a flame disc with the streak number large and «أيام متتالية», the next step as a pill with a progress bar and «باقي N للوصول إلى M أيام», seven bigger day stamps with today ringed (pop and haptic when it counts), and one true line in a soft green box. When the streak lands exactly on a step (3, 7, 14, 30, 60, 100, 200, 365) and today counted, a celebration sits on top with «شارك إنجازك» (the share text has no money figure) and a close button; either action hides it for good (`share:<step>`). It replaces the old milestone card on Home (steps 3, 200, 365 are new). Flat colours only (D-073). Taken from Duolingo and not built: streak freeze (rest days partly cover it), friends' streaks, a full-screen celebration, a home-screen widget. Full jest 899 passing; checked in a web render, not on a phone.

## D-194 — Share an image card of the achievement (1080 × 1350)
Owner: when someone taps «شارك إنجازك» it should send a card, at an international standard. `features/home/ShareCard.tsx` draws a 4:5 portrait card (shows uncropped on Instagram, WhatsApp status and X): flat deep brand green, the app icon and name, a gold flame disc, the streak number very large, «أيام متتالية» in gold, the seven day stamps in gold, a thin gold rule, «أعرف أين يذهب مالي، كل يوم.» and the brand line. No money figure, always the brand colours whatever the theme. It is drawn off-screen while the celebration shows and captured with `react-native-view-shot` (6.1.1, the version Expo SDK 58 bundles; works in Expo Go) at 3× and sent with `expo-sharing` as a PNG; on the web or if capture fails it falls back to the text (now «سجّلت 3 أيام…», grammar fixed). `.npmrc` sets `legacy-peer-deps=true` because a pre-existing peer conflict (expo-router wants @testing-library/react-native ≥ 14) blocked any install. Test: the share button sends `image/png`. Rendered in a web preview at 1080 × 1350; the native capture and share sheet are not verified on a phone.

## D-195 — New app icon: a gold money bag on the brand's deep green

> Superseded in part by D-197: the flat version of this bag is now the main icon; this rich version ships as the alternate AppIconGold.
After many rounds (arch variants, the letter «ث», star, gem, coins, rings, Canva generations), the owner chose a money bag in a soft, rounded 3D style like «مصاريفي». The owner then asked for a score on every standard and for work to continue until each one reached 10/10. Versions, in order:
- **Mint bag on white.** Scored 7.6. Too close to «مصاريفي» in the same folder.
- **Deep-green bag, gold tie, ivory field, Omani arch embossed on the bag.** The owner read the arch as a gate, so it was removed.
- **Four variants of the bag:** the current one, overflowing with coins, closed, and gold on green. The owner picked **gold on green**.

Final mark: a gold bag tied with deep green, a gold coin half inside its mouth (saving). At the owner's request the coin stands out more: it is larger, a brighter lemon gold than the slightly deeper amber bag, outlined in dark brown, with one soft white glint. A later clean-up removed the small sparkle and the lip and tie highlights, and softened the bag's shine, so the icon reads clearly at small sizes. All of this sits on a deep-green field (#14624B to #0B3D2F, the brand's classic tone). Gold on deep green means wealth at a glance. It stands out in the owner's finance folder, where no other icon has these colours, and it matches the share card (D-194). No text and no currency sign. The mark fills about 58 % of the width and 71 % of the height, set slightly above centre.

Everything is drawn as vectors in `scripts/gen-brand.py`:
- **iOS light icon:** 1024 px, RGB without alpha.
- **iOS 18 dark icon:** the gold bag on a near-black field.
- **iOS 18 tinted icon:** a white silhouette with the tie and coin rim cut out.
- **Android:** adaptive layers with the mark inside the 66 % safe zone and a green background, plus a monochrome layer.
- **Splash screens:** a green one and a dark one.
- **Favicon.**

`app.json` sets `ios.icon` to light, dark and tinted. Gradients appear only inside the icon artwork. App backgrounds stay flat (D-073). The brief is in `docs/APP_ICON_BRIEF.md`. The home-screen icon only changes in a real build (TestFlight or the store), not in Expo Go. Checked by rendering every file and placing it in the owner's folder screenshot. Not seen on a phone.

## D-196 — Alternate icons bundled for store A/B tests

> Updated by D-197: the flat icon became the default, so the alternates are now AppIconGold (the rich bag) and AppIconIvory.

**Why.** No team can prove an icon is "the best" by opinion. The stores can test it on real visitors. Apple's Product Page Optimization tests up to three alternate icons against the default, but only icons that already ship inside the app binary. Google Play's store listing experiments test icons uploaded in the Play Console, so no app change is needed there.

**What ships.** The default stays icon D (D-195). Two alternates, each testing a different idea:
- **AppIconFlat** (`assets/brand/icon-alt-flat.png`): the same gold bag drawn flat with one shade, a light-gold coin and a flat green field. It tests whether a simpler drawing is recognised faster.
- **AppIconIvory** (`assets/brand/icon-alt-ivory.png`): a green bag with a gold tie on an ivory field. It tests a light field against the dark one, and green money against gold.

Both are generated by `scripts/gen-brand.py`: 1024 px and opaque.

**How.** `plugins/withAlternateIcons.js` is a local config plugin registered in `app.json`. At prebuild it writes `ios/<App>/Images.xcassets/AppIconFlat.appiconset` and `AppIconIvory.appiconset`, and sets `ASSETCATALOG_COMPILER_INCLUDE_ALL_APPICON_ASSETS = YES` and `ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES` on the app target. The app never switches its own icon. `__tests__/withAlternateIcons.test.ts` covers the plugin.

**Verified here.** `npx expo prebuild --platform ios --no-install` ran in a temporary copy: both icon sets and both build settings were written. **Not verified:** an Xcode or EAS build, and App Store Connect accepting the icons. Both need the first real build.

**Running the test (owner).**
1. Apple: build and submit with EAS. Then in App Store Connect, open the app, choose Product Page Optimization, create a test, add treatments, and pick AppIconFlat or AppIconIvory as each treatment's icon. Run it for at least two weeks or until it reaches 90 % confidence. Apple reviews each treatment.
2. Google Play: in Play Console, open Store presence, then Store listing experiments, and create a default-graphics experiment with `icon-alt-flat.png` and `icon-alt-ivory.png` (512 px exports are fine). Measure first-time installers.
3. The icon with the best conversion becomes the default (`ios.icon` in `app.json`). Before launch, the 5-second recall test page gives an early signal from friends.

## D-197 — The flat gold bag is the main icon

**Decision (owner: «احسم»).** Of the three test icons, the flat one (F) becomes the default. The rich gold bag (D) and the ivory one stay in the binary as alternates for the store tests.

**Why F.** The icon lives on the home screen at small sizes, so clarity counts most there. We measured the three icons against the competitors in the owner's finance folder:
- F has the strongest contrast between the mark and its field (4.1 against 3.4 for D and 3.0 for ivory).
- F has the most distinct colour among those apps.
- F has the same detail level at 29 px as D.

Flat shapes also follow the current iOS and Android icon style. D looks richer on a store page, which is why it is the first alternate (AppIconGold). The ivory icon blends in with the pale-green finance icons, so it is kept only to confirm the test. The difference between F and D is small. The 5-second test and the store experiments can still reverse this decision.

**Assets (`scripts/gen-brand.py`).**
- `flat_mark()` draws every asset: the icon, iOS dark and tinted, Android adaptive foreground and monochrome (`flatCut` mask), both splash screens and the favicon.
- The tie and the gap around the coin are painted in the colour of the field behind the mark: the adaptive background, the splash colours, and near-black (`#0E1813`) for iOS dark.
- `adaptive-bg` is now flat `#0F513F`.
- The alternates are `icon-alt-gold.png` (AppIconGold) and `icon-alt-ivory.png` (AppIconIvory).

**Tuned for the 18–45 audience.** The first flat gold (#E9B949 with a #C9962F shade) looked dull next to the bright, flat colours of the fintech apps this age group uses. The gold is now warmer and brighter (#F4BF3A with a #D9951C shade), and the coin is about 10 % larger and lighter (#FFE37A), so the reward reads first. The brand green #0F513F stays, so the icon still matches the splash screen and the app. A brighter green was tried and rejected because it would drift from the brand. The coin's top stays inside Android's 66 % safe zone.

**Not verified on a phone.**

## D-198 — The app icon is locked

**Why (owner).** Notion and Duolingo kept one simple mark from the start. People find an app by its icon. Every change costs that recognition, and the cost grows after launch.

**Rule.** The mark is fixed: a flat gold money bag tied with deep green, a light-gold coin going into its mouth, on flat brand green #0F513F (D-197). It gets no seasonal versions, no tweaks between releases and no redraws. The same mark is used in the app icon, the splash screens, the share card and any marketing.

**The only exception.** Before launch, the 5-second test and the store experiments (D-196) may pick one of the bundled alternates. After launch, any change needs a new decision from the owner, backed by test data. Small refinements that keep the same shapes and colours are allowed only to meet a new platform requirement, such as a new iOS icon format.

**Guard.** `__tests__/iconLock.test.ts` fails if `assets/brand/icon.svg` changes. Its hash may be updated only together with a new decision in this file.

**A note on the examples.** Duolingo has polished its owl several times, and Notion has made small refinements. What never changed is the core idea, its shapes and its colours. That is what this rule locks here.

## D-199 — Full-screen celebration at each streak step

**Why.** Next on the daily-loop plan (`docs/DAILY_LOOP.md`). The reward was a small box on top of the home card, easy to miss. A full screen marks the moment once, as Duolingo does, so the step feels earned.

**What.**
- When today counts and the streak lands exactly on a step (3, 7, 14, 30, 60, 100, 200, 365), `features/home/Celebration.tsx` opens as a full-screen modal.
- It uses the share card's flat brand green with gold, whatever the theme: a gold disc with the flame, the number very large, «أيام متتالية», «أحسنت!» (not the title again, which would repeat the number), one line of encouragement, and the next step on the ladder («خطوتك الجاية: 7 أيام»). At 365 it says the ladder is complete instead.
- Motion: a ring of twelve gold and white dots bursts outward once and the number springs in, with a success haptic. Under reduced motion everything appears still.
- «شارك إنجازك» sends the image card (D-194). «متابعة», or the Android back button, closes the screen. Either action hides this step for good (`share:<step>`), as before.
- No money figure, no countdown, no pressure (D-192 rules). The background is flat; the gold dots are the only decoration (D-073).

**Tests.** The existing celebration flows still pass. They now also check the big number and the next step. Full jest 905 passing; tsc and lint clean.

**Checked visually** in a web render of the screen and the share card on their own (the full app's web build could not open its database here). Not seen on a phone. Check it in Expo Go by reaching a 3-day streak, or by tapping «لم أصرف شيئاً» on the third day.

## D-200 — 7-day challenge with friends + personal record

**Why (owner).** «لا يوجد إنجاز دون منافسة». A streak alone is a private game. A friendly race, and a record to beat, give two more reasons to come back.

**What.**
- **Challenge** (`domain/challenge.ts`, screen `/challenge`, row on the home streak card). A challenge is only a start date. Seven days from that date; each day the user counts (logged or «لم أصرف شيئاً», rest days included as before) scores one point. The score is «x من 7».
- **Code instead of a link.** Starting a challenge shares a short text with a 4-digit code (the start date as DDMM). The friend types the code on the same screen to join the same 7 days. A tappable `tharwati://` link would not open from WhatsApp; a real link needs a website with universal/app links, which we do not have. Arabic or Latin digits both work; a code for a challenge that already ended is refused with a clear message.
- **No server, no money.** Each phone counts its own days. Friends compare by sharing one line («أنا 5 من 7 في تحدي ثروتي…»). No amount, balance or category is ever shared, and nothing leaves the phone except what the user sends.
- After day 7 the row shows the final score (with a special line for 7 of 7) and offers a new challenge. The user can leave at any time.
- **Personal record.** The best past streak is computed from history. Once it is 3 or more, the home card shows either «أنت على رقمك القياسي» or how many days are left to beat it. No pressure wording (D-192).

**Tests.** `__tests__/challenge.test.ts` (8: code round trip, Arabic digits, ended/invalid codes, scoring, rest days, best streak) and 2 new flows in `screensFlows.test.tsx` (start → share → leave → ended code → join with «٠٨١٢»; the record row on home). Full jest 915 passing; tsc and lint clean.

**Not verified** on a phone; the share sheet text and the number pad need a check in Expo Go.

## D-201 — Health score: missing data is not a bad result; the score says why it moved

**Context.** The owner's long-term product prompt («THARWATI master execution prompt») asks the health engine to distinguish missing data from zero, show the data period and explain why an indicator changed. An audit of the repository found that most engines the prompt lists already exist and are tested (net worth and its history D-179, rule-based insights, on-device event log D-081, entitlements, accounts D-176, salary cycle D-178, honest paywall). The health score was the one place that broke the prompt's first rule — «never fabricate financial information»:
- A user who records spending but no income got 0 of 40 for savings — shown as «saves nothing», not «income not recorded».
- A user with no budgets got a made-up 10 of 25.
- Saved money with no spending on record counted as a full six-month cushion.
- Together these could label someone «needs attention» only because a field was empty.

**What changed.**
- Each part now says whether it was measured. Parts without data are left out of the score (numerator and denominator) and shown as «ما انحسب: ما فيه بيانات بعد», with a note that they never count against the user. Formulas: `docs/FINANCE_FORMULAS.md`.
- No score and no home tile while neither savings nor cushion can be measured; the card says «not enough data this month» instead.
- One snapshot per financial month (`domain/healthHistory.ts`, setting `health_history`: score and part points only, no amounts, max 24 months). The card shows «+6 عن نوفمبر · أكبر سبب: كم تدّخر من دخلك (+20)». Only parts measured in both months can be the reason. Never back-filled.
- The snapshot is written when the user views the current month's analytics (same pattern as the net-worth history).

**Not changed, on purpose.** No new screens, no new dashboard cards. Referral, server analytics, subscriptions and multi-currency conversion still need a backend, store products or a rates source — owner decisions listed in `docs/MASTER_PROMPT_GAP.md`.

**Tests.** Four new cases in `analytics.test.ts`, five in `healthHistory.test.ts`, one flow in `ui.test.tsx` (change line, missing budgets row, snapshot stored without amounts). Full jest 924 passing; tsc and lint clean. Not seen on a phone.

## D-202 — Day stamps are flames, not ticks

**Why (owner).** «لا اريد علامات ✅ وإنما 🔥 بلون مدروس الحماس». A tick says «done»; a flame says «you kept it going», which is the point of the streak.

**What.** `ui/Flame.tsx` draws one flat two-tone flame (no gradient, D-073): ember outer `#EE6A1F` and a gold core `#FFC53D` that ties it to the brand gold. Dark mode: `#FF7A2E` / `#FFCB4D`. A counted day is that flame on a soft peach disc (`#FFEEDD`, dark `#3A2414`); today gets a peach ring; a missed day stays an empty grey disc. Used on the home streak card (stamps and the big flame), the 7-day challenge dots and the share card (flames straight on the brand green). The ember is a deep, slightly red orange: warm, not neon, and the gold core keeps it from reading as a warning colour.

**Checked** in a web render of the card and the share card (`docs/screens/home-flames.png`, `share-card-flames.png`). Not seen on a phone. Full jest 924 passing; tsc and lint clean.

## D-203 — The share card line follows the user's goal

**Why (owner).** «فقط اعرف أين يذهب مالي!!!! تنكتب الجمله حسب الهدف اللي جاوب عليه من السؤال التشخيصي اول وركز ان الفئه 18-40». One line for everyone sounded flat; the line people share should be the reason they opened the app.

**What.** `shareCardTagline` is now one line per main goal from the first questionnaire (`profile.goal`): short, first person, with energy, no money figure:
- track (and no answer): «أعرف أين يذهب مالي!»
- control: «أنا أتحكّم بمصروفي، لا هو يتحكّم بي!»
- emergency: «أبني صندوق طوارئي، يومًا بيوم!»
- debt: «أتخلّص من ديوني، خطوة بخطوة!»
- purchase: «أقترب من حلمي، كل يوم!»
English mirrors them. Retaking the questionnaire changes the line.

**Tests.** A new flow checks the debt line; the D-199 flow checks the default. Full jest 925 passing; tsc and lint clean. Not seen on a phone.

**Update (owner: «لهجة خليجية 🤩🔥»).** The Arabic lines are now in Gulf dialect: «صرت أعرف وين تروح فلوسي!» · «أنا اللي أتحكّم بمصروفي، مو هو!» · «قاعد أبني صندوق طوارئي، يوم ورا يوم!» · «ديوني قاعدة تخلص، خطوة خطوة!» · «حلمي قاعد يقرب، كل يوم!».

**Update 2 (owner: «بدون وهم، كلام واقعي، إيقاع هادئ واثق»).** No promises the app cannot keep («ديوني قاعدة تخلص»), no exclamation marks; each line states what the user actually does: «أعرف وين تروح فلوسي.» · «مصروفي قدّام عيني، وأقرّر بنفسي.» · «أبني صندوق طوارئ، شوي شوي.» · «ديني واضح قدّامي، وأسدّه بخطة.» · «هدفي واضح، وأجمع له كل شهر.» English matches.

## D-204 — A light first week: fewer questions, nothing said twice, features shown when earned

**Why (owner).** The competitive review (`docs/COMPETITIVE_REVIEW_2026-12.md`) flagged that the app could feel heavy for 18–40 next to simple trackers. The owner: «حل المشكلة».

**What the audit found.** The home was already conditional (a part with no data is not drawn). The weight was elsewhere:
1. **First run asked up to 7 questions** (who, goal, payday, debt, dependents, focus, habit) before the user saw anything.
2. **The streak was said twice** on the home: «سجّلت 4 أيام على التوالي» above the quick bar and the big «4 أيام متتالية» on the stamps card.
3. **The challenge invite showed from day one**, before the user had any streak to compete with.

**What changed.**
- First run now asks only what changes the first screen: who you are, your goal, and how and when money comes in (2–4 questions, `FIRST_RUN_STEPS` in `quizFlow.ts`). The other answers start from safe defaults (15 % saving, emergency fund 1.5 months, no category limit) and are asked in «خطتي وإجاباتي», which keeps the full questionnaire.
- The streak shows once, on the stamps card.
- The challenge row appears once the user has reached a 3-day streak, or has joined a challenge. The record line already waited for a 3-day best.

**Tests.** Unit tests for the short path (at most 4 questions on every path; the full questionnaire unchanged), a flow test that a new user sees no challenge invite or record line, and the questionnaire flow updated to the short path and default plan. Full jest 928 passing; tsc and lint clean. Not seen on a phone.

## D-205 — Home cleanup: calmer header, 4-up shortcuts, compact streak, 56 pt bar (2026-12-11)

**Why.** The owner's review of the home (light and dark): the green header took too much height, «سجّل بلمسة» was a swiping row of large discs that clipped at the edge, the streak card was the biggest thing on the page, and the bar was tall. In light mode the white cards blended into the canvas.

**What changed.**
- **Header.** Smaller headline (40 instead of 44), tighter gaps, smaller eye button and links. The month pill on the green is now a quiet tint instead of a white slab. The labels and the money logic are unchanged: the big number is «المتبقي لك» (income + carried − spent), the line under it is the daily allowance, and net worth stays in its own card. Measured on web at 390 × 844: the first section now starts 34 pt higher (about 10 % of the header). It is not the 25–30 % the owner asked for.
- **Order.** Header, then net worth, then logging, then advice and attention, then the latest records, with the streak last. The streak is a companion, not the centrepiece.
- **Shortcuts.** The four most-used categories sit in a fixed grid of equal tiles with 40 pt discs. «كل الفئات» opens every category. With large system text the grid becomes 2 × 2, so labels never break inside a word (this replaces D-187's growing tiles). No category or function was removed.
- **Streak card.** One row holds the flame, the count, today's line and an «x/7» progress. Below it are seven 28 pt stamps carrying the weekday letter. The challenge is a one-line link. The card went from 363 to 216 pt.
- **Bar.** The capsule is 56 pt (was 64) with 20 pt icons. The `Nav` tokens in `theme.ts` set its height and offset, and the bottom padding scrolling pages need (`Nav.clearance(insets.bottom)` replaces a fixed 120).
- **Light canvas.** `#EFF3F2` (was `#F3F5F4`). White cards now stand 1.12:1 from it, up from 1.09:1. It stays on the brand hue, the tinted panel keeps 1.05:1, and muted text keeps 4.9:1. The dark theme is unchanged apart from the shared components.

**Not done.** The owner's suggested palette was not applied as given: `#F4F6F3` is almost the old canvas and would not fix the blending. The header could lose more height if the «ليش هذا الرقم؟ / ملخصك» links folded into the allowance line; that is left for the owner to decide.

**Tests.** The large-text test was rewritten for the grid (4 in a row at normal size, 2 × 2 at 1.8×). Full jest 928 passing; tsc and lint clean; web production export builds. Before/after shots in light and dark: `docs/screens/home-cleanup-light.jpg`, `home-cleanup-dark.jpg`. Checked on web only (it renders left-to-right), not on a phone.

## D-206 — The simplest home (2026-12-11)

**Why.** The owner: no net worth on Home, and the home should be simpler than any other money app, so the first impression is «easy, fast, simple».

**What the home is now.** The number («المتبقي لك» and what is available today), one-tap logging (four categories and «كل الفئات»), the one thing that needs attention (only if there is one), the latest records, and a small streak strip at the end.

**Removed from Home** (each still exists on its own page): net worth (the wealth page, from «المزيد»), the «for your situation» tip card (`Understood.tsx`, deleted; the plan the questionnaire builds is where advice lives), the «ملخصك» pill in the header (still in «المزيد», and «ليش هذا الرقم؟» stays under the number), the challenge row and the record line. The record line now sits at the top of the challenge page (`challenge.record`), and tapping the streak strip opens that page.

**Result.** At 390 × 844 the home scrolls 975 pt (was 1,508 before D-205). Net worth and the tip card were not shown a single time on a first screen any more.

**Not done / open.** The tip card's «not now» logic is gone with it; if a first-week guide is wanted again it should be one line inside the plan screen, not a Home card. Checked on web only (left-to-right), not on a phone. Full jest 928 passing; tsc and lint clean. Shots: `docs/screens/home-simplest.jpg`.

## D-207 — التسجيل التلقائي: صندوق «تنتظر تأكيدك» (يلغي جزئيًا D-160)

- رسالة البنك تُلصق في صفحة `/auto` أو تصل برابط `tharwati://auto?text=…` (اختصار آيفون). تُقرأ على الجوال بمحلّل قواعد ثابتة (`smsParse`، أُعيد من قبل D-160) بلا ذكاء اصطناعي ولا خادم.
- تصبح بطاقة بانتظار المراجعة؛ لا يُسجَّل شيء إلا بلمسة (فئة مقترحة أو اختيار من الأكثر استخدامًا)، أو «عدّل» يفتح التسجيل السريع، أو «تجاهل». التراجع متاح بعد الحفظ.
- لا يُحفظ نص الرسالة: فقط المبلغ والمحل وآخر 4 أرقام، ومعرّف مُجزّأ لمنع التكرار. الإيداعات لا تتحول لمصروف. العملة الأجنبية تُعرض ولا تُحوّل ولا تُحفظ تلقائيًا. الحد 50 بطاقة.
- صف «n تنتظر تأكيدك» في الرئيسية يظهر فقط عند وجود بطاقات. مدخل في «المزيد».
- حدود صريحة: الرابط/الاختصار يعمل في نسخة حقيقية فقط وليس Expo Go. صيغ البنوك العمانية غير مؤكدة إلا بالعينات الموجودة في الاختبارات. قراءة الإيصال بالصورة (OCR) مؤجلة لأنها تحتاج وحدة أصلية.
- لم يُجرَّب على جوال حقيقي؛ الاختبارات: 955 + اختبارات الصندوق والتدفق، tsc وlint نظيفان.

## D-208 — صفحة «الالتزامات» الموحّدة + مواد الإطلاق

- `/commitments` (من «المزيد»): أقساط الديون والفواتير/الاشتراكات المتعلَّمة خلال 30 يومًا، مجموعها ونسبته من دخل الشهر، مقسّمة «خلال 7 أيام» و«بعدها». تقرأ من `upcoming()` الموجودة، بلا تخزين جديد ولا حساب.
- زر «انسخ رابط الاختصار» في صفحة التسجيل التلقائي (يشارك `tharwati://auto?text=`).
- `docs/APP_STORE_LAUNCH.md`: وصف ومفاتيح وملاحظات المراجعة وملصق الخصوصية (مسودات، لم تُرسل). `docs/SURRAH_ENTRY_STRATEGY.md`: استراتيجية الدخول.
- ما لم يُبنَ عمدًا: المجموعات المشتركة (تحتاج خادمًا)، سقف على التسجيل.

## D-209 — رفع ما يمكن التحكم به: الالتزامات والمحلّل

- «الالتزامات»: قسم «متأخرة» (قسط مرّ يومه هذا الشهر بلا دفع، مع عدد أيام التأخير) وقسم «مدفوعة هذا الشهر».
- المحلّل: العملة تُؤخذ من العملة المجاورة لرقم المبلغ، لا من أول عملة تظهر. كانت رسالة «USD 12.00 … Avl Bal OMR XXXX» تُقرأ خطأ وتُسقط. صارت تُقرأ كمبلغ أجنبي معلَّم.
- اختبارات لأساليب لم تُرَ حقيقيًا (سحب نقدي، عربي، فواصل آلاف، إعلان، رمز تحقق): مكتوبة بأسلوب العينات الحقيقية، تحرس القواعد لا البنوك.
- لم يُنفَّذ: تعلّم الفئة من اختيارك السابق (يحتاج حقلًا في المتحكّم وهو بسقف 700 سطر؛ يتطلب تقسيمه أولًا).

## D-210 — نظام ألوان دلالي (يحلّ محلّ قرارات الزجاج D-072/D-088/D-101/D-166 للأسطح)

**القرار:** الهوية الخضراء والذهبية كما هي. الزجاج (Liquid Glass) في شريط التنقل السفلي فقط. كل بطاقة وورقة ومحتوى مالي **معتم**.
**السبب:** (1) أرقام المال لا تُعرض فوق خلفية شفافة تتغيّر؛ (2) الفصل بين البطاقة والخلفية كان 1.12:1، فصار الإطار الرفيع + اللون المعتم يفصل بوضوح؛ (3) البريق (`GlassSheen`) والتوهّج (`heroGlow`) زينة بلا معنى.
- **أُزيل:** `GLASS`/`glassOf`/`GlassSheen`/`HeroSheen`، توهّج الهيرو. `glassCard` صار معتمًا (tonal = primaryContainer؛ surface = surface + hairline).
- **رموز جديدة** (نفس الأسماء في الفاتح والداكن): `savings` (تيل)، `investment` (بنفسجي)، `balance` (رمادي مزرق هادئ) مع حاويات. `info` صار أزرق مستقلًا عن أخضر العلامة.
- **فصل الدلالات:** `cautionBar` من لون `warning` (لا ذهب الإنجاز)؛ `data[0]` أخضر خاص لا يساوي `income`.
- **الألوان الحرفية:** كلها خارج `theme.ts` نُقلت إلى `Fixed` (أبيض/ذهب العلامة/ستائر التعتيم/خلفية الهيرو الداكن). **استثناءات موثّقة:** `brandTone.ts`، `Flame.tsx` (لهب السلسلة، لونه ثابت عمدًا)، و`rgba(${TONE.rgb},a)` المشتق من نغمة العلامة في شريط التنقل.
- **اختبارات (`colorSystem.test.ts`):** AA 4.5:1 لكل حبر دلالي على السطح وحاويته؛ 3:1 لتعبئة الرسوم؛ لا لونان لمعنيين؛ تمييز 5 سلاسل مالية؛ 6 شرائح (5+أخرى) و7 سلاسل، وبمحاكاة عمى الألوان (deuteranopia/protanopia) بحد أدنى OKLab 0.05؛ سُلّم الأسطح؛ ولا ألوان حرفية خارج الاستثناءات.
- **تعديلات في الرتب:** رمادي الرتبة الخامسة أُغمق (فاتح `#4A514E`، داكن `#7D837F`) لأن الأخضر والرمادي يتقاربان لدى عمى الأحمر/الأخضر.
- **حدود معروفة:** لا فحص على جهاز حقيقي ولا RTL حقيقي (المعاينة LTR)؛ الرسوم لا تُفرَّق باللون وحده (تسمية ونسبة في كل شريحة)؛ شريط التنقل لم يُختبر تباينه على خلفيات متنوعة.

## D-211 — إضافة التصنيفات وتغيير أيقونة أي تصنيف

- المشكلة: زر «أضف تصنيف» كان مدفونًا في الإعدادات، والأيقونة تتغير للتصنيفات المخصصة فقط.
- الآن: زر «أضف تصنيف» في أول شريط التصنيفات في الإضافة السريعة وآخر قائمة التصنيفات في نموذج المصروف؛ وصف «التصنيفات» في صفحة «ملفك». يفتح `/categories?add=1` على المحرر مباشرة.
- أي تصنيف (حتى الجاهز) يغيّر أيقونته؛ الجاهز يحتفظ باسمه المترجم إن تُرك الاسم فارغًا. اللون يبقى بحسب مفتاح التصنيف.
- الأيقونة المقترحة «حلاقة وصالون» (مقص) موجودة في مكتبة الـ89 ضمن «العناية والأزياء».

## D-212 — تجربة «الرئيسية المفصّلة» (من تصميم المالك)

- خيار في الإعدادات «شكل الرئيسية: بسيطة / مفصّلة». البسيطة تبقى الافتراضية حتى يقرر المالك التثبيت.
- المفصّلة: هيرو أخضر (حلقة نسبة الميزانية بالذهبي، «المتبقي لك» كبير، محفظة وعملات مرسومة SVG بألوان العلامة)، بطاقة معتمة تحته (المتاح اليوم + «يكفيك حتى الراتب/نهاية الشهر: N يوم»)، ملخص الشهر (المصروفات، الدخل، المتوقع آخر الشهر)، فئات الإنفاق (حلقة + نسب مع أيقونة ولون)، آخر العمليات.
- اختلافات مقصودة عن الصورة: لا تبويب «المجموعات» (يحتاج خادمًا)؛ البطاقات معتمة بلا تدرّجات تحت الأرقام (D-210)؛ لا منحنيات صغيرة ولا نسب مقارنة بلا شهر سابق حقيقي؛ البلاطة الثالثة «المتوقع آخر الشهر» بدل تكرار رقم المتبقي؛ القلعة حُذفت لأنها ظهرت كبقعة.

## D-213 — «الرئيسية المفصّلة» مطابقة لتصميم المالك الثالث (ألوان وتصميم حرفيًا)

**القرار:** بطلب صريح من المالك («أريد الألوان والتصميم بالظبط حرفيًا»)، الرئيسية المفصّلة فقط تستخدم ألوان التصميم بدل قيود D-210. البسيطة وبقية الشاشات على D-210 كما هي. ما زالت خيارًا في الإعدادات (ملفك ← الإعدادات ← شكل الرئيسية ← مفصّلة).
- **الألوان:** `richColors(isDark)` في `theme.ts` (فاتح وداكن): تدرّج الهيرو الأخضر مع انحناءة فاتحة، حلقة خضراء متدرّجة، شارة ذهبية «المتبقي لك»، شارة خضراء للأيام، بلاطات ملوّنة (وردي/أخضر/كريمي) بتموّجات زخرفية، ألوان الحلقة الخمسة كما في الصورة، دوائر أيقونات نعناعية.
- **الهيكل:** شعار «ثروتي» + «إدارة أموالك .. بذكاء»، شارة تواريخ الدورة، جرس التنبيهات (عدد الرسائل المنتظرة، يفتح الأتمتة)؛ المحفظة، الرقم، «يكفيك حتى…: N يوم»، حلقة «من ميزانيتك» بنسبة بخانة عشرية؛ بطاقتا «إجمالي الثروة» و«المتاح اليوم» فوق حافة الهيرو؛ «ملخص الشهر» ثلاث بلاطات (صافي الادخار، الدخل، المصروفات) مع ↑/↓ نسبة؛ «فئات الإنفاق»؛ «آخر العمليات» مع «عرض الكل».
- **مقارنة المصروفات بالشهر الماضي:** تقارن بنفس الجزء المنقضي من الدورة (لا بالشهر كاملًا)، وتختفي إن لم يوجد شهر سابق حقيقي. «صافي الادخار» نسبة من الدخل.
- **استثناء موثّق:** شريحة البرتقالي في الحلقة (فاتح) 2.08:1 على الأبيض — اللون ليس الدليل الوحيد (كل شريحة لها صف بأيقونة واسم ونسبة). كل النصوص ≥ 4.5:1 ومختبرة في `colorSystem.test.ts`. حبر الدخل أُغمق قليلًا (`#127A49`) ليبلغ 4.5:1 على بلاطته.
- **اختلافات باقية عن الصورة:** المحفظة رسم متّجه لا صورة ثلاثية الأبعاد؛ شريط التنقل السفلي بقي كما هو (فيه «الميزانية»، و«+» دائرة مستقلة) لأنه مشترك مع كل الشاشات؛ لا تبويب «المجموعات». لا فحص على جهاز حقيقي ولا RTL حقيقي (المعاينة ويب).

## D-214 — منحنى حقيقي في بلاطات «ملخص الشهر» وصفحة رسم لكل بلاطة

**القرار:** بطلب المالك، التموّج تحت بلاطات المصروفات والدخل وصافي الادخار صار منحنى بيانات حقيقيًا (sparkline)، والضغط على البلاطة يفتح صفحة `/trend?kind=…`: الرسم كبير فوق، وتحته ثلاثة أرقام والبيانات.
- **البيانات** (`domain/series.ts`، مصدر واحد للبلاطة والصفحة في `trendData.ts`): «آخر 6 أشهر» من أول شهر فيه تسجيل (لا أصفار قبل بداية المستخدم)؛ و«هذا الشهر» يومًا بيوم (المصروفات تراكمية، وصافي الادخار = الدخل − ما صُرف حتى ذلك اليوم). الدخل شهري فقط لأن الدخل لا يُسجَّل بيوم. قبل شهرين من التسجيل يبدأ العرض بـ«هذا الشهر»، وعرض الأشهر يوضح أن الاتجاه يظهر بعد شهرين.
- **المنحنى:** مكعّب أحادي (Fritsch–Carlson) لا يرسم قمة أو قاعًا غير موجود في البيانات؛ مساحة الرسم الكبير تبدأ من الصفر؛ الزمن يمشي مع اتجاه القراءة (من اليمين لليسار بالعربي) مثل أعمدة الأسبوع.
- **الصفحة:** الرقم ونسبة التغيّر، مفتاح «آخر 6 أشهر / هذا الشهر»، رسم بالسحب أو اللمس مع فقاعة القيمة، ثم (متوسط/أعلى/أقل) أو (متوسط اليوم/أعلى يوم/أيام بلا صرف)، ثم: حسب الفئة (المصروفات)، مصادر الدخل (الدخل)، شهر بشهر (صافي الادخار). الشهر الجاري يُكتب «(حتى الآن)» عند مقارنته بأشهر كاملة. قارئ الشاشة: الرسم «adjustable» يتنقّل بين النقاط ويقرأ القيمة.
- **صغائر:** نسبة تغيّر 0.0% لا تُعرض بسهم. أيقونة الخنزير استُبدلت في كل مكان يختاره التطبيق (صافي الادخار، الاختبار، التعريف، المراجعة) بيد تحمل عملات؛ بقيت في مكتبة أيقونات التصنيفات كخيار للمستخدم فقط.
- **المظهر:** الفاتح هو الافتراضي (الداكن اختياري من الإعدادات)، والصور فاتحة فقط بطلب المالك.
- **حدود:** لا فحص على جهاز حقيقي؛ السحب على الرسم داخل صفحة تمرير لم يُجرَّب باللمس.

## D-215 — رسم صفحات الاتجاه بأسلوب تطبيقات التداول

**القرار:** بطلب المالك («مثل تطبيقات التداول»)، صفحة `/trend` صارت تُقرأ مثل صفحة سهم:
- **العنوان يتبع الإصبع:** اضغط مطوّلًا واسحب على الرسم: خط عمودي وتاريخ النقطة فوقه، والرقم الكبير والتغيّر تحته يصيران لتلك النقطة (مع نقرة اهتزاز لكل نقطة)، وما بعد الإصبع يخفت. ترفع إصبعك فيرجع لـ«الآن». قارئ الشاشة يتنقّل بين النقاط بنفس السلوك.
- **الرسم:** بلا شبكة، بعرض البطاقة كاملًا، مدى البيانات (لا يبدأ من الصفر) مع هامش، خط ناعم أحادي (لا قمم وهمية) وتعبئة تتلاشى. آخر نقطة «تتنفس» (تتوقف مع تقليل الحركة). أعلى وأقل نقطة مكتوبتان على الرسم. خط منقّط مرجعي: «المتوسط» في الأشهر والأسابيع، و«وتيرة الشهر الماضي» في عرض الشهر (مصروف الشهر الماضي موزّعًا على أيام الدورة).
- **أزرار الفترة تحت الرسم:** الشهر (تراكمي يومًا بيوم) · 3 أشهر (مجموع كل أسبوع، 13 أسبوعًا من السجل المحمّل) · 6 أشهر. صافي الادخار: الشهر و6 أشهر. الدخل: 6 أشهر فقط (يُسجَّل شهريًا).
- **الألوان:** خط كل رقم بلونه من التصميم (أحمر المصروفات، أخضر الدخل، ذهبي الادخار)؛ نص التغيّر أخضر للخبر الجيد وأحمر للسيئ (زيادة المصروف سيئة، زيادة الدخل جيدة).
- **الإحصاءات:** جدول بعمودين: المتوسط، الأعلى، الأقل، بداية الفترة؛ أو في الشهر: متوسط اليوم، أعلى يوم، أيام بلا صرف، أيام الفترة.
- **المنحنى الصغير في البلاطات:** خط أنحف، خط منقّط خافت عند نقطة البداية، ونقطة النهاية بهالة.
- **حدود:** السحب جُرّب بالماوس في معاينة الويب فقط، لا بلمس جهاز حقيقي؛ داخل صفحة قابلة للتمرير قد يحتاج الضغط المطوّل قبل السحب.

## D-216 — باقي الشاشات بأسلوب تطبيقات التداول، وإصلاح نقطة الرسم النابضة

**القرار:** بطلب المالك («جرب على شاشات التطبيق الباقية: فخامة، مستوحاة من تطبيقات التداول، وضوح، راحة بصرية، ألوان مدروسة»)، صار لكل التبويبات نفس اللغة البصرية لصفحة `/trend` والرئيسية المفصّلة:
- **قطع مشتركة جديدة** في `src/ui/premium.tsx`: `Panel` (بطاقة الرئيسية المفصّلة: زوايا 24، خط رفيع مخضرّ، ظل ناعم)، `Ticker` (الرقم الكبير 36 بأرقام متساوية العرض مع أيقونته)، `Pill` و`Delta` (▲/▼ والنسبة في كبسولة: أخضر للخبر الجيد وأحمر لغيره، أيًّا كان اتجاه الرقم؛ أزواج الحبر على الخلفية فُحصت AA في D-213)، `WatchRow` (صف «قائمة مراقبة»: شارة نعناعية، الاسم وسطر تحته، الرقم في الطرف الآخر).
- **العمليات:** المصروف الكبير مع تغيّره عن نفس الفترة من الشهر الماضي، ومنحنى صرف الشهر تحته، وتوزيع التصنيفات؛ البطاقة كلها تفتح `/trend`. صفوف الأيام على نفس البطاقة.
- **الميزانيات:** «المتبقي من ميزانيتك» كبيرًا مع نسبة المستخدم وشريطه؛ كل حد صف فيه المتبقي (أو «فوق الحد» بالأحمر)، «صرفت من»، كبسولة النسبة وشريط رفيع: أخضر تحت 80٪، ذهبي من 80٪، أحمر فوق الحد. توقّع الوتيرة باقٍ تحته.
- **حساباتك:** الصافي كبيرًا، والحسابات صفوف مراقبة بأيقونة نوعها وحصة كل حساب؛ «إخفاء» صار رابطًا صغيرًا في سطر النوع بدل سطر كامل.
- **الثروة:** الصافي كبيرًا مع تغيّره، و«ما تملكه / ما عليك» بلاطتان ملوّنتان وشريط نسبة بينهما؛ الأصول صفوف مراقبة.
- **التحليلات:** الرقم بنفس شكل `Ticker`، وكبسولات المقارنة صارت خضراء/حمراء بدل الرمادي.
- **ملفك:** أيقونات القائمة في شارات نعناعية.
- **كل `Card` في التطبيق** أخذت شكل البطاقة نفسه (زوايا 24، خط مخضرّ، عنوان عريض) فتتبعها الأهداف والملخص والنماذج تلقائيًا.
- `trendData` انتقل من `features/home/rich` إلى `src/ui/trendData.ts` لأن الميزات لا تستورد بعضها (اختبار البنية).

**إصلاح:** النقطة النابضة في آخر رسم `/trend` (D-215) كانت تحرّك نصف قطر دائرة SVG بمحرك JS في حلقة لا تنتهي؛ على أندرويد هذا معروف أنه يرمي خطأ في كل إطار («Error while updating property 'r'»)، ومعاينة الويب لا تُظهره. صارت النبضة `Animated.View` عادية تكبر وتخفت (scale + opacity) على المحرك الأصلي.

**حدود:** لم يُجرَّب شيء على هاتف حقيقي. المالك أبلغ عن «أخطاء كثيرة جدًا» دون لقطة؛ النقطة النابضة هي السبب الأرجح لكن غير مؤكد. الحزمة تُبنى لأندرويد بلا أخطاء، ومعاينة الويب بلا أخطاء في الـconsole.

![D-216](docs/screens/d216-premium-tabs.png)

## D-217 — نظام تصميم واحد للشاشات الست (إعادة ترتيب هادئة)

**الطلب:** موجّه «GLOBAL FINTECH DESIGN EVOLUTION» (العمليات، الميزانيات، الحسابات، الثروة، التحليلات، ملفك)، ثم ملاحظة المالك على الشكل الحالي: «مزدحم، غير منظم، غير متناسق، تصميم غير موحد، مشتت العين».

**الترتيب:** تدقيق أولًا (`docs/design/D217_AUDIT.md`، 14 عدم تناسق)، ثم الرموز والمكوّنات، ثم الشاشات.

**الرموز:** `Fin` في `ui/theme.ts` (زاوية 20، حشوة 16، فاصل 12، شارة 40 بزاوية 12، الرقم الكبير 34، خط الرسم 2.25) و`finColors` (دخل/مصروف/تنبيه/محايد من نفس أزواج `richColors` المفحوصة لـAA).

**المكوّنات المشتركة:** `Panel` مسطّحة بخط رفيع بلا ظل؛ `SectionLabel` (عنوان المجموعة خارج البطاقة مع رابط اختياري)؛ `MetricTile` على نفس البطاقة البيضاء — اللون على الرقم فقط؛ `RangeTabs` (الشهر / 3 أشهر / 6 أشهر) بنفس الشكل في صفحة الاتجاه والتحليلات؛ محور قيم خفيف للرسم (`axisTicks` + `formatAxis`) بتسميات على رقعة بلون البطاقة.

**التهدئة (بعد ملاحظة المالك):**
- رأس واحد بلا شريط أخضر: عنوان كبير بلون الفحم، يصغر ليبقى سطرًا واحدًا على الجوال.
- لا دوائر ملوّنة بجانب الأرقام الكبيرة، ولا مربعات ملوّنة خلف الأرقام الصغيرة.
- لا «حبّات» نسب على كل صف: الشريط يحمل الحالة، وسطر رمادي واحد يكمّله.
- مبالغ صفوف العمليات بالفحم لا بالأحمر؛ الأحمر للتنبيه فقط.
- تنبيه «بهذي الوتيرة تخلص…» علامة كهرمانية صغيرة وجملة هادئة.
- أزرار «إخفاء» و«حذف» في الحسابات خلف زر «تعديل» واحد.
- شريط التصنيفات خرج من بطاقة العمليات؛ مكانه التحليلات.

**ما أُضيف من بيانات موجودة فقط:** الميزانيات: المتوقع آخر الشهر + المسموح يوميًا + مدفوعات قادمة (`monthEndForecast`، `safeToSpend`، `upcoming`). الحسابات: ما تملكه / ما عليك بمجموعتين. الثروة: رسم صافي الثروة من الرقم الشهري المحفوظ فعلًا (D-179) — لا يُملأ للخلف ولا يُتوقَّع؛ بأقل من شهرين يقول متى يظهر. التحليلات: «اتجاه الصرف» بنطاقات زمنية ومفتاح للخط والمتوسط. ملفك: أربع مجموعات (أموالك، الأدوات، الخصوصية والأمان، التخصيص) مع مفتاحي إخفاء المبالغ وقفل التطبيق في مكانهما — القفل يتحقق من الجهاز أولًا كما في الإعدادات (`useLockToggle` مشترك).

**لم يتغير:** أي حساب مالي، أي وظيفة، البيانات المحلية، الوجهات الخمس في الشريط. اسم التبويب في الإنجليزية صار «Accounts» ليتسع.

**التحقق:** tsc نظيف، lint 0، jest 79 ملف / 1007 اختبار (4 جديدة لـD-217)، حزمة أندرويد تُبنى. لقطات ويب فاتح وداكن وإنجليزي راجعتها. **لم يُجرَّب على هاتف حقيقي.**

![D-217](docs/screens/d217-fintech-system.png)

## D-218 — صقل الواجهة (نسخة أنضج من نفسها)

**الطلب:** «THARWATI — PREMIUM FINTECH UI/UX REFINEMENT»، مع مراجعة الشاشات الست جنبًا إلى جنب وتحديد الفروقات (`docs/design/D218_REFINEMENT.md`: 16 فرقًا، 7 قرارات)، ثم المكوّنات المشتركة، ثم الشاشات. ثم طلب المالك دونات بشكل Arc.

**المكوّنات المشتركة:**
- `Amount` (`ui/amount.tsx`): كل المبالغ بأربعة أحجام ثابتة (34/22/16/14) بخط عريض وأرقام متناسقة؛ الرمز أصغر ومفصول بمسافة رفيعة؛ الكسور تصغر في الرقم الرئيسي فقط. النص نفسه الذي يخرجه `money()` فلا يتغير ترتيب الرقم والرمز.
- `Panel` بأنواع: hero / plain / list / chart. `StatusTag` و`AlertCard` للحالات (الحالة بنص وأيقونة، لا باللون وحده). صفوف القوائم بارتفاع ثابت 64.
- `Donut` بشكل Arc: حلقة سميكة بقطع مستديرة الأطراف وفراغات بينها، إضاءة خفيفة كالأنبوب، والقطعة الصغيرة جدًا تصير حبّة؛ النِّسب الحقيقية تبقى في الوسيلة وقارئ الشاشة. لوحة ألوان واحدة مع دونات الرئيسية.
- زر + في الشريط أخضر ممتلئ.

**الشاشات:** العمليات: تبويب اليوم/الأسبوع/الشهر (للشهر الحالي) ومفتاح التصفية داخل شريط البحث وعلامة «غير معتاد». الميزانيات: المتبقي رقمًا رئيسيًا، ثلاثة أرقام (الميزانية/المصروف/المتبقي)، علامة «مضى كذا من الشهر» على الشريط (حقيقة لا توقع)، عدّاد القريب/المتجاوز، وشارة على الصف فقط عند ≥80%؛ الأحوج يظهر أولًا. الحسابات: عين واحدة لإخفاء كل الأرصدة، ما تملكه/ما عليك داخل بطاقة الإجمالي بشريط نسبة. الثروة: الصافي السالب بلونه العادي (حقيقة لا خطأ) مع شرح المعادلة، الرسم داخل البطاقة الرئيسية مع نطاق 3/6/12/الكل من الأشهر المحفوظة فعلًا فقط، وعين الإخفاء. التحليلات: دونات Arc بحجم أكبر. ملفك: صفوف بارتفاع واحد وتلميحات للقارئ فقط، صف نسخة احتياطية، ومفتاح المظهر مباشرة.

**لم يتغير:** أي حساب مالي أو وظيفة أو بيانات؛ لا وظائف تداول؛ لا صور زخرفية.

**التحقق:** tsc نظيف، lint 0، jest 79 ملف / 1007 اختبار (تعديل 2 تأكيدات لتقرأ نص `Amount` المقسّم)، لقطات ويب فاتح وداكن وإنجليزي. **لم يُجرَّب على هاتف حقيقي.** لم أنقل مخطط التدفق النقدي خارج «كل التحليلات» ولم أوحّد بطاقتَي أصول/التزامات الثروة بعد.

![D-218](docs/screens/d218-before-after.png)

**D-218 (أيقونات):** على أطلس الأيقونات المرفق: العمليات = أسهم التحويل، الميزانية = الدائرة المقسومة، الحسابات = المحفظة، ملفك = ثلاث نقاط، التصفية = القمع، والتحويل بين الحسابات = أسهم التحويل. أضفت `swap` و`more` و`filter` إلى `scripts/gen-icons.py`. القائمة الطويلة على + أخذت نفس أيقونتَي الميزانية والحساب. لم يتغير أي سلوك.

**D-219 (شريط التبويبات):** بعد مقارنة المالك بشريط تطبيقات محلية ناشئة (أيقونات مصمتة وكبيرة الحضور)، صارت أيقونات الشريط **مصمتة** (`weight="solid"`) في الحالتين؛ النشطة تتميز باللون والخلفية. الرسم المصمت (`x`) في `iconPaths.ts` للتبويبات فقط ليبقى الملف صغيرًا؛ أي أيقونة بلا رسم مصمت (مثل ⇄ والنقاط) تبقى خطية.

**D-220 (المعيار العالمي للشريط):** طلب المالك «ستاندرد عالمي». المعيار في Apple HIG (SF Symbols) وMaterial 3: التبويب **النشط أيقونة مصمتة** بلون العلامة وخلفية خفيفة، و**غير النشط أيقونة خطية** محايدة. هذا يستبدل D-219 (الكل مصمت). أيقونتا ⇄ والنقاط بلا نسخة مصمتة فتبقيان خطيتين في الحالتين، واللون والخلفية يميزان النشط.

**D-220 (ملفك):** أيقونة تبويب «ملفك» صارت أيقونة الشخص (Profile في الأطلس، Phosphor `User`) بدل النقاط الثلاث؛ مصمتة عند الفتح وخطية غير ذلك.

**D-221 (زجاج كامل على خلفية نظيفة):** طلب المالك «عزز المظهر الزجاجي أقصى درجة… مستقبلي أكثر» ثم «لا اريد ألوان متباينة بالخلف… نظيف، smooth». يستبدل هذا قرار D-210 الذي جعل البطاقات معتمة. صار التصميم:
- **البطاقات ألواح زجاجية شفافة** (`glassCard`): حافة رفيعة وخط علوي أفتح.
- **الخلفية غسلة ناعمة واحدة بلون العلامة الأخضر** (`Aurora`)، بلا ألوان أخرى.
- **شريط التبويبات زجاجي:** Liquid Glass حيث يتوفر، وإلا BlurView مع طبقة شفافة.
- **زر + يبقى أخضر مصمتًا.**
- **عند تفعيل «تقليل الشفافية» في الهاتف** تعود البطاقات والشريط معتمة وتختفي الخلفية الملونة.
- **التباين:** `__tests__/glass.test.tsx` يتحقق أن كل لون نص ≥ 4.5:1 على اللوح فوق أقوى نقطة في الخلفية، في الفاتح والداكن.

**D-222 (تهدئة الألوان والزحمة):** انطباع المالك كمستخدم جديد: «مزدحم، مشتت، ألوان غير مدروسة، صعب الاستخدام». هذه أول تمريرة:
- **لون واحد:** الأخضر للعلامة والرسوم، والرمادي للباقي. الأحمر للدَّين وتجاوز الحد فقط، والكهرماني لـ«قريب من الحد» فقط.
- **الحلقة (الدونات):** درجات أخضر ورمادي بدل خمسة ألوان.
- **منحنى الصرف ورسوم التحليلات:** أخضر. أعمدة المصروف رمادية.
- **شريط ما تملك وما عليك:** أخضر ورمادي بدل الأخضر والأحمر.
- **الرئيسية المفصّلة:**
  - حُذفت رسمة المحفظة والعملات، والسطر التعريفي، والشارة الذهبية.
  - بلاطات «ملخص الشهر» صارت محايدة بلا خلفيات وردية وكريمية، وبلا منحنيات زخرفية.
  - بطاقاتها صارت زجاجًا مثل باقي الشاشات.
- **فقرات الشرح:** حُذفت من شاشتي الحسابات والثروة. التعريف باقٍ لقارئ الشاشة.

## D-223 — تنفيذ «Master Engineering Prompt» (الدفعة الأولى)
**التدقيق:** `docs/MASTER_AUDIT_2026-12.md`.

**المنفّذ في هذه الدفعة:**
1. **صافي الثروة واحد في كل الشاشات** (خطأ رقمي حقيقي).
   - المعادلة: (الأصول + أرصدة الحسابات الموجبة) − (الديون + المستحق على الحسابات).
   - شاشة «الثروة» كانت تتجاهل الحسابات، والرئيسية تضيفها. مثال: 21.600 في مكان و−1,800 في الآخر.
   - تحت كل جانب يظهر الجزء الذي في الحسابات.
   - لم تتغير أي بيانات مخزنة. تاريخ الثروة يسجّل الرقم الكامل من هذا الشهر فقط.
2. **ألوان الهوية من الطلب:**
   - Primary `#087A5A`، Soft `#DFF3EA`، خلفية فاتحة `#F5F7F6`، سطح داكن `#172923`.
   - الذهبي فُتّح ليبقى التباين ≥ 4.5 للنص و≥ 3 للخطوط.
3. **التنقل:** الرئيسية · العمليات · **+ في المنتصف** · الميزانية · التحليلات.
   - «ملفك» يُفتح من زر الشخص أعلى الرئيسية.
   - «الحسابات» من الرئيسية ومن «ملفك».
4. **الرئيسية لوحة قيادة** (صارت الافتراضية)، بهذا الترتيب:
   - صافي الثروة وطرفاه.
   - المال في الحسابات.
   - المتبقي لك والأيام.
   - ملخص الشهر.
   - الحسابات.
   - الفئات.
   - آخر العمليات.
   - تنبيه واحد.
   
   «الرئيسية البسيطة» باقية خيارًا في الإعدادات مع كل اختباراتها: الاختصارات، شريط الأيام، الفواتير بلمسة.
5. **تصفية العمليات بالحساب:** الصف بلا حساب يتبع الحساب الافتراضي، بنفس قاعدة الأرصدة.

**مؤجل بقرار:**
- **رمز الريال العماني الرسمي:** يحتاج ملف SVG الرسمي من المالك.
- **نوع «استرداد»:** يحتاج هجرة مخطط.
- **قائمة عمليات موحّدة** (دخل/مصروف/تحويل).
- **تقسيم `appController`.**

![D-223](docs/screens/d223-master.png)

## D-224 — Final design refinement (2026-12-13)

Refine, not redesign. Every change fixes a real reading problem found by comparing screenshots in light, dark, Arabic and English.

- **Two "remaining" figures, one name (root cause).** Home's card «المتبقي لك» (income − spending) and Budgets' «المتبقي من ميزانيتك» looked like one figure. The home card is now «المتبقي هذا الشهر» with «باقي N يوماً» and opens «ليش هذا الرقم؟» rather than Budgets. Both mini cards always have a second line, so they are the same height. The accounts card says how many accounts it covers.
- **The Budgets outlook mixed in income (logic fix).** With limits set, the screen showed «تقدر تصرفه يوميًا 100.786» from income next to a remaining budget of 28.950. A new domain function `budgetPace(limit, spent, today)` gives:
  - the daily allowance from the budget: what is left of it ÷ days left, today included, never below zero;
  - the month-end projection for budgeted spending, compared against the budget and shown red when it goes over.

  Without limits, the old income-based tiles stay.
- **Month summary:** tiles now read in the order of the sum: income, then spending, then saved. «82.4% من دخلك» is a ratio, so it has no arrow and uses the brand colour, not an amber warning.
- **Category donut:** the centre caption is now «المجموع», which is no longer cut off. Category rows are full width under the ring, with the amount and the share, so names are no longer cut off.
- **Wealth:** removed «النظرة القادمة», a copy of the spending forecasts. Spending outlook lives on Budgets and Insights.
- **Hero equation:** "what you own" and "what you owe" now wrap as whole halves (the English version broke mid-phrase).

## D-225 — Final product completion (2026-12-13)

Full report: `docs/COMPLETION_REPORT_D225.md`. Figure definitions: `docs/FIGURES.md`.

- **Refunds as a real type (schema v5).**
  - Adds `expenses.kind` ('expense'|'refund') and `expenses.refund_of`.
  - Amounts stay positive on disk; every SUM uses `SIGNED_EXPENSE()`.
  - A refund is capped at what is left to refund, goes back to the original account and category, and is never income.
  - Deleting the original keeps the refund (unlinked).
- **One history.** Activity lists income, expenses, refunds and transfers together (`domain/transactions.ts`), with a type filter added to the existing ones. Transfers are neither income nor spending.
- **Insights month report.** Income vs spending with the savings rate (none without income), categories vs the same days of last month, and budget performance. Only from records.
- **One "near the limit" rule.** `NEAR_AT` = 80%, shared by Budgets and Insights.
- **Home vs Budgets "remaining".** Two questions with two definitions, both correct (`docs/FIGURES.md`, reconciliation tests).
- **Controller split.** The state shape and month loading moved out of `appController` (699 → 487 lines).
- **Signed amounts** go through `money(x, true)`, so the sign stays with the number in Arabic text.
- **Three figures side by side** cut off money in English («800.0…»), so the report uses full-width rows. Money is never truncated.
- **Follow-up (same day):**
  - Transfers can be edited and deleted (with Undo) on their own screen, opened from Activity and from Accounts.
  - A refund with no matching expense can be started from the + menu, or from a new expense with «هذا مبلغ رجع لي».
- **Open:**
  - the official OMR SVG (needs the owner);
  - real-device QA.

## D-226 — Raise every scoring criterion (2026-12-14)
Against the owner's comparison with two other apps (Tharwati 80, Fulus 70, Surra 51), each criterion was lifted with something real, not with wording:
- **Today first.** A «تقدر تصرف اليوم» card on Home (rich and simple) shows the safe daily amount large, what was spent today, and a link to how it is worked out.
- **Weekly limit** (`domain/weekPlan.ts`).
  - The week ends on the last day of the country's weekend (Saturday in the Gulf).
  - Left this week = safe daily amount × days to the week's end, today included, never past the cycle's end.
  - The week's limit = left + spent since the week began. Refunds lower spending.
- **«أكمل الإعداد · N من 4».** Four steps: income, first expense, one budget limit, one account. Each step links to its screen; the card is gone once all four are done, and can be hidden for the month.
- **Budget amount check** (`budgetSanity`). A limit above the month's whole income, or (without income) 100,000 units or more, is asked about before saving. The app never refuses.
- **Quick stats on Insights.** Number of purchases (refunds not counted), daily average (net ÷ days so far) and the biggest expense with its category. Full-width rows, so amounts are never cut.
- **No duplicate on Home.** The hero's second card (when there are no accounts) now shows the month's spending and its daily average instead of repeating today's amount.
- **Tests.** `weekPlan.test.ts` (8) and `todayWeek.test.tsx` (5), on the real routes.
- **Visual hierarchy (owner's note, same day).** One number per level, so nothing competes with the headline:
  1. the hero headline (34 bold) is the only big number;
  2. «تقدر تصرف اليوم» is second (26 bold);
  3. the week is a single quiet block: one line with what is left, a thin bar, and «صرفت X من Y»;
  4. the setup card comes after it and shows only the next step with a thin bar, not four rows.
  - With nothing owned recorded, the headline already shows what is left this month, so the card beside it shows the month's income instead of the same figure again.
- **Open:** real-device QA (nothing here was tried on a phone).

## D-227 — Engineering upgrades inside the current stack (2026-12-14)
The owner asked for "advanced languages and technologies". The stack is already current: TypeScript 6, React 19 with the React Compiler, React Native 0.88 on the New Architecture, Expo SDK 58, Reanimated 4 worklets, expo-sqlite. Rewriting in another language would add risk and no benefit. Instead, four measured upgrades:
- **Selector cache per state.**
  - The state is immutable, so every selector result is kept in a `WeakMap` keyed by the state object (`memoState` in `state/selectors.ts`).
  - Benchmark (`selectorsMemo.test.ts`, 5,000 records, one Home render's reads): **86 ms → 13 ms**.
  - In development, cached results are frozen, so changing a shared result in place throws at once. Grep found no such change; all 1104 tests pass.
- **SQLite WAL** (`journal_mode = WAL`, `synchronous = NORMAL`), as the expo-sqlite guidance recommends. Backups export rows, not the `.db` file, so the WAL side file is never left out of a copy.
- **Property tests with fast-check** (`fcProperties.test.ts`):
  - 7 rules, 2,000 generated cases each, with shrinking to the smallest failing input;
  - covered: amount round trips (Western and Arabic-Indic digits, 6 currencies), display = stored value with the right sign, the safe daily amount never promising more than is left, every week-plan rule, quick stats, and that the budget check is monotonic;
  - this sits alongside the seeded property tests of D-103.
- **Stricter TypeScript:** `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`. 7 dead variables were removed.
  - Not turned on: `noUncheckedIndexedAccess` (435 sites) and `exactOptionalPropertyTypes` (89). Each would be a large separate change.
- **Not verified:** real-device speed. The benchmark ran in Node, not on a phone.

## D-228 — Home polish: every figure labelled, every sum checked

Refinement of the Home screen only. Identity, cards, order and navigation are unchanged.

1. **Empty area at the end (investigated, no app change).** It came from the screenshot: the 2700 pt viewport was taller than the 2160 pt content. On a real 390×844 screen the scroll ends with the last card 16 pt above the bottom. The ScrollView has no `flexGrow`, and its bottom padding is `Nav.clearance(inset)`, so the floating bar never covers a card. A test (`homePolish.test.tsx`) checks this.
2. **Daily card (verified defect fixed).** The big figure was `safeToSpend().perDayMinor`, which already has today's spending taken off and spread over the remaining days. It was shown next to «صرفت اليوم» as if it were the day's limit.
   - New selector: `todayAllowance` (`allowance` = the day's limit before today's spending; `spentToday`; `remaining` = allowance − spentToday; `monthSpent`).
   - The card shows:
     - «باقي لك اليوم» as the big figure, or «زدت على حد اليوم بـ» in red when over;
     - three labelled tiles: «حد اليوم», «صرفت اليوم», «صرفت هالشهر»;
     - the week line: «صرفت X من حد الأسبوع Y».
   - `weekPlan` now takes the allowance. limit = allowance × days + spent earlier this week; left = max(0, limit − spent). This keeps the week limit from shifting while the day goes on.
   - Ask «كم أقدر أصرف اليوم؟» uses the same figures, so today's spending is not taken off twice.
3. **Monthly summary.**
   - The order stays Income → Expenses → Net saved. Net = income − expenses; transfers are not part of either (tested both with and without a transfer).
   - The change line is coloured by what it means: spending down = green, income down = red. Before, a fall in spending showed in red.
   - A month in deficit shows its minus instead of 0, with «صرفت أكثر من دخلك».
   - Every tile keeps two lines («لا مقارنة بعد» when there is nothing to compare with).
4. **Categories.**
   - One list feeds the ring, the rows and the screen-reader label (which now includes the total).
   - Shares use the largest remainder (`sharesTenths`) and always add up to 100.0%. The old floor gave 99.8%.
   - The ring is flat (`Donut flat`): no tube light and no round caps, so each slice shows the same colour as its dot, at its true share.
   - Amounts sit in one column; long names wrap instead of being cut off.
5. **Accounts.**
   - An owed balance (card) shows a red figure with «عليك» under it and a rose icon circle.
   - Icon circles are 44 like the recent operations.
   - The card is counted once in net worth (`netWorth` test).
6. **Loan.** The attention card for an instalment shows the loan's name, «المتبقي من القرض», «القسط الجاي» and «موعده». Each comes from the saved loan, and a figure that doesn't exist is not shown.
7. **Tests:** `homePolish.test.tsx` (9), plus updates to `weekPlan`, `fcProperties`, `todayWeek` and `ask`. 89 suites / 1113 tests pass. tsc and lint are clean, and the Android export succeeded.
8. **Before and after:** `docs/screens/d228/` (ar light, ar dark, en; 3×; height = the content's height).

## D-229 — Release gate (honest status)
The final-release directive was run as an audit with targeted fixes. Result: `docs/RELEASE_GATE_D229.md`, status **NOT READY** (unverified: real devices, legal review, OMR sign provenance, encrypted backup).
- Added `integrity.test.ts` (migration chain v1→v5 with data, atomic rollback, refund cap, transfers excluded, 3-decimal/leap-day/month-boundary).
- A plain-text backup warning was added to Settings.
- Considered and reverted: blocking deletion of a purchase that has refunds. D-225 deliberately keeps the refund as money that came back (tested in `refunds.test.ts`); it is an open owner decision, not a defect.

## D-230 — Official Omani Rial symbol (product-owner decision, approved)
The new official symbol is mandatory and replaces the unofficial redrawn font. Source: Central Bank of Oman, https://cbo.gov.om/omrsymbol (svg.zip, guideline V6.0). Details, checksums and the rule table: `expo-app/assets/omr/README.md`.
1. **Asset.** The official SVG is kept unmodified in `assets/omr/`. `scripts/gen-omr-paths.js` copies its Medium / Light / Bold paths verbatim into `src/ui/omr/omrPaths.ts` (exact bounding box as viewBox). No redrawing.
2. **Component.** `OmaniRialSign` (react-native-svg): height = 0.72 × font size (digit height), width from the official ratio, fill = the text colour from the palette, never mirrored. `T` / `Amount` / form suffixes draw it wherever the money string holds U+20C4. U+20C4 is only an internal placeholder; platform fonts do not have a glyph for it, so it is never drawn as text.
3. **Position.** Always visually left of the figure in both languages: Arabic `figure NBSP symbol` (RTL puts it on the left), English `symbol NBSP figure`. On the web a nowrap span keeps figure and symbol on one line.
4. **Unchanged.** Amounts, OMR 3-decimal precision, stored integers and the code «OMR». CSV uses «OMR»; notifications and share texts carry no amounts; screen readers say «ريال عماني». «ر.ع.» stays only as the user's opt-in "classic" choice in Settings (default is the new symbol).
5. **Removed.** `CurrencyOMR-Regular.ttf`, its build scripts and its font loading (no references left; a test checks it). SAR and AED fonts are unchanged.
6. **Tests.** `omrSymbol.test.tsx` (17): geometry byte-identical to the official file, ratio, theme and direction consistency, placement, 3-decimals, no leftover references; `ui.test.tsx` updated.
7. **Visual check.** Web render (Chromium), Arabic light/dark and English, compared with the CBO's PNG: `docs/screens/d230/`. **Not verified:** real iOS and Android devices (none here); only the web render and the Android bundle export were checked.
8. **Open.** Terms of use of the symbol for commercial distribution are not stated on the CBO page; the owner should confirm with the CBO.

## D-231 — Premium glass design system
One system instead of per-screen transparency. Details: `docs/GLASS_DESIGN_SYSTEM.md`.
1. **Tokens.** `ui/glass/tokens.ts` holds opacity, blur, shadow and radius per level; colours stay in `theme.ts` (`glassTokens`). Cards, inputs, buttons and chips are translucent without a blur layer; only hero, stat, header, bar and modal blur.
2. **Components.** `GlassSurface/Card/Header/Navigation/BottomBar/FloatingActionButton/StatCard/Button/Input/Modal`. `Card`, `Panel`, `MetricTile`, `Field`, outlined `Button`, `Fab`, `StackHero`, the tab bar and the date sheet now use them; `expo-blur` is imported only inside `ui/glass`.
3. **Readability.** Light hero/stat panes were raised to .74 so body and muted text pass AA even over the dark hero band. Figures and the OMR symbol are never on their own blur layer.
4. **Fallbacks.** Reduce transparency → solid surface. Android → opaque frost except the bar's blur.
5. **Tests.** `glassSystem.test.tsx` (30). Full suite: 92 suites / 1166 tests pass; tsc and lint clean; Android export bundled (1613 modules).
6. **Not verified:** real devices (Android blur, Liquid Glass, list scroll speed). Visual check is the web render only: `docs/screens/d231-glass/`.

## D-232 — Customize home (how much the home shows)
Owner request: reduce detail and control how much information the home carries.
1. **Where.** Settings → «تخصيص الرئيسية» (`/customize-home`, `features/settings/CustomizeHomeScreen.tsx`).
2. **What.** A detail level (minimal / balanced / full, «custom» once tuned by hand), one switch per section the chosen home style draws (rich: hero cards, today, setup, month summary, accounts, categories, latest, attention; simple: today, setup, quick add, attention, latest, week), «less detail» (drops the small lines under figures: month tiles' change and caption, the hero's assets/debts line and its cards' captions) and «restore default».
3. **Default unchanged.** No section hidden, not compact: existing users see exactly what they saw. Stored as one JSON setting (`home_layout`, device only); damaged data falls back to the full home.
4. **Safe by design.** No preset hides «what needs your attention». Figures come from the same selectors; hiding a section only skips drawing it. Two quick taps on different switches both land (functional update in `AppController.setHomeLayout`).
5. **Tests.** `homeLayout.test.ts` (6), three flow tests in `screensFlows.test.tsx`, a restart test in `appController.test.ts`. Full suite: 93 suites / 1176 tests; tsc, lint clean.
6. **Not verified:** real devices (web render only): `docs/screens/d232/`. Offered later: reorder sections.

## D-233 — The biggest figure is what is left in the accounts
Owner request: the headline must be what is left with him (e.g. salary lands → ~130.7, after logging today's spending → 63.203), not net worth.
1. **Headline** (`RichHero`): the money in the accounts («المتبقي في حساباتك», `netBalance`) once any account exists; with no accounts, what is left of this month's income («المتبقي لك») as before. Tap → Accounts / Why.
2. **Net worth** is now a card beside «المتبقي هذا الشهر» (same figure as the Wealth screen; shows what is owed under it). The assets/debts line under the headline is gone.
3. Nothing else changes: same selectors, same 3-decimal OMR figures. Test updated (`rich.inAccounts`, `rich.netWorth`).
4. **Open:** with several accounts the headline is their total (savings included). A «spendable accounts only» choice would need a per-account flag — ask the owner if wanted.
5. Web render only: `docs/screens/d233/`; not verified on a device.

## D-234 — A calm home by default (the key numbers, not a cockpit)
Owner feedback: the home shows too many figures; only the most important ones.
1. **Default layout** (`BALANCED_HOME`, `domain/homeLayout.ts`): the headline («المتبقي في حساباتك»), «مصروفك اليوم» (what is left today + the week's left in one line), the one item needing attention, and the latest records (+ setup steps for a new user). Off by default: the two hero cards, the month tiles, accounts, categories, the week strip.
2. **«Less detail» is on by default** and now also trims «مصروفك اليوم»: the day's limit / spent today / spent this month tiles, the week bar and its caption go; the «كيف انحسب؟» link explains the figure.
3. **Nothing is removed.** «تخصيص الرئيسية» → «كاملة» restores everything (previous default). A stored choice is never overridden; only people who never chose get the calm home.
4. Tests: `homeLayout.test.ts` rewritten; the tests that read the full home now store the full layout. Full suite green, tsc and lint clean.
5. Web render only: `docs/screens/d234/` (left: before, middle/right: after, light/dark). Not verified on a device.

## D-235 — Clarity: explanations out of the layout
Owner: total clarity, no distraction, and no explanatory text in every place spoiling the look.
1. **Rule.** A screen prints a figure and its label. A sentence appears only when something is wrong (over limit, pace above income, nothing left to spend). Explanations live behind a small «i» (`ui/components/InfoTip.tsx`, 28-pt icon with a 14-pt hit slop) and are always the button's accessibility label, so screen-reader users lose nothing.
2. **Done on the main screens.**
   - Insights: the «same days of last month» note and the days-left line are not printed (read out / behind «i»); the month-end forecast shows only when it overshoots income; «كيف أحسب؟» is an icon.
   - Budgets: the «within limit at this pace» sentence is gone (good news is not narrated). The run-out date for limits that will be exceeded stays (it is a warning, and the Home feed opens it).
   - Wealth: the «one figure is kept each month…» paragraph and the «of it in your accounts» lines are gone.
   - Settings: the text-size and month-start paragraphs are behind an «i».
3. **Not touched (decision-bearing text):** the loan payoff plan, the estimate note on net worth, empty-state guidance on first use.
4. Tests updated where they asserted the printed sentence (they now open the «i» or assert absence). Full suite green; tsc and lint clean. Web render only: `docs/screens/d235/` (pairs: before, after).
5. **Open:** a screen-by-screen pass over the remaining secondary screens (goals, categories, auto-record, income) — ask the owner which feels cluttered.

## D-236 — Home customization modes, checked for consistency
Owner: show the home in every customization mode, and make sure it is consistent.
1. **Modes captured** (light and dark, rich style; simple style for balanced and full): minimal, balanced (default), full. `docs/screens/d236-modes/{light,dark,simple}.png`, web render with demo data, not a device.
2. **Inconsistency found and fixed.** The simple home style still headlined the month's remainder while the rich style (D-233) headlined what is left in the accounts, so the same user saw two different big numbers depending on style. `HomeTop` now uses `netBalance(accounts)` (label «المتبقي في حساباتك») when accounts exist, the month's remainder otherwise; the «why this number» link (which explains the month remainder) is not offered for the accounts figure. Test added in `screensFlows.test.tsx`.
3. **Checked and consistent across modes:** same headline figure and label, same cards in the same order (modes only hide), same dark-mode tonal layers, same card radius and spacing.
4. **Open (not changed):** on the simple style the hero note «available today» (safe-to-spend per day) and the Today card's «today's limit» are two different, close figures (107.636 vs 108.886 in the demo). They answer different questions (remaining-money per day vs weekly-limit per day) but look alike; the owner should pick one to keep.

## D-237 — The simple home keeps its door to settings
Owner switched the home to the simple style and could not find settings, so could not switch back. Cause: `ScreenHeader` rendered the action (the profile button) only when `month` was false, and the simple home header has the month switcher, so the profile button never showed. Fix: a header with both shows both (month switcher then action). Also: the simple hero no longer prints the per-day «available today» figure (owner kept «today's limit» in the Today card); it stays in the spoken label that the «why this number» page checks. Test asserts `home.profile` on the simple home. Full suite 1176 green, tsc and lint clean.

## D-238 — Every stack page has a way out
Owner: some pages cannot be left. Cause: the navigator draws no header; the back button comes from `STACK_PAGES` (Screen.tsx), and «تخصيص الرئيسية» (D-232) was never added there. Fixed, and `__tests__/backEverywhere.test.ts` now fails if any `Stack.Screen` in the root layout is neither listed nor one of the pages with their own header (tabs, onboarding, profile).

## D-239 — Product excellence program, first pass
Owner program (10 phases). Done with tests: the home headline is now **available to spend** (cash + bank), not the sum of every account; savings and card debt are classified apart (`domain/accounts.ts`: `spendableBalance`, `savingsBalance`, `owedOnCards`; `spendable.test.ts`, 6 tests). Versions aligned (0.9.0, test). Documents: `docs/PRODUCT_AUDIT_D239.md`, `docs/FINANCIAL_DEFINITIONS.md`, `docs/RELEASE_READINESS_D239.md` (gates, blocker register, tiers), `docs/REAL_DEVICE_TEST_PROTOCOL.md`. Deliberately NOT changed: the daily-limit formula (income-flow based) pending an owner decision and regression analysis (B-01). Verdict: not ready for a store release; 11 open blockers.


## D-240 — Safe-to-spend engine, provenance, encrypted backups, SQLCipher (behind detection)

**Decided / done**
1. *Safe to spend* (`domain/safeToSpendEngine.ts`): per-day = min(budget ceiling, cash ceiling). Budget ceiling = (month income − spent − planned saving) ÷ days left, floored, never negative. Cash ceiling = (liquid cash+bank − reserved + today's spending) ÷ days left. Savings and cards never count; unconfirmed income never counts; no cash/bank account → budget ceiling alone.
2. *Provenance* (schema v6): `source` on expenses and incomes ∈ manual / sms / recurring / import / unknown. Existing rows become `unknown` — never guessed. Backups of older versions restore as `unknown`.
3. *Backup encryption*: `@noble/ciphers` XChaCha20-Poly1305 + `@noble/hashes` scrypt (N=2^15, r=8, p=1), random 16-byte salt and 24-byte nonce, header bound as associated data, NFKC password, min 8 chars, wrong password ≡ corrupt file (one message). No password recovery, by design.
4. *Restore safety*: `restoreBackup(text, {beforeReplace})` — the current data is exported and written (sealed with a random device key held in SecureStore, read back and compared) BEFORE anything is replaced; if that fails the restore does not start. The write itself was already one transaction with rollback. Last 3 safety copies kept; Settings row restores the newest.
5. *Database encryption*: `expo-sqlite` plugin `useSQLCipher: true`; `data/dbEncryption.ts` opens keyed (random 32-byte key in SecureStore, `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`) when `PRAGMA cipher_version` answers, otherwise plain (Expo Go).

**Migration and rollback (plaintext → SQLCipher)**
1. Key generated and stored BEFORE any encrypted file exists.
2. WAL checkpoint; `ATTACH … KEY`; `sqlcipher_export`; copy `user_version`.
3. Open the copy keyed; require identical table list, row counts and user_version. Mismatch → delete the copy; the original was never touched.
4. Swap: original → `.plain-old`, stale `-wal/-shm` removed, copy → live name, open keyed and re-verify counts. Failure → remove the copy, move `.plain-old` back, open plaintext (mode `plain-migration-failed`; retried next launch).
5. Only after the encrypted file is live and verified is `.plain-old` deleted.
6. A readable-neither-way file raises `DbKeyMissingError` and is left untouched (e.g. iOS restore to a new phone: the Keychain item is device-only; recovery = restore from an encrypted/plain backup file).

**Rejected**: homemade crypto; storing the key beside the file; deleting data on key loss; claiming encryption in Expo Go.

**Remaining risks**: see RELEASE_READINESS_D239 (D-240 addendum). Not a production-ready claim.


## D-241 — One icon language; consistency enforced by tests

- Phosphor stays the single icon library (compared with Lucide and Material Symbols; see docs/ICON_SYSTEM.md). Only used paths ship.
- Default weight is the outline; solid marks the selected tab; duotone only at 20 px and up; disabled dims to 38 %.
- The ✦ sparkle is removed (it suggests AI). Icons re-mapped so unrelated rows no longer share a glyph.
- `@expo/vector-icons` removed (unused).
- New `visualConsistency` test: raw spacing/type/radius/duration numbers may only decrease (baseline in `__tests__/fixtures`).
- Verified: tsc, ESLint (0 errors), Jest, web screenshots light/dark/AR/EN. Not verified: real devices.

## D-242 — Art direction: hierarchy of principles

Premium minimalism + Swiss precision lead; Bento for dashboards; editorial charts (direct labels, no legend); soft depth (two levels);
Liquid Glass only for navigation/layers; motion from one token set; neo-brutalism rejected. Applied to Analytics (bento stats, legend
removed, icon high/low marks) and motion tokens. Details: docs/ART_DIRECTION_2026.md. Verified on web screenshots only.

## D-243 — One stat tile everywhere, no text arrows, honest crypto progress, lost-key recovery (2026-12-18)

- **One Bento tile.** `MetricTile` (`GlassStatCard`) gains `icon`, `onPress`, `compact`, `negative`, `a11y`, `solid`. Home's hero cards (`RichHero` `MiniCard`) and the Analytics count/per-day tiles now use it; the hand-made gradient card with its own radius and shadow is gone. Over the green band the tile is opaque (`solid`): glass over a saturated band read muddy in light mode. Tiles in a row stretch to equal height.
- **No ▲▼ glyphs.** TrendScreen's change line uses `arrowUp`/`arrowDown` icons (as `Delta` does). The unused `richVsLast` string (↑↓) is removed; the screen-reader text says «ارتفاع/انخفاض» instead of arrows.
- **Encryption progress.** While scrypt runs (export or opening an encrypted backup), Settings shows «جارٍ تشفير/فتح النسخة… قد يستغرق ذلك بضع ثوانٍ» in a polite live region; the button already shows its spinner.
- **Lost database key.** `DbKeyMissingError` now sets `loadError: 'keyMissing'` and shows `KeyMissingScreen` (src/ui/recovery.tsx): records kept, «حاول مرة أخرى», or — after a confirm — «ابدأ من جديد واحتفظ بالملف المقفل»: the driver's new `setAside()` renames the file (and WAL/SHM) to `tharwati-locked-<ms>.db`; nothing is deleted. Tests: `__tests__/keyMissingRecovery.test.tsx` (3).
- **Raw style numbers** baseline 135 → 131.
- Verified: tsc, ESLint 0 errors, Jest 105 suites / 1249 tests, web render light/dark (`docs/screens/d243/`). Not verified: real devices; the key-missing path on a real SQLCipher build.

## D-244 — Precision layout system (requirement 11)

- New tokens `Size` (control 48, controlSm 40, segment 36, chipSm 32, disc 40/32, sheet handle 40×4) and `Border` (hairline 1, strong 2) in `theme.ts`; wired into Button, Chip, TextField, Segmented, the date sheet's handle and every glass pane's border. The segmented thumb moved 34 → 36 (onto the 4-pt grid).
- `__tests__/layoutTokens.test.ts` (4): spacing and sizes on the 4-pt grid, controls ≥ 48, icon and radius scales ordered.
- `docs/SCREEN_LAYOUT_SPECS.md`: global system + per-screen hierarchy, grid, components, icons, responsive rules and the four states.
- Responsive QA at 360/430 pt, RTL/LTR (`docs/screens/d244/responsive-qa.png`). Long figures in 360-pt tiles show «…» on the web preview only (RN Web cannot shrink text); phones shrink them — to confirm on a real 360-pt Android.
- Verified: tsc, Jest 1253, Android export (1643 modules). Not verified: real devices.

## D-245 — Gulf edge: «الجمعية» and «حاسبة الزكاة»

Owner chose «التفوق الخليجي». Seasons (Ramadan/Eids funds, D-0xx) already existed; the two most Gulf-specific money habits did not.
- **Jamʿiya** (`src/domain/jamiya.ts`, `src/features/gulf/JamiyaScreen.tsx`, route `/jamiya`): the user's rotating savings groups (≤ 6; 2–36 members). Per group: the pot and the month of the user's turn, where they stand today (the group holds X for them before the turn / X left to pay after), shares paid, the end month and the next share; early turn = interest-free loan, late turn = enforced saving. The next share joins «الالتزامات» (`upcoming`, kind `jamiya`) and, when due before payday, is held back from «تقدر تصرف» (`dueBeforePayday`) like an instalment. Stored as JSON in settings (`jamiyas`), so it is in every backup. Removing a tracker asks first and touches no expense or balance.
- **Zakat** (`src/domain/zakat.ts`, `src/features/gulf/ZakatScreen.tsx`, route `/zakat`): 2.5 % of zakatable money (cash/bank, savings, gold kept as savings, investments, money owed to you − debts due) when it reaches the nisab = 85 g gold × the price the user types (offline; remembered with its day and its age shown). Lines start from the user's accounts and assets and are editable. Integer half-up. Says plainly: an estimate, not a fatwa; scholars differ on worn jewellery and deducting debts; ask a trusted authority (Oman: Ministry of Awqaf).
- Entry points: «المزيد» rows. Tests: `gulfDomain.test.ts` (11), `gulfScreens.test.tsx` (3). Found and fixed a −0 position at the end of a group.
- Verified: tsc, ESLint 0 errors, Jest 1267, Android export (1649 modules), web renders light/dark/EN/360 (`docs/screens/d245/`). Not verified: real devices.

## D-246 — «القَطّة»: split costs with friends, on one phone

**Why.** Trips and outings are shared in the Gulf, and who-paid-what ends up in a chat thread. Other apps solve it with accounts and syncing; Tharwati stays offline, so the group lives on the user's phone and friends get a ready message instead.

**What.**
- `domain/split.ts` (pure): equal shares with the leftover baisas given one each in member order (never loses or invents a baisa); balances; the fewest-transfers plan (largest debtor → largest creditor); `owedToMe`.
- **«عليّ» (a treat):** a cost shared by the payer alone — nobody owes anything for it.
- **My share into my spending (optional, on by default):** recorded as a normal expense in the chosen category, so the budget counts what the trip really cost the user, not what they fronted.
- **Settling:** «تمّ» on each transfer records a settlement; the plan updates.
- **«أرسل الملخص»:** a polite Arabic summary (total, who sends whom, thanks) through the system share sheet (WhatsApp etc.).
- **Zakat:** what friends owe prefills "money owed to you".
- Screens `features/gulf/SplitGroupsScreen` (`/groups`) and `SplitGroupScreen` (`/group/[id]`); entry in More. Stored as JSON in the settings table (so it is in backups).
- Removing a cost or deleting a group never deletes expenses already recorded for the user's share (financial records stay).
- `Button` gained an optional `accessibilityLabel` (a short "تمّ" reads as who paid whom what).

**Later.** Travel currencies, unequal splits, photos of receipts.

**Verified.** tsc, ESLint (0 errors), Jest 110 suites / all pass (new: `split.test.ts`, `splitScreens.test.tsx`), Android export bundles. Web render screenshots in `docs/screens/d246/`. Not tested on a real device; the share sheet was checked only via a test spy.

## D-247 — New app icon: the wallet with cards rising in smooth steps

**Why.** The owner asked for a modern icon: a wallet with cards coming out of it in a new, smooth way, with ∞. It replaces the D-197 money bag.

**What.** Generated by `expo-app/scripts/gen-brand.py` (flat SVG sources and PNGs in `assets/brand/`):
- A gold wallet on the brand's deep green (#0F513F).
- Three cards rise out of the pocket in **even, smooth steps**: the same rise and the same 5° turn each, shaded from pale mint to deep emerald. The front card carries a stripe and a gold chip.
- The clasp is an **infinity sign** (wealth that keeps growing).
- Shapes are separated by gaps in the field colour, so the icon stays clean down to 29 px.
- The same mark is used for every icon variant: iOS light, dark and tinted; the Android adaptive layers and monochrome; the light and dark splash; the favicon; and the alternate icons (onyx, and ivory with a green wallet and gold cards).
- No text, no currency symbol, no pig.

**Verified.** All PNGs regenerated at 1024. The iOS and alternate icons are opaque RGB, as the App Store requires. Contact sheets: `docs/screens/d247/`. Not yet seen on a real home screen.

## D-248 — Icon redrawn against design-foundation principles (replaces D-247's layout)

**Why.** The owner rated D-247 below standard. Read right to left, its diagonal staircase reads as a *falling* chart ("منحدر"). They asked for a design built on the principles taught in design schools.

**Principles applied (checklist):**
- **Reduction (Bauhaus, Rams):** three elements only: cards, wallet, ∞ clasp. The chip is gone, and so are the arch niche and gold crown tried in drafts.
- **Gestalt:** mirror symmetry, so the mark *rises from the centre whichever way it is read* (RTL or LTR). Clear figure/ground, and the parts group into one silhouette.
- **Paul Rand's test:** simple, appropriate to the app (wallet = personal money, rising = growth, ∞ = lasting wealth), works in one colour.
- **Optical centre (Apple grid):** the mark's centre sits at y 504 of 1024, about 1% above the true centre. It fills 65% of the width and 52% of the height.
- **Real card proportion:** the visible part of the middle card is about 1.6:1, like a real card.
- **Squint test and 16 px test:** the silhouette holds at 29 px. The ∞ is deep green on light gold (high contrast) inside a centred clasp.

**Platforms.**
- iOS: light, dark and tinted, all 1024 and opaque.
- Android: adaptive layers with the mark at 23.6% of the width from the centre (safe zone limit 30.6%), plus monochrome.
- Splash screens, favicon and the two alternates (onyx and ivory).
- New `play-store-512.png` (Google Play's high-res icon).

**Not done yet.** A layered iOS 26 (Icon Composer) version. Not seen on a real home screen.

## D-249 — The «ث» mark (replaces D-248)

**Why.** The owner shared their phone's finance folder as inspiration. Five apps there already use a wallet (Apple Wallet, مصاريفي, مصاريف, Fuloos, Monefy), so a wallet icon gets lost. The strongest icons in that folder (Revolut R, PayPal P, Binance, Link, Tadbeer) are each one bold, simple shape.

**Design.** The icon is the Arabic letter «ث», the first letter of ثروتي.
- **Bowl:** a tapered calligraphic stroke in gold. It is a pocket or wallet, abstracted, and also a crescent.
- **Dots:** three diamond calligraphic dots (nuqat) rising out of the bowl in two even steps, deep to light.
- **Symmetry:** mirror symmetric, so the mark rises from the centre in RTL and LTR (no "slope").
- **Restraint:** two kinds of shape only, no text, no currency symbol.

**Measured.**
- **Optical centre:** 2.7% above the true centre.
- **Size:** fills 67% of the width and 47% of the height.
- **Android adaptive safe zone:** 20.8% of the width from the centre (limit 30.6%).
- **Contrast (3:1 needed for graphics):**
  - Gold on the field: 4.3 to 7.2.
  - Mint dots: 3.9.
  - Light dot: 6.2.
  - Ivory alternate: green 8.35, dots 3.48 and 3.08 (recoloured; the gold dots were 1.93).
- **Files:** all iOS icons are opaque RGB 1024; `play-store-512.png` regenerated.
- **Small sizes:** the silhouette holds at 29 px.

**Not done yet.** A layered iOS 26 version. Not seen on a real home screen.

## D-250 — The Omani arch mark (replaces D-249)

**Why.** The owner pointed out that «ث» is too close to the Thawani app's logo. The bowl with dots is also close to Tadbeer's. Both are dropped.

**Design.** Three nested arches with the exact curve of the app's own `ArchMotif` (the home hero).
- They share one base, and each is one even step taller than the one inside it.
- Gold outside, then pale gold, then mint inside.
- The arch is our own motif and Omani heritage. It reads as a doorway and as growth rising symmetrically.
- No letterform, wallet, coin, chart or piggy bank.

**Measured.**
- **Optical centre:** about 3% above centre.
- **Android adaptive safe zone:** 22.1% of the width from the centre (limit 30.6%).
- **Contrast:** gold on the field 4.29. Onyx alternate 8.0. Ivory alternate 8.35 (green) and 3.08 (inner).
- **Files:** iOS icons are opaque RGB 1024; Play Store 512 regenerated.

**Open risk.** A pointed arch can also suggest a mosque doorway. It has not been checked against registered trademarks. That needs a real search before publishing.

## D-251 — Arch mark cancelled; icon back to D-248

The owner cancelled the arch icon (D-250). **Owner rule: never propose the arch for the icon again.** «ث» (D-249) is also out, being too close to an existing brand. The icon and all brand assets are restored to D-248 (the symmetric card fan rising from the wallet, the owner's own idea) until a new direction is agreed.
