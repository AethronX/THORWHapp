# Glass design system (D-231)

One identity for the whole app: translucent panes over a soft ambient light, blur only where a surface sits over content, and solid, readable figures. Code: `expo-app/src/ui/glass/` (`tokens.ts`, `system.tsx`, `parts.tsx`). Colours live in `ui/theme.ts` (`glassTokens`), the only place hex values are allowed.

## Look
| | Light (default) | Dark |
|---|---|---|
| Canvas | warm white / neutral, soft cream + mint aurora | deep forest green, faint emerald aurora |
| Pane | white, translucent | `#1A2622`-based dark green, translucent |
| Border | cool grey hairline + white top rim | fine mint-tinted hairline + brighter top rim |
| Shadow | soft green-tinted | black, deeper |
| Accent | emerald / mint | restrained mint |

## Levels (all numbers in `tokens.ts`)
| Level | Used by | Opacity L/D | Blur | Shadow |
|---|---|---|---|---|
| `card` | `Card`, `Panel`, list groups | .62/.60 | none | card |
| `hero` | goals summary, hero panels | .74/.52 | 40 | float |
| `stat` | `GlassStatCard` (`MetricTile`) | .74/.56 | 28 | card |
| `input` | `Field` / `GlassInput`, note box, date trigger | .70/.50 | none | none |
| `button` | outlined `Button` / `GlassButton`, keypad keys, quick tiles | .60/.42 | none | none |
| `chip` | `GlassNavigation` (range tabs) | .55/.40 | none | none |
| `header` | `StackHero` via `GlassHeader` | .72/.70 | 60 | none |
| `bar` | floating tab bar via `GlassBottomBar` | .66/.72 | 60 | float |
| `modal` | date sheet, `GlassSheet` / `GlassModal` | .88/.90 | 70 | modal |

Radii: `GLASS_RADIUS` = card 20, control 14, sheet 28, pill. No other radius is used by glass surfaces.

## Components
`GlassSurface`, `GlassCard`, `GlassHeader`, `GlassNavigation`, `GlassBottomBar`, `GlassFloatingActionButton`, `GlassStatCard`, `GlassButton`, `GlassInput`, `GlassModal` / `GlassSheet` / `GlassScrim`. Screens use these (or `useGlassLook(level)` for a one-off surface); only `glass/system.tsx` and `glass/parts.tsx` import `expo-blur` (enforced by a test).

## Readability rules
- No blur layer behind a list row or a figure. Cards and inputs are translucent panes only, so long lists scroll without blur cost.
- Figures and the official OMR symbol are drawn in opaque text colours on top of the pane. Positive is green, negative a restrained red.
- AA (4.5:1) is tested for body, muted, primary, positive and negative text on every level over the canvas, the strongest aurora and the solid fallback; hero and stat cards are also tested over the dark hero band (body and muted text).

## Platform behaviour
- **iOS / web:** real blur through `expo-blur` for hero, stat, header, bar and modal. iOS 26 uses native Liquid Glass for the header, bar and FAB where available.
- **Android:** blur is requested only for the floating bar (`dimezisBlurView`). Everything else takes a more opaque pane (`frostMin`) instead of an unreliable blur.
- **Reduce transparency (OS setting):** every level falls back to the solid surface with a hairline and no shadow.
- Touch targets: the add button is 56 dp, controls keep their existing 44 dp minimum.
- RTL / LTR: the bar, navigation and sheets read the layout direction; tested in both.

## Tests
`__tests__/glassSystem.test.tsx` (30): blur set and strengths, radii, shadows, frost fallback, contrast for every level in both themes, solid fallback, 300 cards render with 0 blur layers, RTL/LTR render, blur import location. `glass.test.tsx` keeps the canvas AA checks.

## Not verified
No real iOS or Android device was available. Visual checks are Chromium renders of the web build (`docs/screens/d231-glass/`) and an Android bundle export. Android blur on the bar, Liquid Glass, and scrolling frame rate on a real long list are unverified.
