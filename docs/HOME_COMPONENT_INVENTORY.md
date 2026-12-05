# Home Component Inventory (prioritized)

Companion to [HOME_SCREEN_TRANSFORMATION_PLAN](HOME_SCREEN_TRANSFORMATION_PLAN.md). Items marked ✅ are implemented; the rest are proposals.

**Columns:**
- **Source**: whether the component exists, is extracted from current code, or is new.
- **Fixes**: the issue IDs from the plan, §2.
- **Risk**: chance of changing behaviour.

All components live in `src/ui/`, use only palette tokens, support `ar`/`en` and `light`/`dark`, respect Reduce Motion, and ship with a render test.

## P0: foundations (increment H1)

| # | Component | Purpose | Source | Used by (home, then elsewhere) | RTL | Dark | A11y | Fixes | Risk |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Screen` + FAB scroll behaviour ✅ (D-067) | Adds a bottom inset of FAB size + `Space.lg` to scroll content | **Extend** existing `Screen` (`ui/components.tsx:113`) | Home; Expenses and Goals (they also have a FAB) | n/a | n/a | Keeps the last control tappable | I1 | Low |
| 2 | `ProgressBar` ✅ (D-068) | Track + fill from the start edge; `tone`: progress / caution / danger / onHero; optional label slot | **Extract** from the hero bar (`index.tsx` ~L295) and `LabeledProgress` (`ui/components.tsx:429`), with identical thresholds | Hero, Budgets; Goals summary, budgets screen | Fill from the start | Track uses `surfaceMuted` or `onHero` at 14 % | `accessibilityValue` min/max/now | I2 | Low |
| 3 | `IconChip` ✅ (D-068) | Icon in a tinted circle with 4 tones only: primary, positive, warning, neutral | **New** (replaces the ad-hoc tints in `Tile`) | Overview, Feed, Alerts | Icon mirrors only if directional | `*Container` tokens | Decorative (`accessibilityElementsHidden`) | I3, I9 | Low |
| 4 | Surface tokens `surfaceRaised`, `surfaceTonal` (light + dark) | Tonal layering instead of outlines | **Extend** `Palette` in `ui/theme.ts`; existing tokens untouched | All cards | — | Stepped surfaces | Contrast tests added | I2, I9 | Low. **`surfaceTonal` done (D-068)**. H6 raised the dark `surface` itself (D-069), so no separate `surfaceRaised` token was needed |

## P1: signature and section system (increments H2–H3)

| # | Component | Purpose | Source | Used by | RTL | Dark | A11y | Fixes | Risk |
|---|---|---|---|---|---|---|---|---|---|
| 5 | `ArchMotif` ✗ reverted (D-070) | The Omani-arch signature: SVG arch outline plus the gold edge, decorative **[BRAND]** | **New** (`react-native-svg`, already a dependency) | Hero; later onboarding and empty states | Symmetric, not mirrored | Opacity per theme | Hidden from screen readers | I6 | Low |
| 6 | `HeroCard` | The hero container (surface, motif, padding contract). **Content stays in `index.tsx`** | **Extract** the container part of `Hero()`; the numbers logic is not moved | Home; possibly the Analytics hero later | Logical padding | `hero` token per theme | Unchanged labels | I6 | Low–medium |
| 7 | `SectionHeader` (contract) | One heading style outside containers: title, optional sub, optional action ("See all") | **Exists** (`ui/components.tsx:176`); add a spacing contract only | All home sections | Action on the end side | — | `accessibilityRole="header"` | I4 | Low |
| 8 | `GroupedList` + `ListRow` | Grouped rows with first/last radii and inset hairlines | **Lift** from Expenses v2 (`app/(tabs)/expenses.tsx` row styling) into `ui/` | Alerts, Budgets; Expenses (same look) | Hairline inset by physical side under `rtl` (RN-web lesson) | `surface` + `outline` | Row label unchanged | I2, I4 | Low–medium |
| 9 | `FeedCard` ✅ in place (D-069) | One card style for «لك»: surface + `IconChip` + tone edge + "why" line | **Extract** from `ForYou()` render; ranking untouched | Home | Tone edge on the start side | Tokens | Existing labels and "less" button | I2 | Low |
| 10 | `AskBar` | Search-style entry with suggestion text; direction-isolated user note | **Move** `AskBar()` to `ui/` | Home; possibly the Ask screen header | Isolation for mixed scripts | Tonal surface | Unchanged | I8 | Low |
| 11 | `ScreenHeader` (variant) ✅ (D-069) | One-line Hijri with truncation; pill shrinks to content | **Exists**; layout tweak | All tabs | — | — | Full Hijri text in the a11y label | I7 | Low |

## P2: redesigned blocks (increments H4–H5)

| # | Component | Purpose | Source | Used by | RTL | Dark | A11y | Fixes | Risk |
|---|---|---|---|---|---|---|---|---|---|
| 12 | `MetricTile` | Neutral `IconChip`, label, value, sub, status tone; same tap targets and routes | **Refactor** of local `Tile()` (`index.tsx:789`) | Overview grid | Logical | Tokens | Existing `a11y` strings | I3 | Medium (8 testIDs) |
| 13 | `WeekStrip` ✅ as `WeekBars barHeight` (D-069) | Compact 7-day columns, zero days as dots, today highlighted, tap a day for detail | **Variant** of `WeekBars` (`ui/charts.tsx`) | Home week | Day order follows the locale (as today) | `progress`, `textSubtle`, `accent` | Per-day labels kept | I5 | Low |
| 14 | `CategoryRing` | Quick-bar circle with category tone at one saturation | **Extract** from `QuickBar()` | Home; Quick add | — | Category colours (dark set) | Unchanged | I3 | Low |

## Not needed (considered and rejected)

| Idea | Why not |
|---|---|
| A new chart library | `react-native-svg` + existing `charts.tsx` cover it; no new dependencies |
| Blur or glass on Android | Performance and inconsistency; iOS keeps Liquid Glass only where it exists today (D-028) |
| New brand colours | The formula keeps the existing identity; tones come from the existing palette **[BRAND]** |
| Moving home sections into `src/app/(tabs)/home/` | expo-router would turn them into routes |

## Order of work

1. P0, items 1→4.
2. P1, items 5→6 (H2), then 7→11 (H3).
3. P2, items 12→14 (H4–H5).

Each step goes through review with before/after screenshots in Arabic and English, light and dark.
