# Home Screen Transformation Plan

**Status:** PROPOSAL, awaiting owner approval. **No production code was changed.**
**Scope:** `expo-app/src/app/(tabs)/index.tsx` and the shared UI it uses. **Visual only.**

**Formula (owner-approved):** *THARWATI = existing Tharwati identity + Arc-level visual sophistication + unique GCC financial identity.*
**Companion:** [HOME_COMPONENT_INVENTORY](HOME_COMPONENT_INVENTORY.md), the prioritized component inventory.

---

## 0. Inputs and one gap to close first

| Input | Status |
|---|---|
| `docs/DESIGN_SYSTEM.md` | ✅ Read. Palette anchors D-030 (deep green `#0F513F`, gold `#D4AF57`, ivory `#F7F5EF`), colour system 2.0, type scale, radii, elevation |
| `docs/THARWATI_BRAND_DIRECTION.md` | ❌ **Not in the repository**, on any branch (checked `origin` after a fetch) |
| `docs/HOME_SCREEN_BASELINE.md` | ❌ **Not in the repository**, on any branch |
| "Current home screen screenshot" | No image came with the request. **Baseline captured fresh from the current code** (commit `fc9e7fc`) into [`docs/home-baseline/`](home-baseline/): Arabic and English, light and dark, above the fold, plus the full page |

**What this means for the plan:**
- Nothing here claims to follow a brand document I have not seen.
- Every point that depends on it is marked **[BRAND]**, to be confirmed or adjusted when `THARWATI_BRAND_DIRECTION.md` is shared.
- §1 below can serve as `HOME_SCREEN_BASELINE.md` if you prefer not to supply one.

**Baseline caveat:** the screenshots are a web render of the real React Native code, using the same seeded synthetic data as earlier galleries (today = 20 Dec 2026). Fonts and layout match. Two things can differ on a phone:
- **FAB position in Arabic.** The code uses `end`, which mirrors to the left on native. The web renderer maps it physically, to the right.
- **Liquid Glass** on iOS 26.

| Arabic · light | Arabic · dark | English · light | English · dark |
|---|---|---|---|
| ![](home-baseline/home-ar-light-fold.jpg) | ![](home-baseline/home-ar-dark-fold.jpg) | ![](home-baseline/home-en-light-fold.jpg) | ![](home-baseline/home-en-dark-fold.jpg) |

Full page: [Arabic light](home-baseline/home-ar-light-full.jpg) · [Arabic dark](home-baseline/home-ar-dark-full.jpg) · [English light](home-baseline/home-en-light-full.jpg).

---

## 1. Baseline anatomy (what exists today, top to bottom)

Measured page height: **2,775 pt** in Arabic and 2,876 pt in English, about 3.3 phone screens at 844 pt.

| # | Section | Code | testIDs (must survive) | Data (unchanged) | Answers |
|---|---|---|---|---|---|
| 1 | Header: title, Hijri month span, compact month pill | `ScreenHeader` | — | `st.month`, `hijriMonthLabel` | Where am I in time |
| 2 | **Hero:** "Available to you today" + one big number, period note, "Why this number?", spent/left bar, spent, left, income, data note, eye toggle. Past month or no income → net flow headline | `Hero()` | `summary.today`, `summary.todayNote`, `summary.why`, `summary.net`, `summary.definition`, `summary.dataNote`, `dashboard.hideAmounts`, `dashboard.addIncome`, `dashboard.copyIncome` | `safeToSpend`, `incomeTotal`, `expenseTotal`, `netCashFlow` | Can I spend today? |
| 3 | Ask bar | `AskBar()` | `home.ask` | `askSuggestions` | Ask anything |
| 4 | Next step: reason, action, "not now", other steps | `NextStepCard` (`ui/Guidance.tsx`) | Guidance testIDs | `guidance` | What should I do next? |
| 5 | Record with one tap: streak line, category rings, add | `QuickBar()` | `quickBar`, `quickBar.today`, `quickBar.week`, `quickBar.streak` | `recentSpending`, `shortcutCategories`, `recordingStreak` | Record fast |
| 6 | «لك» feed: horizontal cards, "less of this", reset | `ForYou()` | `home.foryou`, `home.foryou.learned`, `home.foryou.reset` | `personalFeed`, `interest` | What matters to me |
| 7 | Alerts (if any) | Insights card | `insights` | `insights` | What changed |
| 8 | Budgets (if any) + "See all" | `Card` + `LabeledProgress` | `dashboard.budgets` | `spends`, budgets | Am I within limits |
| 9 | Last 7 days | `WeekCard()` + `WeekBars` | `home.week`, `week.bars`, `week.detail` | `lastSevenDays` | My week |
| 10 | "Your financial picture": 8 tiles | `Overview()` + `Tile()` | `home.overview`, `dashboard.smart`, `home.glance.due`, `home.glance.emergency`, `home.money`, `home.wealth`, `home.invest`, `home.principles`, `home.persona`, (`dashboard.budgets` when no budgets) | `health`, `upcoming`, `emergencyFund`, `moneyMachine`, `wealth`, `readiness`, `principleScore`, `persona` | Everything else |
| 11 | FAB "add expense" | `Fab` | `dashboard.addExpense` | — | Record |

