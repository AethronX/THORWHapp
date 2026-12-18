# Screen layout specifications (D-244)

Requirement 11, «Luxury fintech art direction & precision layout». This document is the layout contract for each main screen. Every number below is a token in `expo-app/src/ui/theme.ts`. Screens never invent a size; `__tests__/layoutTokens.test.ts` and `__tests__/visualConsistency.test.ts` enforce that.

## 0. The global system

| Role | Token | Value |
|---|---|---|
| Screen side margin | `Space.gutter` | 20 |
| Spacing scale (4-pt grid; 2 is the one hairline half-step) | `Space` | 2 · 4 · 8 · 12 · 16 · 24 · 32 · 48 |
| Card padding / gap between blocks and cards | `Fin.pad` / `Fin.gap` | 16 / 12 |
| Main-card padding | `Fin.heroPad` | 20 |
| Card corner radius | `Fin.radius` | 20 |
| Radius scale | `Radii` | 6 · 10 · 14 · 20 · 28 · pill |
| List row height / row badge | `Fin.row` / `Fin.badge` | 64 / 40 |
| Control height (button, field) | `Size.control` = `MIN_TAP` | 48 |
| In-card button, filter chip | `Size.controlSm` | 40 |
| Segmented thumb / read-only tag | `Size.segment` / `Size.chipSm` | 36 / 32 |
| Bottom navigation (capsule height, icon, label) | `Nav` | 56, 20, 12 |
| Border | `Border.hairline` / `Border.strong` | 1 / 2 |
| Icons | `IconSize` | 14 · 16 · 18 · 20 · 24 · 40 · 48 · 72 |
| Motion | `Motion` | 120 · 140 · 200 · 320 · stagger 60 |

**Typography roles** (`Type`; IBM Plex Sans Arabic serves both scripts, so Arabic and English share one rhythm):

| Role | Variant | Size/line |
|---|---|---|
| The screen's one main number | `hero` (Light) | 34/46 |
| Secondary large figure | `display` | 28/40 |
| Screen title | `headline` | 22/32 |
| Section title | `title` | 20/30 |
| Card title, button | `subtitle` | 16/24 |
| Body | `body` | 16/26 |
| Metadata, captions | `small` | 15/23 |
| Row amount | `amount` | 16/24, tabular |

Money uses `Amount` (sizes hero 34 / section 22 / row 16 / small 14). The OMR sign and its 3 decimals are never altered.

**Surfaces.** The canvas carries one green wash. Cards are glass level `card`, and peer figures sit in `stat` tiles. The capsule navigation is the one blurred bar. A pane laid over the saturated green band is opaque (`MetricTile solid`). Glass is therefore selective, not universal (art direction D-242).

**States every screen has.**
- **Loading:** `Loading`, a centred spinner on the canvas.
- **Empty:** `EmptyState` (icon well 64, title, one line, one action).
- **Error:** `EmptyState` with the `error` icon and «حاول مرة أخرى». A lost database key gets its own screen instead (`KeyMissingScreen`, D-243).
- **Populated:** as specified per screen below.

**Responsive rules.**
- Widths come from flex, never fixed pixels.
- Two-column tiles have `minWidth: 140` and wrap below 332 pt of content width.
- Figures are single-line and shrink to fit (`fit`, minimum 50 %) rather than wrap.
- Page bottoms clear the bar with `Nav.clearance(insetBottom)`.
- Safe areas come from `useSafeAreaInsets`. RTL and LTR are mirrored through `start`/`end`, never `left`/`right`.

## 1. Home («الرئيسية»)

- **Hierarchy:**
  1. Spendable now (hero 34 on the green band).
  2. Two Bento tiles riding up out of the band: net worth or month spending, and what is left this month or income.
  3. Today's spending card.
  4. Optional sections: recent, attention, month, accounts, categories.
- **Grid:**
  - Single column, gutter 20.
  - The tile row is 2 equal columns with gap `Space.md` 12 and equal heights (`alignItems: stretch`).
  - The tiles overlap the band by `OVERLAP`.
- **Components:**
  - Tiles are `MetricTile solid`: label `small` with a 16 icon, figure `Amount section`, and a sub-line `small` (omitted when `compact`).
  - The today card holds three stat cells in a row.
- **Icons:** 16 beside labels, 20 in the header buttons (48 targets).
- **Responsive:** at 360 pt the tiles' figures shrink to fit. The web preview cannot shrink text and shows «…» there instead (see §8).

## 2. Activity («العمليات»)

- **Hierarchy:** month switcher → filters → day groups → rows.
- **Grid:** single column. Rows are `Fin.row` 64, with the 40 badge at the start, the title and meta in the middle, and the `amount` at the end.
- **Filters:** chips at `Size.controlSm` 40 that scroll horizontally, never wrapping into two lines.
- **Empty:** «لا عمليات هذا الشهر» with an add action.

## 3. Budgets («الميزانية»)

- **Hierarchy:** what is left of the budget (hero) → pace meter → category budgets.
- **Grid:** single column. Category rows hold a progress bar of 4 pt with pill radius.
- **Tones:** over-limit rows use the `bad` tone together with words. Colour is never the only signal.

## 4. Insights («التحليلات»)

- **Hierarchy:**
  1. Month spending (hero) with direction lines for expenses and income.
  2. Month report: income vs spending, in Swiss-style aligned rows.
  3. A Bento pair (purchases, daily average) in `MetricTile`s.
  4. The full-width biggest-expense tile.
  5. Categories and the trend chart.
- **Grid:** single column, plus the 2-column Bento row (gap 8).
- **Charts:** direct labels, no legend. High and low marks use 14 arrow icons (D-242).

## 5. Trend (`/trend`)

- **Hierarchy:** figure under the finger (display 38 fit) → change line (14 arrow icon + `small` bold, tinted good or bad) → chart → period switch (segmented, 36 thumb) → statistics table.
- **States:**
  - **Populated:** the change shows only when a previous value exists.
  - **Empty period:** the stats table is hidden.

## 6. Settings («الإعدادات»)

- **Hierarchy:** profile → appearance → privacy and lock → backup → danger zone (kept apart, D-076).
- **Backup block:** tonal buttons (48) wrap in a row. While the backup is encrypted or decrypted, the live-region note «جارٍ تشفير/فتح النسخة…» appears and the button shows its spinner (D-243).

## 7. Recovery (lost database key)

A centred `EmptyState` with a lock icon. Below it are the primary «حاول مرة أخرى» and the outlined «ابدأ من جديد واحتفظ بالملف المقفل», which asks for confirmation first. A footnote says nothing is deleted.

## 8. Visual QA protocol and what it found

- **Checked here:** web renders (Chromium) at 360, 390 and 430 pt, Arabic RTL and English LTR, light and dark. Results are in `docs/screens/d243/` and `docs/screens/d244/`.
- **Found and fixed:**
  - Unequal tile heights on Home.
  - A muddy translucent tile over the green band in light mode.
  - The segmented thumb sat off the grid (34 → 36).
- **Known limit of the preview:** React Native Web cannot shrink text to fit, so long figures in 360-pt tiles show «…» on the web. On iOS and Android the same text shrinks (`adjustsFontSizeToFit`). This **still needs checking on a real 360-pt Android phone**.
- **Not done:** real-device and simulator screenshots. This environment has no device or simulator.
