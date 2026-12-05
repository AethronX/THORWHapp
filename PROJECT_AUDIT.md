# PROJECT_AUDIT — Tharwati (ثروتي)

**Status:** Discovery only. No code, schema or data was changed to write this audit.
**Audited:** branch `claude/great-brown-kz81yw` at `95d517f` (2026-12-03), 82 commits.
**Method:** I read the code, config, tests, CI and existing docs, and ran the project's own checks:
- `npx tsc --noEmit` → **clean**
- `npx jest --ci` → **29 suites, 477 tests, all passing** (35.7 s)

No device, store build or real-user data was used. Every claim below is traceable to a file path.

Companion documents (all in `docs/`):
- [PRODUCT_VISION](docs/PRODUCT_VISION.md)
- [MASTER_PRODUCT_BLUEPRINT](docs/MASTER_PRODUCT_BLUEPRINT.md)
- [SYSTEM_ARCHITECTURE](docs/SYSTEM_ARCHITECTURE.md)
- [DATABASE_ARCHITECTURE](docs/DATABASE_ARCHITECTURE.md)
- [FINANCIAL_ENGINE_SPEC](docs/FINANCIAL_ENGINE_SPEC.md)
- [DESIGN_SYSTEM](docs/DESIGN_SYSTEM.md)
- [SECURITY_ARCHITECTURE](docs/SECURITY_ARCHITECTURE.md)
- [AI_ARCHITECTURE](docs/AI_ARCHITECTURE.md)
- [API_SPECIFICATION](docs/API_SPECIFICATION.md)
- [IMPLEMENTATION_ROADMAP](docs/IMPLEMENTATION_ROADMAP.md)
- [TESTING_STRATEGY](docs/TESTING_STRATEGY.md)
- [DECISION_LOG](docs/DECISION_LOG.md)

---

## 1. What the project is today (STEP 1 — inventory)

### 1.1 Two codebases in one repository

| Path | What it is | Size | Status |
|---|---|---|---|
| `expo-app/` | **The live product.** Expo SDK 57 / React Native 0.86.3 / React 19.2.3 / TypeScript ~6.0.3 (`strict: true`) | 85 source files, ~16,000 lines in `src/` | Active; all recent work is here |
| `lib/`, `test/`, `android/`, `ios/`, `pubspec.yaml`, `l10n.yaml` | **Legacy Flutter v0.1** (Dart, sqflite) | ~7,200 lines of Dart, 9 test files | Superseded by owner decision D-019 (rebuild in Expo). Still built and tested in CI |

### 1.2 Framework and versions (`expo-app/package.json`, `app.json`)

| Area | Version / setting |
|---|---|
| Runtime | `expo ~57.0.27`, `react-native 0.86.3`, `react 19.2.3`, React Compiler on (`experiments.reactCompiler`) |
| Navigation | `expo-router ~57.0.25`, typed file routes under `src/app/` |
| Storage | `expo-sqlite ~57.0.4` (device); `sql.js` (tests, the same SQLite engine) |
| Animation | `react-native-reanimated 4.5.1`, `react-native-worklets 0.10.1` |
| Security | `expo-local-authentication` (biometric / passcode lock) |
| Files | `expo-file-system`, `expo-sharing`, `expo-document-picker` (backup/export/restore) |
| Updates | `expo-updates` with `checkAutomatically: NEVER` in production; `ON_LOAD` only for the `preview` variant |
| Tests | `jest ~29.7`, `jest-expo ~57`, `@testing-library/react-native ^13.3` |
| Identity | Android package and iOS bundle `om.tharwati.tharwati` (`.preview` for QA). App version 0.9.0; npm package 0.1.0 |

### 1.3 Folder architecture (`expo-app/src`)

```
core/    pure primitives: dates, currency (26 ISO currencies), amountParser, digits, keypad, percent, countries
domain/  pure finance + intelligence: financeEngine, analytics, forecast, insights, smart, guidance,
         principles, persona, feed, ask, search, ledger, investing, wealth, moneyMachine, seasons,
         profile, backup, smsParse, textEntry, plus, models
data/    db.ts (driver contract), expoDb.ts (expo-sqlite), schema.ts (migrations v1–v3), repository.ts
state/   appController.ts (single store), selectors.ts, assistant.ts, feed.ts, billing.ts
ui/      components, charts, theme, i18n (ar+en), format, icons, motion, toast, lock, Guidance, Quiz, …
app/     expo-router screens (5 tabs + 20 stack/modal routes)
```

