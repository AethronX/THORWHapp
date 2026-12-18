# Tharwati icon system (D-241)

## Library
**Phosphor Icons (MIT)** — one library for the whole app. Evaluated against Lucide (`lucide-react-native` 1.94.0, ISC, outline only)
and Material Symbols (no maintained React Native package; `react-native-material-symbols` is 0.0.1 from 2023). Phosphor wins on:
six weights from one drawing (outline + filled for selected states), coverage for money/category concepts, and the app already uses it.

We do **not** import `phosphor-react-native` at runtime (23 MB package). `scripts/gen-icons.py` copies only the paths we use into
`src/ui/iconPaths.ts` (172 icons), drawn by `react-native-svg`. Vector only, no image icons, identical on iOS and Android.
`@expo/vector-icons` was removed (unused).

## Rules
| Rule | Where it is enforced |
|---|---|
| Screens use semantic names (`edit`, `catFood`), never library names | `IconName` type |
| Default weight = **regular (outline)** | `PhIcon` default; test `iconSystem` |
| Selected tab = **solid** | tab layout (`focused ? 'solid' : 'regular'`) |
| `duotone` only from **20 px** (smaller falls back to outline) | `DUOTONE_MIN`; test |
| Disabled = 38 % opacity on the glyph | `state="disabled"`, `DISABLED_OPACITY`; test |
| Sizes only from `IconSize` (14/16/18/20/24/40/48/72) | review + `visualConsistency` test |
| Direction arrows mirror in RTL; everything else never mirrors | `DIRECTIONAL` set |
| Icons are hidden from screen readers; icon-only buttons carry a label | `IconButton.label` is required by type |
| No ✦ sparkle (reads as an AI feature; the app has none) | test `iconSystem` |
| No text glyphs (▲▼) for direction in shared components | `Delta` uses `arrowUp`/`arrowDown` |

## Meaning map (changes in D-241)
- Automatic logging (bank SMS) → `quick` (lightning). Ask Tharwati → `message`; ask bar → `search`; send → `forward`.
- Insight / tip → `tip` (lightbulb). Haptics → `ciPhone`. Plus → `trophy`. Your plan → `profile`.

## Not yet done
- Chart labels in `lineChart.tsx` and the trend screen still use ▲▼ text inside SVG/strings.
- Spoken labels (`richVsLast`) keep ↑↓ in text; harmless for screen readers but to be reviewed.
- Not checked on a real iOS/Android device.
