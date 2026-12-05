# Foundation Stabilization — Phase 0

**Date:** 2026-12-05. Covers Phase 0 Task 1 (git safety), Task 5 (checks) and Task 6 (Flutter archive), and summarises Task 2 (documentation).

## 1. Git safety (Task 1)

| Check | Result |
|---|---|
| Branch | `claude/great-brown-kz81yw`, tracking `origin/claude/great-brown-kz81yw` |
| Working tree before any change | **Clean**: no staged, unstaged or untracked files; no stashes |
| Local vs remote | Identical: `HEAD` = `origin/…` = `79eb2252e8ec5f8cfbadd03b78ba35818613bcf5` |
| Recoverable checkpoint | **Yes.** `79eb225` is on GitHub, plus a local tag `phase0-baseline`. The tag is not pushed: pushing is limited to this branch |
| How to restore | `git checkout 79eb225 -- <path>` for one file, or `git revert <phase-0 commit>` for everything. Both are non-destructive |
| Uncommitted changes overwritten | None. No `reset`, `checkout --`, `clean` or force push was used |

## 2. Checks actually run (Task 5)

All commands ran in `expo-app/`.

### Baseline (before any change)
| Check | Command | Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | **Exit 0**, no errors |
| Tests | `npx jest --ci` | **29 suites, 477 tests passed**, 0 failed (34.6 s) |
| Expo diagnostics | `npx expo-doctor@latest` (v1.21.9) | **19 of 21 checks passed. 2 could not run: network** |

### Expo Doctor detail
- ✔ Passed:
  - project setup;
  - env files not committed;
  - package.json;
  - Expo config;
  - overridden deps;
  - Hermes V1 regression check;
  - store version requirements;
  - lock file;
  - packages that should not be installed directly;
  - non-CNG field sync;
  - Metro config;
  - native tooling versions;
  - required peer deps;
  - npm version;
  - no duplicate deps;
  - native-module support packages;
  - vector-icons conflict;
  - no legacy global CLI;
  - **packages match the installed Expo SDK**.
- ✖ `Check Expo config schema`: `getaddrinfo ENOTFOUND exp.host`. The container cannot reach Expo's API.
- ✖ `Validate packages against React Native Directory`: "unexpected server response", the same network restriction.
- **These two are environment limits, not project defects.** They should be re-run on a machine with internet access before Phase 1.

The final results after the Phase 0 changes are recorded in [PHASE_0_COMPLETION_REPORT](PHASE_0_COMPLETION_REPORT.md).

## 3. Legacy Flutter project (Task 6)

### Files (109 tracked)
| Path | What |
|---|---|
| `lib/` | Dart source (~7,200 lines): app, application, core, data, domain, l10n, presentation |
| `test/` | 9 Dart test files |
| `android/`, `ios/` | Flutter native host projects |
| `pubspec.yaml`, `pubspec.lock`, `l10n.yaml`, `analysis_options.yaml`, `.metadata` | Flutter project metadata |
| `assets/fonts/` (root) | Fonts declared in `pubspec.yaml`. The Expo app has its own copy in `expo-app/assets/fonts/` |
| `.github/workflows/ci.yml` job `test` | Runs `flutter pub get`, format, analyze and test on every push |

Also Flutter-era, but documentation (kept and labelled in `docs/INDEX.md`): `ARCHITECTURE.md`, `TESTING.md`, `SECURITY.md`, and the Flutter section of `README.md`.

### Can it interfere with Expo builds? (verified)
| Tool | Root of its world | Evidence | Interference |
|---|---|---|---|
| TypeScript | `expo-app/tsconfig.json`, `include` relative to `expo-app/` | Only `.ts`/`.tsx`; no `..` paths | None |
| Metro bundler | Project root `expo-app/` | No `metro.config.js` or `babel.config.js` overrides; no `watchFolders` | None |
| Jest | `expo-app/package.json` `jest.testMatch` = `**/__tests__/**` | Relative to `expo-app/` | None |
| ESLint (new) | `expo-app/eslint.config.js` | Lints `expo-app/` only (116 files) | None |
| Expo prebuild (CNG) | Generates `expo-app/android` and `expo-app/ios` | Root `android/` and `ios/` are siblings of `expo-app/`, not inside it | None |
| `app.json`, `app.config.ts`, `eas.json` | Inside `expo-app/` | `grep` finds no reference to `lib/`, the root `assets/` or `../../` | None |
| EAS Build upload | Run from `expo-app/` | EAS may archive the whole git repository when the project is in a subfolder, which adds ~0.9 MB of Flutter files | **Size only**, no build effect. An `.easignore` could exclude them, but it replaces `.gitignore` for EAS, so it is deferred (not worth the risk now) |
| CI | Separate `test` job | It fails or passes independently of the `expo-app` job | **CI time and noise only** |

**Conclusion:** the Flutter files cannot affect an Expo build, test, typecheck or bundle. The only costs are repository size and a CI job that tests superseded code.

### Proposed archival (NOT executed; needs owner approval, O-8 / ADR-025)
```
git mv lib test android ios pubspec.yaml pubspec.lock l10n.yaml analysis_options.yaml .metadata legacy/flutter-v0.1/
git mv assets legacy/flutter-v0.1/assets          # root fonts used only by pubspec.yaml
# ci.yml: either delete the `test` job or set `working-directory: legacy/flutter-v0.1`
```
- `git mv` keeps the full history (`git log --follow`). Nothing is deleted.
- Fully reversible with one `git revert`.
- `legacy/` is outside `expo-app/`, so every "None" above still holds.

## 4. Documentation (Task 2), summary
- New **`docs/INDEX.md`**: all 50 Markdown files, each labelled **Canonical**, **Reference** or **Historical**, with the precedence rule.
- **Originals preserved.** No document was deleted, moved or rewritten:
  - `README.md` gained one line linking to the index;
  - `ARCHITECTURE.md` gained one line saying it describes the Flutter app.
- **Decision log updated:**
  - `DECISIONS.md` D-066;
  - `docs/DECISION_LOG.md`: ADR-020 accepted, ADR-026 deferred, ADR-027 (lint) accepted, ADR-028 (restore validation) proposed, owner decision O-8 added.