The direction of dependencies is clean: `ui/app → state → domain/data → core`. **Domain files import no React and do no I/O.** This is the strongest property of the codebase.

### 1.4 Screens and navigation (`src/app/_layout.tsx`, `src/app/(tabs)/_layout.tsx`)

- **Tabs (5):** Home `index`, Expenses, Analytics, Goals, Settings.
- **Stack screens:** income, budgets, categories, profile, wealth, principles, persona, invest, holding/[id], plan, why, money, ask.
- **Modals:** expense/[id], goal/[id], debt/[id], asset/[id], quick-add, plus.
- **Onboarding** sits behind `Stack.Protected guard={!st.onboarded}`; the app behind `guard={st.onboarded}`.
- **Root gates, in order:** fonts → DB load (loading / error-with-retry) → app lock → navigator.
- **Deep-link scheme:** `tharwati://`.

### 1.5 Database (`src/data/schema.ts`)

SQLite schema version **3**, tracked with `PRAGMA user_version`.
- **Migrations:** additive only; all run in one transaction. A newer database is refused (`NewerSchemaError`), never wiped.
- **Tables:** settings, categories, expenses, incomes, budgets, goals, goal_contributions (v1); debts, debt_payments, assets, plus `goals.paused` (v2); holdings, holding_txs (v3).
- **Integrity:** money columns are `INTEGER` with `CHECK` constraints, `foreign_keys = ON`, and 6 indexes.
- **Details:** [DATABASE_ARCHITECTURE](docs/DATABASE_ARCHITECTURE.md).

### 1.6 Authentication

There are **no user accounts, by design** (D-002: local-only, no backend). The app lock (`src/ui/lock.tsx`) delegates to the OS:
- Face ID, fingerprint or passcode through `expo-local-authentication`;
- asked on cold start and after more than 60 s in the background;
- an iOS privacy cover hides the app-switcher snapshot (`privacyCover`);
- no secret is stored by the app.

### 1.7 API integrations

**None.**
- `grep` finds no `fetch`, `XMLHttpRequest`, `axios` or `WebSocket` in `src/`.
- The only network-capable module is `expo-updates`, which is off in production.
- Billing is an interface with a no-op implementation (`state/billing.ts`, `noBilling`); `PlusConfig.enabled = false`.
- `.env.example` lists variable *names* only and states that none are needed.
- **No secrets are in the repository.**

### 1.8 Financial calculations

All in `src/domain/` (pure, tested), documented in `docs/FINANCE_FORMULAS.md`:
- **Amount input:** integer minor units, parsed from strings with no float step (`core/amountParser.ts`).
- **Core engine (`financeEngine.ts`):** future value, required monthly saving (rounded up), emergency fund, debt payoff, goal pace, real value.
- **Investments ledger (`ledger.ts`):** quantity × price uses **BigInt** `mulDivRound`. This was fixed after THARWATI_AUDIT F-01.
- **Analytics (`analytics.ts`, `forecast.ts`):** month-end forecast, safe-to-spend, health score, budget run-out.
- **Behaviour (`smart.ts`):** recurring detection, unusual expense, weekday pattern.
- **Floats appear in projections only.** They are rounded once to integer minor units and labelled as estimates ([FINANCIAL_ENGINE_SPEC §3](docs/FINANCIAL_ENGINE_SPEC.md)).

### 1.9 Reusable components and design system

- **Components:** `ui/components.tsx`:
  - `T` (typography), `Button`, `IconButton`, `Card`, `Row`, `Screen`, `Fab`, `EmptyState`;
  - `AnimatedAmount`, `MonthSwitcher`, `ScreenHeader`, `SectionHeader`.
- **Charts:** `ui/charts.tsx` (donut, bars, `ProgressRing`).
- **Other UI pieces:** `Chips`, `DateField`, `InlineEditor`, `Guidance`, `Quiz`, `toast`, `motion`, `icons` (Phosphor duotone, extracted locally).
- **Tokens:** `ui/theme.ts`: palette light/dark, `Type`, `Space`, `Radii`, `Elevation`, `Fonts`.
- **Contrast checks:** `__tests__/designSystem.test.ts` checks contrast in code.
- **Design rationale:** `docs/DESIGN_SYSTEM.md` (Arabic).

