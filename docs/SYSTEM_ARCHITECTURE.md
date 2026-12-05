# System Architecture

> **Canonical architecture document.** It supersedes the root `ARCHITECTURE.md`, which describes the legacy Flutter v0.1 app and is kept for history.

## 1. Context

Tharwati is a **single-device, offline-only mobile app**:
- no backend, user accounts or third-party SDKs that send data;
- the only optional network path is `expo-updates`, which is off in production builds.

```
┌──────────────────────────── Phone ─────────────────────────────┐
│  Tharwati app (Expo / React Native)                             │
│    UI ── state ── domain ── data ── SQLite file (tharwati.db)   │
│                                                                  │
│  OS services used: biometrics (lock), share sheet (export,      │
│  SMS text in), document picker (restore), haptics, Intl (Hijri) │
└──────────────────────────────────────────────────────────────────┘
        ▲ nothing leaves the device unless the user shares a file
```

## 2. Layers (as built, `expo-app/src`)

| Layer | Responsibility | Rules |
|---|---|---|
| `core/` | Dates (`Day` and `YearMonth` as local values), currencies, amount parsing, digits | Pure. No React, no I/O, no clock |
| `domain/` | Finance engine, analytics, forecasts, insights, guidance, feed ranking, Ask, ledger, backup format | Pure. Inputs → outputs. Every function testable without a DB |
| `data/` | `Db` contract, expo-sqlite driver, migrations, `FinanceRepository` | Only layer that issues SQL. Validates writes (`ValidationError`) |
| `state/` | `AppController` (single store), selectors, assistant, feed state, billing port | Orchestrates repository + domain. Exposes `subscribe` / `getState` |
| `ui/` | Components, theme tokens, i18n, formatting, charts, motion | No SQL. No business rules beyond display |
| `app/` | expo-router screens | Compose `ui/` + selectors; call controller actions |

Dependency direction: `app → ui → state → (domain, data) → core`. `domain` never imports `data`, and `data` imports only types from `domain`.

## 3. State management

- One `AppController` instance is created in `app/_layout.tsx`, with an injected `DbDriver` and clock.
- React reads it through `useSyncExternalStore(c.subscribe, c.getState)` (`ui/AppContext.tsx`).
- Derived values come from **pure selectors** (`state/selectors.ts`), so the UI never recomputes money logic ad hoc.
- Actions are async methods: `addExpense`, `setMonth`, `restoreBackup`, `deleteAllData`, and so on. Each writes through the repository, then reloads the affected slice.
- **Tests construct the controller** with `new AppController(new SqlJsDriver(), () => fixedNow)`. Every flow runs on a real SQLite engine with a frozen clock.

## 4. Navigation

- `app/_layout.tsx` sets the gates in order: fonts → DB status → app lock → `Stack`.
- `Stack.Protected` switches between onboarding and the app on `st.onboarded`.
- `app/(tabs)/_layout.tsx` defines 5 tabs. Tabs draw their own `ScreenHeader` (v2); Settings keeps the native header.
- Modals (expense, goal, debt, asset, quick-add, plus) get an explicit Cancel on iOS.
- Deep-link scheme: `tharwati://` (route paths mirror files; see [API_SPECIFICATION §5](API_SPECIFICATION.md)).

## 5. Build, variants and release

| Profile (`eas.json`) | Variant | Bundle id | Updates |
|---|---|---|---|
| development | preview | `om.tharwati.tharwati.preview` | Dev client |
| preview | preview | `om.tharwati.tharwati.preview` | `ON_LOAD` (QA only) |
| production | production | `om.tharwati.tharwati` | `NEVER` (no network) |

`app.config.ts` derives the update URL from the EAS project id once it exists. **None exists yet**: the project has not been initialised with EAS, and that is the owner's call.

## 6. Cross-cutting concerns

| Concern | Mechanism |
|---|---|
| Localisation | `ui/i18n.ts` (ar, en); explicit `direction` on the root view; `Intl` umalqura for Hijri |
| Money formatting | `ui/format.ts`; new currency signs drawn with bundled fonts (D-038, D-044) |
| Errors | `runGuarded` wraps actions and shows a toast; load errors show a retry screen |
| Accessibility | Labels on every control, `maxFontSizeMultiplier=2`, reduced-motion aware (`ui/motion.tsx`) |
| Performance | One month in memory plus summarised history; `perf.test.ts` guards selector cost |

## 7. Target architecture (incremental, no rewrite)

The current shape is kept. Growth happens by **adding modules behind the same layers**:

```
core/      + money.ts (one home for minor-unit maths, BigInt helpers), fx.ts (rate value type)
domain/    + accounts.ts, transfers.ts, recurrence.ts, fxConvert.ts, cashflowCalendar.ts
data/      schema v4 (additive): accounts, recurring_rules, fx columns  → DATABASE_ARCHITECTURE §5
           repository split by aggregate: settingsRepo, ledgerRepo, planRepo, wealthRepo (facade kept)
state/     controller split into slices behind the same AppController facade
ui/        i18n split per feature (same keys); components.tsx split per component family
platform/  NEW: ports + adapters for OS features (billing, screenCapture, secureKey, notifications,
           shareIntent). Each port has a no-op adapter so tests and Expo Go keep working.
```

**Why ports.** Billing already follows this pattern (`Billing` + `noBilling`). Extending it lets the app:
- add native features only after owner approval;
- keep unit tests free of native modules;
- keep Expo Go working with no-op adapters.

## 8. What is deliberately absent

These are absent by decision (D-002 and the owner rules), not by oversight:
- server;
- user accounts;
- sync;
- analytics SDK;
- crash reporter;
- remote config;
- cloud AI.

Adding any of them is an owner decision, recorded in [DECISION_LOG](DECISION_LOG.md) before any code is written.