**Navigation from home (must not change):**
- `/why`, `/ask`, `/quick-add` (with an optional `cat`), `/income`, `/budgets` (with an optional `focus`);
- `/money`, `/wealth`, `/analytics`, `/goals`, `/invest`, `/principles`, `/persona`;
- `/goal/[id]` (new, with params, from Guidance).

**Controller actions from home (must not change):**
- `setHideAmounts`, `copyIncomeFromPreviousMonth`;
- `feedLearn('open' | 'less')`, `feedReset`;
- guidance `dismissGuidance`.

---

## 2. Diagnosis (evidence from the baseline images)

### Strengths to protect
- **S1. One hero number** (D-064). Above the fold, the hierarchy is unmistakable: the number, then its reason, then its explanation.
- **S2. A real identity already:**
  - emerald hero with a gold accent on an ivory canvas;
  - the new rial sign ⃄;
  - Hijri months;
  - IBM Plex Sans Arabic;
  - Phosphor duotone icons.
- **S3. Correct mirroring:** labels, eye icon and progress fill all swap sides between Arabic and English.
- **S4. Honesty in the UI:** "Based only on what you record in Tharwati, not your bank balance", plus "Why this number?".

### Issues (each tied to a screenshot)
| ID | Issue | Where seen | Severity |
|---|---|---|---|
| I1 | **The FAB covers content.** The last line of the Next-step card ("2 more steps" / «خطوتان أخريان») sits under the FAB at the fold, in both languages | All four fold images | High (functional: text and tap target hidden) |
| I2 | **Five container styles below the fold:** outlined accent card (next step), flat section (quick bar), filled peach card (feed), white card with a hairline (alerts, budgets, week), elevated tiles (overview). There is no rhythm, and the eye has no anchor | Full pages | High (visual) |
| I3 | **Rainbow overview:** 8 tiles, 8 different icon tints (green, blue, amber, teal, purple…). This dilutes the emerald and gold identity, and every tile has equal weight whatever its urgency | Full-page bottom | Medium |
| I4 | **Inconsistent headings:** section headers ("سجّل بلمسة", "لك") are 20 pt; card titles ("تنبيهات", "الميزانيات") are smaller and inside the cards; "صورتك المالية" is a section header again | Full pages | Medium |
| I5 | **The week chart spends ~280 pt on little information:** one tall bar, five flat dashes | Full page, middle | Medium |
| I6 | **Generic hero decoration:** two soft rings. The 2 pt gold rule floats inset at the top edge and reads like a clipping artifact rather than a signature | Fold images | Low–medium |
| I7 | **The English header wraps:** "Jumada II – Rajab 1448" / "AH" breaks onto a second line because the month pill takes the width | English folds | Medium (LTR polish) |
| I8 | **The English Ask placeholder** mixes the user's Arabic note into an English sentence and truncates it ("How much did I spend on قهوة thi…") | English folds | Low |
| I9 | **Weak separation in dark mode:** cards rely on a 1 px `#313734` outline over `#0D1210`, icon chips become muddy discs, and the hero is a near-identical green in both themes | Dark images | Medium |
| I10 | **Duplication:** "Car loan 180.000 tomorrow" appears in the «لك» feed and again in the "Due soon" tile | Full page | Low (content; see §9 Q3) |

