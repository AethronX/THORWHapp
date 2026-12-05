# Code Quality Plan — Phase 0

**Date:** 2026-12-05. Covers Phase 0 Task 3: ESLint compatibility, a safe lint configuration, and large-file modularization.
**No source file was split or reformatted in Phase 0.**

## 1. ESLint compatibility with Expo SDK 57

| Question | Finding |
|---|---|
| What does Expo SDK 57 itself install? | `node_modules/expo/node_modules/@expo/cli/build/src/lint/ESlintPrerequisite.js` requires **`eslint@^9.0.0`** and **`eslint-config-expo`**. `expo/bundledNativeModules.json` pins **`eslint-config-expo ~57.0.2`** |
| Config format | Flat config. Expo's template: `static/template/eslint.config.js` (`eslint-config-expo/flat` + `ignores`) |
| TypeScript 6.0 | `@typescript-eslint` 8.x (pulled in by eslint-config-expo 57.0.2) linted the whole project with no unsupported-version warning |
| Network | `npx expo install` needed `EXPO_OFFLINE=1`, because `exp.host` is unreachable here; the npm registry is reachable |

### Installed (dev dependencies only)
- `eslint 9.39.5` (range `^9`)
- `eslint-config-expo 57.0.2` (range `~57.0.2`)
- **Lockfile check:** each of the 1,100 existing `package-lock.json` entries was compared before and after:
  - 0 versions changed;
  - 0 `dev` flags changed;
  - only the root entry gained `devDependencies`;
  - 233 new packages were added (the ESLint tree).
- `npm ci --dry-run` against the new lockfile: exit 0.

### Configuration (`expo-app/eslint.config.js`)
- Expo's template with rules unchanged.
- Ignores `dist/*`, `web-build/*`, `.expo/*` and `scripts/*` (the generator scripts are not app code).
- Script: `npm run lint` → `expo lint`.
- **CI:** a `Lint (report only)` step with `continue-on-error: true`. `tsc` and `jest` remain the only blocking gates.

## 2. Lint findings (baseline, 116 files)

**38 errors, 50 warnings.**

| Count | Rule | Severity | Where | Assessment |
|---|---|---|---|---|
| 35 | `react-hooks/refs` | error | `ui/motion.tsx` (16), `app/onboarding.tsx` (15), `app/_layout.tsx` (5) | Reading or writing `ref.current` during render: `Animated.Value` refs, onboarding step refs, and **app-lock gating refs** (`lockOn.current = st.appLock`; `checkedAtStart.current` read in the render that decides whether to show the lock screen) |
| 3 | `react-hooks/set-state-in-effect` | error | `_layout.tsx:70`, `income.tsx:19`, `motion.tsx:42` | Synchronous `setState` in an effect |
| 20 | `import/no-duplicates` | warning | Mostly tests | Two imports from one module |
| 15 | `import/first` | warning | Tests (`jest.mock` before imports) | Intentional jest pattern |
| 12 | `@typescript-eslint/no-require-imports` | warning | Font and asset `require` in `_layout.tsx`; tests | Required by Metro asset loading |
| 2 | `@typescript-eslint/no-unused-vars` | warning | `__tests__/perf.test.ts:8`, `app/(tabs)/settings.tsx:259` | Dead identifiers |
| 1 | `@typescript-eslint/array-type` | warning | `data/schema.ts:10` | Style |

### Why the 38 errors were NOT fixed in Phase 0
- They are the **React Compiler rules** (`eslint-plugin-react-hooks` v7). The app enables the compiler (`app.json → experiments.reactCompiler: true`).
- Fixing them means changing when refs are read or written and when state is set: in animations, in onboarding, and **in the app-lock decision**. That is a runtime behaviour change, which Phase 0 forbids ("If a proposed change creates regression risk, stop and report").
- **Security note:** the lock gate reads `checkedAtStart.current` during render.
  - The React Compiler normally skips components that break its rules, so behaviour today is as tested.
  - But this is exactly the code a lock-bypass review must examine.
  - **Recommendation:** fix `_layout.tsx` first, in its own PR, with UI tests covering:
    - cold start with the lock on;
    - background for 60 s or less, and for more than 60 s;
    - privacy cover;
    - the lock turned off mid-session.