### 1.10 Tests (`expo-app/__tests__`)

29 suites, 477 tests:
- **Domain unit tests:** finance engine, analytics, forecast, ledger, investing, smart, persona, principles, guidance, ask, feed, search, smsParse, textEntry, backup, plus, wealth, moneyMachine.
- **Data tests:** run on a real SQLite engine through sql.js: data, dataV2, restore, dst.
- **Controller integration tests.**
- **UI render tests:** `ui.test.tsx`.
- **Design-system contrast tests.**
- **A performance test.**
- **CI:** `.github/workflows/ci.yml` runs `tsc` and `jest` for expo-app, and the Flutter job.

### 1.11 Known technical debt

| ID | Debt | Where |
|---|---|---|
| TD-01 | Legacy Flutter app still in the repo and in CI. It duplicates the product, and CI time is spent on dead code | root `lib/`, `ci.yml` job `test` |
| TD-02 | Documentation sprawl: ~40 Markdown files with overlapping scope; `ARCHITECTURE.md` describes the Flutter app | root, `docs/` |
| TD-03 | No lint config. `npx expo lint` cannot run here; THARWATI_AUDIT F-13 is open | `expo-app/` |
| TD-04 | Very large files: `i18n.ts` 1,782 lines, `(tabs)/index.tsx` 830, `repository.ts` 792, `components.tsx` 643, `appController.ts` 503 | `src/` |
| TD-05 | One app currency per data set (D-005/D-054). Only holdings carry their own currency, and there is no conversion | `repository.ts`, `schema.ts` |
| TD-06 | Income is recorded per **month**, not per day (D-007). This limits cash-flow timing | `incomes.month` |
| TD-07 | `smsParse.ts` is written and tested but **not wired** to any screen | `src/domain/smsParse.ts` |
| TD-08 | No real-device QA has been run. THARWATI_AUDIT F-14 is a launch blocker | `docs/THARWATI_QA.md` |
| TD-09 | Decision numbering gap (no D-053). The decision log is half English, half Arabic | `DECISIONS.md` |
| TD-10 | Web preview needs a hand-made copy that stubs `expoDb.ts`. There is no web driver | screenshot pipeline |

---

## 2. Classification of every major area (STEP 2)

Legend: ✅ Existing and working · 🟡 Existing but incomplete · ❌ Missing · 🔧 Requires refactoring · 🔒 Requires security review.
An area can carry more than one mark.