---

## 3. Design direction: what the three parts of the formula mean in practice

1. **Existing Tharwati identity (kept):**
   - palette anchors (D-030) and colour system 2.0 tokens;
   - the emerald hero, gold as the only accent, ivory canvas;
   - IBM Plex Sans Arabic, Phosphor duotone icons, the new currency signs;
   - one large number (D-064);
   - the "why" behind every number.
2. **"Arc-level" sophistication, taken as principles only.** No product's branding, assets or layouts are copied:
   - **one signature element** per screen, used boldly;
   - **restraint:** fewer containers, more air, tonal layers instead of borders;
   - **typographic confidence:** big size contrast, tabular numerals, short labels;
   - **calm, purposeful motion**, off under Reduce Motion;
   - **one spacing rhythm:** the 8-pt grid already in `Space`.
3. **Unique GCC financial identity [BRAND]:**
   - **The Omani arch**, already the app icon (D-025), becomes the signature shape: the hero's top edge and a quiet arch outline replace the generic rings. The gold rule becomes the arch's edge, so it is no longer a floating line.
   - **Hijri first-class:** the Hijri month span stays under the title. Hijri-aware moments, such as Ramadan and Eid countdowns, are already in Guidance.
   - **The new rial sign ⃄** and Arabic-first typographic hierarchy, with English as an equal, not a mirror.
   - *Optional, needs decision:* seasonal accent states (Ramadan, Eid). Same tokens, a different motif fill; no new colours.

---

## 4. Section by section: unchanged / improved / redesigned

**Legend:**
- **Unchanged**: pixel intent kept; only shared-token effects.
- **Improved**: same layout, refined styling.
- **Redesigned**: new presentation of the **same data, actions and testIDs**.

| # | Section | Decision | What changes | What does NOT change |
|---|---|---|---|---|
| 1 | Header | **Improved** | English: Hijri line single-line with tail truncation, and the pill shrinks to content (fixes I7) | Title, Hijri, month switching |
| 2 | Hero | **Improved** (signature) | Arch motif replaces the rings; the gold rule becomes the arch edge (I6); spacing on the 8-pt grid; dark-mode hero shade checked for separation (I9) | Every number, label, order, "Why" pill, bar semantics, eye toggle, past-month and no-income fallbacks, a11y labels |
| 3 | Ask bar | **Improved** | Tonal surface instead of an outline; the English placeholder quotes the user's note in its own direction-isolated span and truncates cleanly (I8) | Suggestions logic, route `/ask` |
| 4 | Next step | **Improved** | Tonal "primaryContainer" surface instead of an outlined white card; **FAB clearance** so the last line is never covered (I1) | Guidance engine, actions, "not now" |
| 5 | Quick bar | **Unchanged** + token pass | Ring colours pulled from category tokens at one saturation; labels single-line with an ellipsis | Categories order, quick-add params, streak text |
| 6 | «لك» feed | **Improved** | One card style: surface with an icon chip and a tone edge instead of a full peach fill (I2) | Ranking, learning, "less", reset |
| 7 | Alerts | **Redesigned** (presentation) | `SectionHeader` outside, plus grouped rows (the same row component as Expenses v2) (I2, I4) | Insight list and wording |
| 8 | Budgets | **Redesigned** (presentation) | `SectionHeader` with "See all" outside; grouped rows with the shared `ProgressBar` (same caution and danger thresholds) | Values, thresholds, route |
| 9 | Last 7 days | **Redesigned** | Compact `WeekStrip`: 7 columns about half the height, today highlighted, zero days as dots; the detail line stays (I5) | `lastSevenDays` data, tap-to-see-day, `week.detail` |
| 10 | Financial picture | **Redesigned** | `MetricTile` with a **neutral icon chip** and **one status tone** (positive, warning or neutral), so 8 tints become 4 tones at most. Tiles needing attention sort first **within** the grid (I3) | All 8 metrics, values, routes, testIDs. *Ordering by urgency is a presentation rule; see §9 Q3* |
| 11 | FAB | **Unchanged** | Content gets a bottom inset equal to FAB height + `Space.lg` (I1) | Action, position logic (`end`) |
| — | Tab bar | **Unchanged** | — | — |