### Fix order (each a separate reviewed PR, tests first)
1. `_layout.tsx`: move lock gating to state or `useSyncExternalStore`; keep the privacy-cover behaviour (security-relevant).
2. `ui/motion.tsx`: use Reanimated shared values, or `useState(() => new Animated.Value())` instead of refs read in render.
3. `app/onboarding.tsx`: the same pattern.
4. `income.tsx`: derive state instead of setting it in an effect.
5. Warnings: remove unused identifiers; merge duplicate imports; for jest `import/first` and asset `require`, add file-scoped overrides rather than code changes.
6. When errors = 0: drop `continue-on-error` and make lint a CI gate.

## 3. Large files: modularization plan (analysis only)

Importer counts are taken from `import … from '…/<module>'` across `src/` and `__tests__/`.

| File | Lines | Exports | Importers | Shape | Proposed split | Risk |
|---|---|---|---|---|---|---|
| `ui/i18n.ts` | 1,782 | 2 (`STRINGS`, `Strings`) | 9 (6 src, 3 tests) | `const en = {…}` (L30–922); `type Strings = typeof en`; `const ar: Strings = {…}` (L928–1781) | `ui/i18n/en/<feature>.ts` + `ar/<feature>.ts`, spread into `en` and `ar`; keep `STRINGS` and `Strings` from `ui/i18n/index.ts` | **Medium:** `Strings = typeof en` is what gives Arabic/English key parity. Spreads must keep literal and function types. Gate: a type test that `ar` still satisfies `Strings`, plus a key-count test |
| `(tabs)/index.tsx` | 830 | 1 (route) | 0 (router) | Home plus about 12 local sections | `app/(tabs)/home/` is NOT allowed (it would create routes). Use `src/ui/home/*.tsx` for sections | Low–medium: testIDs must stay identical (`ui.test.tsx` uses them) |
| `data/repository.ts` | 792 | 3 | 5 (1 src, 4 tests) | One class, about 50 methods | Per-aggregate modules behind the same `FinanceRepository` facade (composition) | Medium: transactions span aggregates (`completeOnboarding`, `restoreTables`); keep those in the facade |
| `ui/components.tsx` | 643 | 26 components | **35** src files | Flat list | `ui/components/<family>.tsx`, re-exported from `ui/components.tsx` (barrel), so zero import changes | Low with a barrel |
| `state/appController.ts` | 503 | 5 | 16 (9 src, 7 tests) | One class: load, actions, prefs | Internal slice helpers; public class unchanged | Medium: state shape is used by every selector |
| `app/invest.tsx` | 463 | 1 (route) | 0 | Several calculators | `src/ui/invest/*` | Low |
| `ui/charts.tsx` | 399 | 8 | 3 | Charts | Keep as is | — |
| `domain/smart.ts` | 380 | 12 | 6 | Pattern detectors | Keep (cohesive) | — |
| `state/selectors.ts` | 375 | 33 | 20 (16 src, 4 tests) | Pure selectors | Group by area behind a barrel; later | Low |

### Rules for any split (binding)
1. One file per PR. Use a barrel re-export so no importer changes in the same PR.
2. No logic edits in a move PR. The diff is moves only. `tsc`, `jest` and lint counts must not get worse.
3. Never put non-route modules under `src/app/` (expo-router treats every file there as a screen).
4. Keep every `testID` stable.

### Recommended order
1. `components.tsx`: lowest risk, highest benefit (35 importers, merge conflicts).
2. `(tabs)/index.tsx` sections.
3. `i18n.ts`, with the parity type test first.
4. Repository and controller: only when Phase 2 needs them, because they are touched anyway for schema v4.