| # | Area | Class | Evidence and notes |
|---|---|---|---|
| 1 | Framework and build (Expo 57, EAS profiles, variants) | ✅ | Typecheck clean; `eas.json` has development, preview and production; the preview variant uses a separate bundle id |
| 2 | Navigation (expo-router, tabs, protected stacks) | ✅ | `_layout.tsx` files; onboarding guard |
| 3 | Arabic and English, RTL | ✅ 🔧 | Explicit `direction` per locale; Hijri via `Intl` umalqura; Arabic-Indic digits optional. `i18n.ts` is one 1,782-line file (TD-04) |
| 4 | Money representation (integer minor units) | ✅ | `amountParser.ts`, schema `CHECK`s, `MAX_MAJOR_AMOUNT` keeps values far below 2^53 |
| 5 | Multi-currency | 🟡 | 26 currencies with ISO exponents; OMR is the default. **One ledger currency**, locked after the first record. Holdings keep their own currency; totals are shown per currency and never converted. No FX, no per-transaction currency |
| 6 | Expenses, categories, search and filters | ✅ | Categories with history are archived, not deleted (D-009) |
| 7 | Income | 🟡 | Per month only (TD-06); no pay-day timing per entry |
| 8 | Budgets | ✅ | Per-category monthly limits, run-out forecast (D-062) |
| 9 | Goals | ✅ | Contributions ledger, pace, ETA, pause |
| 10 | Debts and payments | 🟡 | Tables and payoff maths exist. Open product question: does a loan payment count as an expense? |
| 11 | Assets and net worth | ✅ | Manual values, flagged as estimates (D-034) |
| 12 | Investments ledger | ✅ | BigInt money maths, per-holding currency, decision journal. Education only, no advice (D-050) |
| 13 | Accounts / wallets / transfers | ❌ | No accounts table: no cash vs bank vs card, no balances, no transfers |
| 14 | Recurring and scheduled transactions | 🟡 | *Detected* from history (`smart.ts`); no stored recurring rules |
| 15 | Bank-message (SMS) import | 🟡 | Pure parser plus tests; not wired to the UI (TD-07) |
| 16 | Receipts / attachments / tags / splits | ❌ | Not present |
| 17 | Reminders and notifications | ❌ | None; the audit confirms the app uses no notifications |
| 18 | Analytics and insights | ✅ | Forecast, safe-to-spend, health score, patterns, calendar |
| 19 | On-device "intelligence" (guidance, feed, Ask, persona, principles) | ✅ 🔧 | Deterministic and explainable; Ask is rule-based Q&A. Large selector and assistant files |
| 20 | Zakat | ❌ | Not present. Needs scholarly-sourced rules before any design |
| 21 | Backup, export and restore | ✅ 🔒 | JSON and CSV with CSV-injection guard. Restore verifies, then commits. **Backup files are plaintext** |
| 22 | Authentication / app lock | ✅ 🔒 | OS biometrics. The lock flag is a plain setting, so the lock is a UI gate, not encryption |
| 23 | Database at rest | 🔒 | **Not encrypted** (THARWATI_AUDIT F-05; SQLCipher pending approval). The iOS database is included in iCloud and iTunes backups (F-06) |
| 24 | Screen capture on Android | 🔒 | No `FLAG_SECURE` (F-02 open; needs a new dependency and owner approval) |
| 25 | OTA updates | 🔒 | Production `NEVER`. Preview checks `ON_LOAD`. No update code-signing configured |
| 26 | Billing (Tharwati+) | 🟡 | Interface plus a no-op; master switch off; **awaiting owner approval** |
| 27 | External APIs / bank integrations | ❌ (by policy) | None. Must not be invented (owner rule) |
| 28 | Server, accounts, sync | ❌ (by policy) | Local-only (D-002). Out of scope unless the owner decides otherwise |
| 29 | Design system | ✅ 🔧 | Tokens and contrast tests; v2 patterns (D-064/65). `components.tsx` should be split |
| 30 | Tests (unit, integration, UI) | ✅ | 477 passing; real SQLite in tests |
| 31 | Tests (device E2E, accessibility on device, lint) | ❌ | No E2E harness, no lint, no device QA (F-13, F-14) |
| 32 | CI | ✅ 🔧 | Runs both apps; the Flutter job tests superseded code (TD-01) |
| 33 | Legacy Flutter app | 🔧 | Duplicate module. Archive candidate; **deleting it needs owner approval** |
| 34 | Documentation | 🔧 | Sprawl (TD-02). This audit adds a canonical set and an index instead of deleting anything |

---

## 3. Architecture against the blueprint (STEP 4)

The blueprint ([MASTER_PRODUCT_BLUEPRINT](docs/MASTER_PRODUCT_BLUEPRINT.md)) targets a bilingual, GCC-wide, multi-currency "financial life" platform that stays private and honest.

### 3.1 What already fits

- **Layering is right for growth.** A pure `domain/` with no I/O means new engines can be added and tested without touching UI or storage.
- **The money discipline is right.** Integer minor units, string parsing, BigInt where products can overflow, additive migrations, and refusal of newer schemas.
- **Privacy by construction.** No network code, no secrets, and no tracking. This is a real differentiator, and it is cheap to keep.
- **Intelligence is explainable.** Every number has a "why" screen. This matches the blueprint's AI principles without a model.

### 3.2 Gaps, ranked by how much of the blueprint they block

| Rank | Gap | Blocks | Size |
|---|---|---|---|
| G1 | **Single ledger currency** (no per-transaction currency, no FX) | "Multi-currency, GCC" — the central market promise | Medium. Additive schema v4 plus engine work |
| G2 | **No accounts or wallets** | Balances, transfers, card vs cash, reconciliation with bank statements | Medium. New tables; UI touches recording |
| G3 | **Database not encrypted; Android screenshots open** | "Bank-grade" trust claims; store review for a finance app | Medium. New dependencies plus a careful copy-migrate |
| G4 | **No device QA or E2E** | Any public release | Process, plus one E2E tool |
| G5 | **Income per month only; no recurring rules** | Accurate cash-flow forecasting and pay-day timing | Small–medium |
| G6 | **Large central files** (`i18n`, `index.tsx`, `repository`, `appController`) | Team scaling and merge conflicts | Small, mechanical, behaviour-preserving |
| G7 | **Two codebases and doc sprawl** | Onboarding new engineers; CI cost | Small; needs owner approval to archive |
| G8 | **No reminders** | Habit loops (bill due, goal check-in) | Small. Local notifications only; no server |