**Target outcomes.** These are design goals to verify with screenshots, not promises:
- container styles below the fold: 5 → 2;
- icon tints: 8 → at most 4 tones;
- no content occluded by the FAB at any scroll position;
- page height: about 2,775 → about 2,300 pt, mainly from the week strip and the tighter grid.

---

## 5. Shared components required

Full detail, with priority, risk and the exact source of each component, is in [HOME_COMPONENT_INVENTORY](HOME_COMPONENT_INVENTORY.md).

| Priority | Components |
|---|---|
| **P0** (first increment) | `Screen` bottom-inset option (FAB clearance), `ProgressBar`, `IconChip`, surface-level tokens (`surfaceRaised` / `surfaceTonal`) |
| **P1** (hero and sections) | `ArchMotif` (SVG), `HeroCard` (extracted, not rewritten), `SectionHeader` (exists; spacing contract), `GroupedList` + `ListRow` (lifted from Expenses v2), `FeedCard` |
| **P2** (redesigned blocks) | `MetricTile`, `WeekStrip` (variant of `WeekBars`), `AskBar` moved to `ui/`, `CategoryRing` |

**Rule:**
- Every component goes in `src/ui/`, never in `src/app/` (expo-router would make it a route).
- Each lands **with** its first use and a render test.
- The existing `ui/components.tsx` exports keep their names; new components are added beside them.

---

## 6. Dark mode

1. **Token-only.** No hard-coded colour in home code. Every new surface maps to a palette token in both `light` and `dark` (`ui/theme.ts`).
2. **Tonal elevation instead of outlines.** In dark mode, depth comes from stepping surfaces (`background #0D1210` → `surface #161B18` → `surfaceMuted #1F2422`). The 1 px outline is kept only where two equal surfaces touch (I9).
3. **Hero.** Keep `hero #093F31` (a step deeper than light, D-064 v2). The arch motif uses `onHero` at a theme-specific opacity. The gold edge keeps `brandGold`, at a contrast of at least 3:1 against the hero for a non-text line.
4. **Icon chips** use each tone's `*Container` token (`positiveContainer`, `warningContainer`, `infoContainer`, `primaryContainer`), not alpha-on-black, so they stop looking muddy.
5. **Charts.** `WeekStrip` bars use `progress` for spend and `textSubtle` dots for zero days. Today uses `accent`.
6. **Verification:**
   - extend `__tests__/designSystem.test.ts` with every new token pair: text ≥ 4.5:1, UI ≥ 3:1;
   - before/after screenshots in **both themes** are part of every increment.

## 7. RTL and LTR

| Rule | How |
|---|---|
| Logical layout | `start`/`end`, `paddingStart`/`paddingEnd`, `marginStart`, `flexDirection: 'row'` under the root `direction`. No left/right in flow layout |
| Absolute positioning | Physical `left`/`right` chosen by `rtl` (RN-web maps `start`/`end` physically; a known lesson from D-064). Native verified on device |
| Numbers | Always LTR runs inside Arabic, with LRM marks (`formatMoney`, `formatPercent`). Tabular numerals |
| Direction-dependent icons | Chevrons and arrows mirror (`forward`, `back`); the arch motif is symmetric, so it is **not** mirrored |
| Progress and bars | Fill from the **start** edge (right in Arabic, left in English), as today |
| Horizontal scrollers | Start at the start edge; the "peek" card shows on the end side |
| Mixed-script strings | User notes inside English copy are wrapped in direction isolation, so `قهوة` never reorders the sentence (I8) |
| Long English | Header and tiles tested with English and system font scale 200 % (`maxFontSizeMultiplier=2`) |
| Hijri | Arabic: «جمادى الآخرة – رجب ١٤٤٨ هـ»; English: "Jumada II – Rajab 1448 AH", on one line |

