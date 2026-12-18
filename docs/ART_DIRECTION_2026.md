# Tharwati — Art direction 2026 (D-242)

One sentence: **a calm, precise money app — premium minimalism with Swiss discipline; depth, glass and motion are used only where they make a number easier to read or an action easier to find.**

## Hierarchy of principles (higher wins when two conflict)
| # | Principle | Role in Tharwati | Concrete rule | Where enforced |
|---|---|---|---|---|
| 1 | **Financial clarity & accessibility** | Non-negotiable | One main figure per screen; amounts tabular, 3 decimals for OMR, official ⃁ sign; colour never the only cue (arrow icon + colour) | `Amount`, `Delta`, `colorSystem` + contrast tests |
| 2 | **Premium minimalism** | Primary identity | Ivory canvas, white/emerald surfaces, one accent (gold) used sparingly; no decorative illustrations | theme tokens, `colorSystem` test |
| 3 | **Swiss precision** | Structure | 4-pt spacing scale, 20-pt gutter, type scale only from `Type`, labels left of values in reading order, aligned edges | `Space`/`Type`/`Fin.pad`, `visualConsistency` ratchet |
| 4 | **Bento grid** | Dashboards only | Equal tiles for peer figures (2-up), full width for a figure that needs context; never mixed tile heights in one row | Analytics stats (D-242), home quick stats |
| 5 | **Editorial data visualisation** | Reports | Label lines directly (no legend), mark high/low at their points with icons, one highlighted series, muted axes, no 3-D/gradients beyond a soft area fill | `lineChart`, Analytics trend (legend removed D-242) |
| 6 | **Subtle soft depth** | Elevation | Hairline first, shadow ≤ 6 % tinted brand ink; two levels only (card, overlay) | `Elevation` tokens |
| 7 | **Liquid Glass** | Navigation & layers only | Tab bar, FAB, sheets, sticky header, hero figure; content cards are near-solid; **Reduce Transparency → fully solid** | `glass/*`, `useReduceTransparency` |
| 8 | **Motion-first** | Feedback, not decoration | Durations only from `Motion` (fast 120, base 200, slow 320, stagger 60); one ambient loop (onboarding); all off under Reduce Motion | `Motion` tokens (D-242), `motion.tsx` |
| 9 | **Neo-brutalist accents** | **Rejected** | Heavy borders, raw blocks and clashing colours fight trust and calm in a finance app; the only "bold" accent is the large tabular hero figure | — |

## What we explicitly do not do
- Gradients beyond the brand hero band and a soft chart area fill.
- Glass on content cards that hold numbers (legibility over effect).
- Emoji, ✦ sparkles (no AI in the app), stock illustrations.
- A trend because it is fashionable: every pattern above is tied to a rule and a place.

## Benchmarks used (what we take, not copy)
- **Apple (iOS 26 Liquid Glass)**: glass only for the navigation layer; content stays solid.
- **Wise**: transparency — every figure explains itself (`InfoTip`, «كيف انحسب؟»).
- **Revolut**: bento summary tiles; one hero number.
- **Monzo**: plain language, warm tone, clear budget states.
- **Linear**: precision — one spacing scale, one motion curve, no exceptions without a decision.
Research note: done from prior design knowledge and the official platform guidance already in `docs/`; live browsing of current award sites is blocked in this environment.

## Applied in D-242
- Analytics: the three quick figures became a Bento group (2 equal tiles + 1 full-width with context).
- Analytics trend: legend removed; the average is labelled on its line; high/low marks use the icon set instead of ▲▼ glyphs.
- Motion: one token set; Reveal, week stamp pop, celebration and onboarding breathing now use it.
- Style-number ratchet lowered 141 → 135.

## Not yet applied (next)
- Home "rich" mode: converge the quick-stat row with the Analytics bento tiles (same component).
- Glass audit on device (blur cost on low-end Android, B-09).
- Remaining raw numbers in RichHero / HomeTop / TrendScreen / ShareCard.
