# Visual consistency — audit and enforcement (D-241)

## What already exists (single source of truth: `src/ui/theme.ts`)
Colour primitives + semantic tokens (light/dark), `Type` scale, `Space`, `Radii`, `Elevation`, `IconSize`, `MIN_TAP`, glass tokens,
motion helpers (`motion.tsx`, reduced-motion aware). Existing guards: no colour literals outside the theme (`colorSystem` test),
route/file size rules (`structure` test), i18n key parity, RTL tests.

## Measured gap
Raw numbers for spacing, type size, radius and duration outside the token files: **141 in 33 files**.
Most are in purpose-drawn surfaces (charts, share card, hero). Top files:

| File | Raw numbers |
|---|---|
| `src/features/home/ShareCard.tsx` | 16 |
| `src/features/home/rich/RichHero.tsx` | 13 |
| `src/features/home/rich/TrendScreen.tsx` | 13 |
| `src/features/home/rich/RichSections.tsx` | 11 |
| `src/ui/premium.tsx` | 11 |
| `src/ui/lineChart.tsx` | 9 |
| `src/features/home/HomeTop.tsx` | 6 |
| `src/features/home/Celebration.tsx` | 5 |
| `src/features/home/TodayCard.tsx` | 5 |
| `src/features/onboarding/OnboardingScreen.tsx` | 5 |

## Enforcement added
`__tests__/visualConsistency.test.ts` + `fixtures/styleLiteralBaseline.json`: the count per file may only go **down**.
A new file cannot add any raw spacing/type/radius/duration number. Lower the baseline when a file is cleaned.

## Next steps (proposed, not done)
1. Replace the literals in the top 10 files with tokens (biggest visual risk first: RichHero, HomeTop, RichSections, TrendScreen).
2. Add a `Motion` token object (durations/easing) and move remaining `duration:` numbers to it.
3. Screenshot regression: the web screenshot set in `docs/screens/d241-icons/` is the visual baseline; automate pixel diff when CI can run Chromium.
4. Device pass (iOS + Android, light/dark, AR/EN) — not possible in this environment.