### 3.3 Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| A currency migration corrupts history (for example, rescaling OMR's 3 decimals to SAR's 2) | Medium if done naively | Severe | Store the original amount, its currency and the converted base amount; never rescale existing rows; schema v4 is additive only ([DATABASE_ARCHITECTURE §5](docs/DATABASE_ARCHITECTURE.md)) |
| A SQLCipher migration loses data | Low–medium | Severe | Copy-then-verify-then-swap; keep the plaintext file until verification passes; test on a device; behind a flag |
| Store rejection or user distrust from unverifiable "secure" or "AI" claims | Medium | High | Copy only claims what is implemented (THARWATI_AUDIT §3); SECURITY_ARCHITECTURE lists exact controls |
| Scope creep toward bank linking or cloud AI | Medium | High (violates owner rules, privacy) | Explicit non-goals; every such item is gated on an owner decision in DECISION_LOG |
| Floating point leaks from projections into stored money | Low | High | Rule: only `domain/financeEngine` projection helpers may use floats; results are rounded once; stored values come only from `parseAmount` or integer maths (FINANCIAL_ENGINE_SPEC §3) |
| New Expo SDK breaks APIs | High per SDK | Medium | Pin SDK; upgrade on a branch with the full test suite plus a device smoke test |

### 3.4 Dependencies (what must come before what)

```
Owner approvals ──┬─> FLAG_SECURE, SQLCipher, secure-store (new deps)
                  ├─> Archive Flutter app
                  └─> Billing products
Lint + file splits (no behaviour change) ──> every later phase (smaller diffs)
Schema v4: accounts + currency columns ──> FX engine ──> multi-currency UI ──> GCC country packs
Income-by-day + recurring rules ──> cash-flow calendar ──> reminders (local notifications)
Device QA + E2E smoke ──> any public release
```

---

## 4. Proposed incremental plan (STEP 5, summary)

The full plan, with exit criteria, is in [IMPLEMENTATION_ROADMAP](docs/IMPLEMENTATION_ROADMAP.md). Each phase is a set of small PR-sized steps. **No phase deletes a feature, and none rewrites a working module.**

| Phase | Theme | Needs owner approval for |
|---|---|---|
| 0 | Foundations: lint, file splits, docs index, CI hygiene. No behaviour change | Archiving the Flutter app (move to `legacy/` or remove from CI) |
| 1 | Security hardening: Android FLAG_SECURE when the lock is on; encrypted DB (SQLCipher); optional password-encrypted backups | New native dependencies |
| 2 | Multi-currency foundation: schema v4 (accounts, per-transaction currency, stored FX rate and base amount); conversion engine; UI | Default FX source (manual only vs bundled pegs) |
| 3 | Cash-flow fidelity: income by day, recurring rules, transfers, the loan-payment decision | Loan-payment-as-expense rule |
| 4 | Intelligence v2 (on-device only): cash-flow calendar, local reminders, wire SMS share-to-add, a richer Ask | Local notifications dependency |
| 5 | GCC readiness and release: country packs, English polish, device QA, store listing, billing | Billing, store submission |

---

## 5. What I need from you before implementation

1. **Approve or reject the plan order** (Phase 0 → 5).
2. **Flutter app:** archive (move to `legacy/`, drop it from CI) or keep it as is?
3. **New native dependencies** for Phase 1 (`expo-screen-capture`, `expo-secure-store` plus SQLCipher): yes or no?
4. **FX rates:** manual entry only, or also bundled official GCC peg values (verified against central-bank sources before shipping)?
5. **Loan payments:** count as an expense in the month, or only reduce the debt?
6. **Billing:** still pending from earlier. It stays off until you say yes.

Nothing in this list has been done. Per the assignment, I stop here.
