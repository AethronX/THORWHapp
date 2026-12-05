# Database Architecture

Source of truth: `expo-app/src/data/schema.ts` (migrations), `src/data/repository.ts` (all SQL), `src/data/db.ts` (driver contract).

## 1. Engine and drivers

| Context | Driver | File |
|---|---|---|
| Device / Expo Go | `expo-sqlite` (`tharwati.db`), `PRAGMA foreign_keys = ON`, exclusive transactions | `data/expoDb.ts` |
| Tests | `sql.js` (SQLite compiled to WASM): the same SQL engine | `__tests__/helpers/sqlJsDriver.ts` |

Both drivers implement the `Db` contract:
- `exec`, `run`, `all`, `first`;
- `transaction(fn)`, which commits on resolve and rolls back on throw;
- `close`.

## 2. Versioning and migration rules

- The version lives in `PRAGMA user_version`. The current version is **3**.
- `migrate()` runs every missing step **in one transaction**, then sets `user_version`.
- A database newer than the app throws `NewerSchemaError`. **It is never wiped.**
- **Rules (binding):**
  1. Never edit a shipped step.
  2. Steps are **additive**: new tables, new nullable or defaulted columns, new indexes.
  3. Never drop or rewrite user data in a migration.
  4. Every step gets a test that migrates a populated older DB (`migrateTo(db, n)` exists for this).

## 3. Current schema (v3)

```
settings(key PK, value)                          key-value; JSON blobs validated on read
categories(id PK, key UNIQUE?, name?, icon_code, is_essential, archived, sort_order)
expenses(id PK, amount_minor >0, category_id → categories RESTRICT, day 'YYYY-MM-DD', note,
         created_at, updated_at)                 idx(day), idx(category_id)
incomes(id PK, month 'YYYY-MM', amount_minor >0, label, created_at, updated_at)   idx(month)
budgets(category_id PK → categories CASCADE, limit_minor >0)
goals(id PK, name, target_minor >0, target_day, paused 0/1, created_at, updated_at)
goal_contributions(id PK, goal_id → goals CASCADE, amount_minor ≠0, day, created_at)  idx(goal_id)
debts(id PK, name, original_minor >0, annual_rate_bp 0..10000, monthly_payment_minor ≥0,
      due_day 1..31?, created_at, updated_at)
debt_payments(id PK, debt_id → debts CASCADE, amount_minor >0, day, created_at)   idx(debt_id)
assets(id PK, name, kind enum, value_minor ≥0, is_estimate 0/1, updated_day, created_at, updated_at)
holdings(id PK, name, kind enum, currency CHAR(3), price_minor?, price_day?, note, created_at, updated_at)
holding_txs(id PK, holding_id → holdings CASCADE, kind buy|sell|dividend|fee, day,
            quantity_micro ≥0, price_minor ≥0, amount_minor ≥0, fee_minor ≥0, reason, risks, created_at)
            idx(holding_id)
```

**Settings keys** (`SettingKeys`): currency, locale, onboarded, theme_mode, profile (JSON), app_lock, hide_amounts, haptics, digits, currency_sign, dismissed_guidance (JSON), country, feed_prefs (JSON).

### Invariants enforced

| Invariant | Enforced by |
|---|---|
| Money is an integer and positive where it must be | `CHECK` + `positive()` in the repository (`Number.isSafeInteger`) |
| A category with history cannot be deleted | `ON DELETE RESTRICT`; the UI archives instead |
| Goal saved amount = sum of contributions (never stored) | Derived in `goals()` |
| Debt remaining = original − payments (never stored) | Derived in `debts()` |
| Holding position derived from transactions; sells cannot exceed position | `ledger.position`, checked inside the write transaction |
| Ledger currency changes only while expenses and incomes are empty | `completeOnboarding` + settings guard (D-054) |
| Restore is all-or-nothing and verified (`foreign_key_check`, row counts) | `restoreTables` |

## 4. Known limits

| Limit | Consequence |
|---|---|
| `expenses` has no currency column | All everyday money is in the one ledger currency |
| `incomes` is keyed by month | No pay-day timing per income |
| No `accounts` table | No balances, no transfers, no card vs cash |
| No stored recurrence | Recurring payments are inferred each time |
| Not encrypted at rest | See [SECURITY_ARCHITECTURE](SECURITY_ARCHITECTURE.md) |

## 5. Proposed schema v4 (additive — NOT implemented, awaiting approval)

Goals:
- multi-currency without rescaling history;
- accounts;
- recurrence;
- day-level income.

```sql
-- Accounts / wallets. Every existing row keeps account_id NULL = "unassigned" (no backfill required).
CREATE TABLE accounts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL CHECK (length(trim(name)) > 0),
  kind          TEXT NOT NULL CHECK (kind IN ('cash','bank','card','wallet','other')),
  currency      TEXT NOT NULL CHECK (length(currency) = 3),
  opening_minor INTEGER NOT NULL DEFAULT 0,          -- in the account's own currency
  archived      INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0,1)),
  sort_order    INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);

-- Per-transaction currency. NULL currency = the ledger currency (all existing rows), so
-- nothing is rewritten. When a foreign currency is used, the user-confirmed rate and the
-- converted ledger amount are STORED, so history never changes when rates change.
ALTER TABLE expenses ADD COLUMN account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL;
ALTER TABLE expenses ADD COLUMN currency TEXT CHECK (currency IS NULL OR length(currency) = 3);
ALTER TABLE expenses ADD COLUMN original_minor INTEGER CHECK (original_minor IS NULL OR original_minor > 0);
ALTER TABLE expenses ADD COLUMN fx_rate_e9 INTEGER CHECK (fx_rate_e9 IS NULL OR fx_rate_e9 > 0);
--   amount_minor stays THE ledger-currency amount used by every existing query.

ALTER TABLE incomes ADD COLUMN day TEXT CHECK (day IS NULL OR length(day) = 10);  -- optional pay day
ALTER TABLE incomes ADD COLUMN account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL;

CREATE TABLE transfers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  to_account   INTEGER NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  from_minor   INTEGER NOT NULL CHECK (from_minor > 0),
  to_minor     INTEGER NOT NULL CHECK (to_minor > 0),   -- differs when currencies differ
  day TEXT NOT NULL CHECK (length(day) = 10), note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  CHECK (from_account <> to_account)
);

CREATE TABLE recurring_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('expense','income')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  account_id  INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  cadence TEXT NOT NULL CHECK (cadence IN ('monthly','weekly','yearly')),
  anchor_day TEXT NOT NULL CHECK (length(anchor_day) = 10),
  end_day TEXT CHECK (end_day IS NULL OR length(end_day) = 10),
  note TEXT NOT NULL DEFAULT '',
  paused INTEGER NOT NULL DEFAULT 0 CHECK (paused IN (0,1)),
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX idx_expenses_account ON expenses(account_id);
```

### Why this shape

1. **No existing row changes.** Existing queries that sum `amount_minor` keep working and stay correct.
2. **FX rate is an integer** (`rate × 10^9`). Conversion uses BigInt ([FINANCIAL_ENGINE_SPEC §4](FINANCIAL_ENGINE_SPEC.md)). Storing both `original_minor` and `amount_minor` makes history **immutable** when rates move.
3. **Recurrence rules only *suggest* entries.** Nothing is auto-posted without the user's confirmation, which keeps the record honest.
4. **The backup format** gets `format: 2`. Readers of format 1 keep working, because new columns are nullable.

### Open questions (owner)

- Should a loan payment create an expense (cash view) as well as a debt payment (balance view)? Today they are separate.
- Should the default account be created automatically for new users only, or offered to existing users too?