## 8. Preserving existing functionality (guardrails)

1. **Diff boundary.** Allowed paths:
   - `src/app/(tabs)/index.tsx` (layout composition only);
   - `src/ui/**` (new and extended components, tokens);
   - `__tests__/**` (new tests only).
   **Forbidden:** `src/domain/**`, `src/state/**`, `src/data/**` and `src/core/**`. Any edit there fails review.
2. **Every testID in §1 survives**, with the same element semantics. `__tests__/ui.test.tsx` passes **unmodified**.
3. **Accessibility labels unchanged.** They carry the amounts, and screen-reader users depend on them.
4. **Navigation and actions unchanged.** The lists in §1 are checked in review against `router.push` and controller calls.
5. **New tests per increment:**
   - render tests in `ar`/`en` × `light`/`dark` for each new component;
   - a test that the last element of the scroll content is not under the FAB (bottom inset ≥ FAB size).
6. **Visual regression.** The same seed and date produce before/after screenshots (4 variants) for review. No pixel-diff gate, because fonts and animation make it flaky.
7. **No new dependencies.** Use SVG through the existing `react-native-svg`, Reanimated (existing) and Reduce Motion (respected).
8. **Gates:**
   - `tsc` clean;
   - jest all green (494 today);
   - lint shows **no new** errors over the 38 known ones.
9. **Reversibility.** One increment = one commit = one `git revert`.

## 9. Proposed increments (each one reviewed with screenshots before the next)

| Step | Content | Fixes | Risk |
|---|---|---|---|
| H1 | Foundations: FAB clearance, `ProgressBar`, `IconChip`, surface tokens + contrast tests. **Done:** FAB hides while scrolling down and returns on scroll up, at the top and at the end (D-067). `ProgressBar`, four-tone `IconChip` on the overview, `surfaceTonal` layer (D-068). The card-level layer moves to H6 | I1, I3 (icon tints) | Low |
| H2 | Hero: `ArchMotif` + gold edge, header English one-line Hijri, Ask bar placeholder isolation. **Done (D-069):** one-line Hijri with a compact month pill; isolated user text in the Ask example. The arch was built, then **reverted at the owner's request (D-070)**: the hero keeps its rings and gold rule | I6, I7, I8 | Low–medium (most-seen element) **[BRAND]** |
| H3 | Section system: `SectionHeader` contract, `GroupedList`/`ListRow` for Alerts and Budgets, unified `FeedCard`, tonal Next-step surface. **Done (D-069):** two card styles (`surface`, `tonal`), headings outside cards, one feed-card style with an urgency edge, tonal Ask field | I2, I4 | Medium |
| H4 | Overview: `MetricTile` with neutral chips + status tone | I3 | Medium |
| H5 | `WeekStrip` compact. **Done (D-069):** 56 pt bars, zero days as dots | I5 | Low |
| H6 | Full dark-mode pass + RTL/LTR + font-scale pass; device check on one Android and one iPhone (owner). **Done in code (D-069):** dark cards one tonal step above the canvas; AR/EN × light/dark captured. Device check and font-scale pass remain with the owner | I9 | Low |

### Open questions (owner)
1. Please share `THARWATI_BRAND_DIRECTION.md` and `HOME_SCREEN_BASELINE.md`, or confirm that §1 and `docs/home-baseline/` are the baseline.
2. **[BRAND]** Is the Omani arch approved as the hero's signature shape? Approved for a trial (D-069), then **rejected after review (D-070)**.
3. I10: when a due payment is already in «لك», should the "Due soon" tile show the *next* one instead, or stay as is? Today it stays (no functional change without approval).
4. Seasonal accent states (Ramadan, Eid): in scope for H2, or later?
5. If you have a real-device screenshot that is "the" reference, please attach it. The baseline here is a web render of the same code.

**Nothing in §4–§9 will be implemented until you approve.**
