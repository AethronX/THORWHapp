# API Specification

Tharwati has **no network API**: no server exists and none is planned without an owner decision (D-002). This document specifies the **internal contracts** that the app's modules, tests and future platform adapters depend on, plus the file and deep-link formats that cross the app boundary.

## 1. Storage driver contract — `src/data/db.ts`

```ts
type SqlValue = string | number | null;
interface RunResult { lastInsertRowId: number; changes: number }
interface DbExecutor {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<RunResult>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  first<T>(sql: string, params?: SqlValue[]): Promise<T | null>;
}
interface Db extends DbExecutor {
  transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>; // commit on resolve, rollback on throw
  close(): Promise<void>;
}
interface DbDriver { open(): Promise<Db>; destroy(): Promise<void> }
```

**Implementations:**
- `expoDbDriver` (device);
- `SqlJsDriver` (tests).

A future encrypted driver (SQLCipher) must implement the same interface.

## 2. Repository — `src/data/repository.ts` (`FinanceRepository`)

All SQL lives here. Methods validate input and throw `ValidationError` (or `LedgerError` for the ledger) on bad data.

| Group | Methods |
|---|---|
| Settings | `loadSettings()`, `setSetting(key, value, tx?)`, `completeOnboarding({...})` |
| Expenses | `expensesFor(month)`, `expensesBetween(from, to)`, `expensesUntil(month, day)`, `addExpense(e)`, `updateExpense(e)`, `deleteExpense(id)`, `monthlyTotals(last, count)` |
| Categories | `categories(includeArchived?)`, `addCategory(name, icon?)`, `renameCategory(id, name)`, `removeCategory(id)` → archived if it has history |
| Income | `incomesFor(month)`, `addIncome(month, minor, label?)`, `updateIncome(e)`, `deleteIncome(id)` |
| Budgets | `budgets()`, `setBudget(categoryId, limitMinor \| null)` |
| Goals | `goals()`, `updateGoal(...)`, `deleteGoal(id)`, `setGoalPaused(id, paused)`, contributions |
| Debts | `debts()`, `addDebt(...)`, `deleteDebt(id)`, payments |
| Assets | `assets()`, `addAsset(...)`, `updateAsset(...)`, `deleteAsset(id)` |
| Ledger | `holdings()`, `holdingTxs()`, `addHolding(...)`, `setHoldingPrice(id, minor \| null, day)`, `deleteHolding(id)`, `addHoldingTx(t)`, `deleteHoldingTx(id)` |
| Backup | `exportTables()`, `restoreTables(tables)` (verified, atomic) |

**Conventions:**
- Amounts are integer minor units.
- Days are `YYYY-MM-DD` and months are `YYYY-MM`, as local calendar values.
- Timestamps are UTC milliseconds from the injected clock.

## 3. Application controller — `src/state/appController.ts`

- **Read:** `subscribe(listener)`, `getState(): AppState`.
- **Lifecycle:** `init()`, `onResumed()`, `dispose()`.
- **Actions:**
  - recording: add, edit and delete for expenses, income, goals, contributions, debts, assets, holdings;
  - navigation: `setMonth`;
  - preferences: `setLocale`, `setThemeMode`, `setAppLock`, `setHideAmounts`, `setHaptics`, `setArabicDigits`, `setClassicSign`, `setCountry`, `setProfile`;
  - intelligence: `dismissGuidance`, `feedLearn`, `feedReset`;
  - Plus: `buyPlus`, `restorePlus`;
  - data: `restoreBackup(text)`, `deleteAllData()`.
- **Selectors** (`src/state/selectors.ts`) are pure functions of `AppState`. Examples: `safeToSpend`, `monthEndForecast`, `budgetOutlooks`, `upcoming`, `guidance`, `persona`, `wealth`, `moneyMachine`. The UI must use these rather than recompute.

## 4. Platform ports

| Port | Interface | Implementation today | Planned adapter (owner approval) |
|---|---|---|---|
| Billing | `Billing { available; prices(); purchase(id); restore() }` — `src/state/billing.ts` | `noBilling` (nothing can be bought) | StoreKit / Play Billing (for example `expo-iap`) |
| Lock | `canUseLock()`, `authenticate(prompt, cancel)` — `src/ui/lock.tsx` | `expo-local-authentication` | — |
| Screen capture | `setSecure(on: boolean)` | — | `expo-screen-capture` |
| Secure key | `getOrCreateDbKey(): Promise<string>` | — | `expo-secure-store` |
| Notifications | `schedule(id, at, title, body)`, `cancel(id)` | — | Local notifications only |
| Share intake | `onSharedText(cb)` | — | Share extension / intent filter |

Every port ships a **no-op adapter**, so Expo Go and the tests work unchanged.

## 5. Deep links (`scheme: tharwati`)

Routes mirror `src/app/`. Stable links that may be published:

| Link | Opens |
|---|---|
| `tharwati://` | Home |
| `tharwati://quick-add` | Quick add modal |
| `tharwati://expense/new` | New expense |
| `tharwati://goal/new` | New goal |
| `tharwati://ask` | Ask Tharwati |
| `tharwati://budgets`, `/income`, `/wealth`, `/invest`, `/plan`, `/money` | The matching screen |

Deep links never carry amounts or personal data. Any future link that pre-fills data must be validated like user input and confirmed by the user.

## 6. Backup file format — `src/domain/backup.ts`

```json
{ "app": "tharwati", "format": 1, "schemaVersion": 3, "exportedAt": "ISO-8601",
  "tables": { "<table>": [ { "<column>": "<value>" } ] } }
```

- **Values** are exactly as stored: integer minor units, `YYYY-MM-DD` days.
- **`parseBackup(text, currentSchemaVersion)`** checks the following, and rejects or explains:
  - the app id;
  - the format;
  - that the schema version is not newer than the app's;
  - the table and column whitelist;
  - the types.
- **CSV export:** UTF-8 with BOM, RFC 4180, amounts as plain decimals, formula-injection guard.
- **Planned `format: 2`:** adds the v4 tables. Format-1 files stay readable.

## 7. External APIs

**None.** Rules for any future proposal:
1. Owner decision and ADR first.
2. No banking integration is designed until a real, documented, licensed channel exists and the owner approves it. None is assumed here.
3. Secrets live in the owner's secret stores, never in the app or the repository.
4. Data minimisation and an opt-in UI.
