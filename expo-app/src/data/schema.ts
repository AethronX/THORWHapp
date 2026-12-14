import type { Db, DbExecutor } from './db';

/**
 * Schema versioning via `PRAGMA user_version`. Bump SCHEMA_VERSION and append
 * a step to MIGRATIONS for every change; never edit a shipped step.
 */
export const SCHEMA_VERSION = 6;

/** [key, iconCode, isEssential] — key is localised in the UI. */
export const DEFAULT_CATEGORIES: readonly [string, number, boolean][] = [
  ['housing', 0, true],
  ['food', 1, true],
  ['transport', 2, true],
  ['utilities', 3, true],
  ['telecom', 4, true],
  ['health', 5, true],
  ['education', 6, false],
  ['family', 7, false],
  ['shopping', 8, false],
  ['entertainment', 9, false],
  ['debt', 10, true],
  ['other', 11, false],
];

async function v1(db: DbExecutor) {
  await db.exec(`
    CREATE TABLE settings (
      key   TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
    CREATE TABLE categories (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      key          TEXT UNIQUE,
      name         TEXT,
      icon_code    INTEGER NOT NULL DEFAULT 11,
      is_essential INTEGER NOT NULL DEFAULT 0 CHECK (is_essential IN (0, 1)),
      archived     INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
      sort_order   INTEGER NOT NULL DEFAULT 0,
      CHECK (key IS NOT NULL OR (name IS NOT NULL AND length(trim(name)) > 0))
    );
    CREATE TABLE expenses (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
      category_id  INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      day          TEXT NOT NULL CHECK (length(day) = 10),
      note         TEXT NOT NULL DEFAULT '',
      created_at   INTEGER NOT NULL,
      updated_at   INTEGER NOT NULL
    );
    CREATE INDEX idx_expenses_day ON expenses(day);
    CREATE INDEX idx_expenses_category ON expenses(category_id);
    CREATE TABLE incomes (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      month        TEXT NOT NULL CHECK (length(month) = 7),
      amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
      label        TEXT NOT NULL DEFAULT '',
      created_at   INTEGER NOT NULL,
      updated_at   INTEGER NOT NULL
    );
    CREATE INDEX idx_incomes_month ON incomes(month);
    CREATE TABLE budgets (
      category_id INTEGER PRIMARY KEY NOT NULL
                  REFERENCES categories(id) ON DELETE CASCADE,
      limit_minor INTEGER NOT NULL CHECK (limit_minor > 0)
    );
    CREATE TABLE goals (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      name         TEXT NOT NULL CHECK (length(trim(name)) > 0),
      target_minor INTEGER NOT NULL CHECK (target_minor > 0),
      target_day   TEXT NOT NULL CHECK (length(target_day) = 10),
      created_at   INTEGER NOT NULL,
      updated_at   INTEGER NOT NULL
    );
    CREATE TABLE goal_contributions (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      goal_id      INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
      amount_minor INTEGER NOT NULL CHECK (amount_minor <> 0),
      day          TEXT NOT NULL CHECK (length(day) = 10),
      created_at   INTEGER NOT NULL
    );
    CREATE INDEX idx_contrib_goal ON goal_contributions(goal_id);
  `);
  let order = 0;
  for (const [key, icon, essential] of DEFAULT_CATEGORIES) {
    await db.run('INSERT INTO categories (key, icon_code, is_essential, sort_order) VALUES (?, ?, ?, ?)', [key, icon, essential ? 1 : 0, order++]);
  }
}

/**
 * v2 (Tharwati 2030): obligations (debts + payments), assets for net worth,
 * and pausing a goal. Additive only — no existing row is changed.
 */
async function v2(db: DbExecutor) {
  await db.exec(`
    ALTER TABLE goals ADD COLUMN paused INTEGER NOT NULL DEFAULT 0 CHECK (paused IN (0, 1));
    CREATE TABLE debts (
      id                    INTEGER PRIMARY KEY AUTOINCREMENT,
      name                  TEXT NOT NULL CHECK (length(trim(name)) > 0),
      -- Outstanding amount when recorded; remaining = original - payments.
      original_minor        INTEGER NOT NULL CHECK (original_minor > 0),
      -- Annual rate in basis points (4.25 % = 425); 0 = interest-free / unknown.
      annual_rate_bp        INTEGER NOT NULL DEFAULT 0 CHECK (annual_rate_bp BETWEEN 0 AND 10000),
      monthly_payment_minor INTEGER NOT NULL DEFAULT 0 CHECK (monthly_payment_minor >= 0),
      due_day               INTEGER CHECK (due_day IS NULL OR due_day BETWEEN 1 AND 31),
      created_at            INTEGER NOT NULL,
      updated_at            INTEGER NOT NULL
    );
    CREATE TABLE debt_payments (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      debt_id      INTEGER NOT NULL REFERENCES debts(id) ON DELETE CASCADE,
      amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
      day          TEXT NOT NULL CHECK (length(day) = 10),
      created_at   INTEGER NOT NULL
    );
    CREATE INDEX idx_debt_payments_debt ON debt_payments(debt_id);
    CREATE TABLE assets (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT NOT NULL CHECK (length(trim(name)) > 0),
      kind        TEXT NOT NULL CHECK (kind IN ('cash', 'bank', 'investment', 'gold', 'property', 'vehicle', 'other')),
      value_minor INTEGER NOT NULL CHECK (value_minor >= 0),
      is_estimate INTEGER NOT NULL DEFAULT 0 CHECK (is_estimate IN (0, 1)),
      updated_day TEXT NOT NULL CHECK (length(updated_day) = 10),
      created_at  INTEGER NOT NULL,
      updated_at  INTEGER NOT NULL
    );
  `);
}

/**
 * v3 (D-059): the investments ledger. Additive only.
 * - holdings: what the user owns, each in its OWN currency, with the price per
 *   unit they last entered and the day they entered it (never a market feed).
 * - holding_txs: buys, sells, dividends and fees, plus the decision journal
 *   (reason, risks understood). Quantities are integer millionths of a unit.
 */
async function v3(db: DbExecutor) {
  await db.exec(`
    CREATE TABLE holdings (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT NOT NULL CHECK (length(trim(name)) > 0),
      kind        TEXT NOT NULL CHECK (kind IN ('stock', 'fund', 'sukuk', 'gold', 'deposit', 'property', 'other')),
      currency    TEXT NOT NULL CHECK (length(currency) = 3),
      price_minor INTEGER CHECK (price_minor IS NULL OR price_minor >= 0),
      price_day   TEXT CHECK (price_day IS NULL OR length(price_day) = 10),
      note        TEXT NOT NULL DEFAULT '',
      created_at  INTEGER NOT NULL,
      updated_at  INTEGER NOT NULL
    );
    CREATE TABLE holding_txs (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      holding_id     INTEGER NOT NULL REFERENCES holdings(id) ON DELETE CASCADE,
      kind           TEXT NOT NULL CHECK (kind IN ('buy', 'sell', 'dividend', 'fee')),
      day            TEXT NOT NULL CHECK (length(day) = 10),
      quantity_micro INTEGER NOT NULL DEFAULT 0 CHECK (quantity_micro >= 0),
      price_minor    INTEGER NOT NULL DEFAULT 0 CHECK (price_minor >= 0),
      amount_minor   INTEGER NOT NULL DEFAULT 0 CHECK (amount_minor >= 0),
      fee_minor      INTEGER NOT NULL DEFAULT 0 CHECK (fee_minor >= 0),
      reason         TEXT NOT NULL DEFAULT '',
      risks          TEXT NOT NULL DEFAULT '',
      created_at     INTEGER NOT NULL
    );
    CREATE INDEX idx_holding_txs_holding ON holding_txs(holding_id);
  `);
}

/**
 * v4 (D-177): accounts and transfers. Additive only.
 * - accounts: where money sits (cash, bank, savings, card). The balance is the opening balance the user typed
 *   plus what was recorded after the opening day, never a bank figure.
 * - transfers: money moved between two accounts. Not income and not spending.
 * - expenses.account_id / incomes.account_id: NULL means "the default account" (the first one), so every
 *   existing row keeps working with no rewrite.
 */
async function v4(db: DbExecutor) {
  await db.exec(`
    CREATE TABLE accounts (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      name          TEXT NOT NULL CHECK (length(trim(name)) > 0),
      kind          TEXT NOT NULL CHECK (kind IN ('cash', 'bank', 'savings', 'card', 'other')),
      opening_minor INTEGER NOT NULL DEFAULT 0,
      opening_day   TEXT NOT NULL CHECK (length(opening_day) = 10),
      archived      INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
      created_at    INTEGER NOT NULL
    );
    CREATE TABLE transfers (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      from_id      INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      to_id        INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
      day          TEXT NOT NULL CHECK (length(day) = 10),
      note         TEXT NOT NULL DEFAULT '',
      created_at   INTEGER NOT NULL,
      CHECK (from_id != to_id)
    );
    ALTER TABLE expenses ADD COLUMN account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL;
    ALTER TABLE incomes ADD COLUMN account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL;
  `);
}

/**
 * v5 (D-225): refunds. Additive only — every existing row stays an expense, untouched.
 * - expenses.kind: 'expense' (money out) or 'refund' (money back into an account for something bought).
 *   The amount stays positive on disk; sums read it as negative, so a refund lowers its category's
 *   spending and raises its account's balance — never counted as income, never stored twice.
 * - expenses.refund_of: the expense it returns, when known. Refunds of one expense can never add up to
 *   more than that expense (checked in the repository, in the same transaction as the write).
 */
async function v5(db: DbExecutor) {
  await db.exec(`
    ALTER TABLE expenses ADD COLUMN kind TEXT NOT NULL DEFAULT 'expense' CHECK (kind IN ('expense', 'refund'));
    ALTER TABLE expenses ADD COLUMN refund_of INTEGER REFERENCES expenses(id) ON DELETE SET NULL;
    CREATE INDEX idx_expenses_refund_of ON expenses(refund_of);
  `);
}

/**
 * v6 (D-240): transaction provenance. Additive only — no row is touched, moved or deleted.
 * - expenses.source / incomes.source: how the row came to exist — 'manual' (typed or tapped by the owner),
 *   'sms' (a pasted bank message the owner confirmed), 'recurring' (posted by a fixed payment or salary plan),
 *   'import' (CSV import), 'unknown'.
 * - Every row that exists before this migration is 'unknown' (the app never recorded it, so it will not guess);
 *   every row written after it names its source explicitly. A restore of an older backup keeps 'unknown'.
 */
async function v6(db: DbExecutor) {
  await db.exec(`
    ALTER TABLE expenses ADD COLUMN source TEXT NOT NULL DEFAULT 'unknown' CHECK (source IN ('manual', 'sms', 'recurring', 'import', 'unknown'));
    ALTER TABLE incomes ADD COLUMN source TEXT NOT NULL DEFAULT 'unknown' CHECK (source IN ('manual', 'sms', 'recurring', 'import', 'unknown'));
  `);
}

const MIGRATIONS: Record<number, (db: DbExecutor) => Promise<void>> = { 1: v1, 2: v2, 3: v3, 4: v4, 5: v5, 6: v6 };

/** SQL for an expense row's signed amount: a refund counts against spending (D-225). Column names are fixed. */
export const SIGNED_EXPENSE = (alias = '') => `(CASE ${alias}kind WHEN 'refund' THEN -${alias}amount_minor ELSE ${alias}amount_minor END)`;

export class NewerSchemaError extends Error {
  constructor(readonly found: number) {
    super(`Database schema v${found} is newer than this app (v${SCHEMA_VERSION}).`);
    this.name = 'NewerSchemaError';
  }
}

/**
 * Brings the database to SCHEMA_VERSION inside one transaction. A database
 * written by a newer app version is refused, never wiped.
 */
export function migrate(db: Db): Promise<void> {
  return migrateTo(db, SCHEMA_VERSION);
}

/** Migrate up to `target` (tests use it to build an older database first). */
export async function migrateTo(db: Db, target: number): Promise<void> {
  const row = await db.first<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current > SCHEMA_VERSION) throw new NewerSchemaError(current);
  if (current >= target) return;
  await db.transaction(async (tx) => {
    for (let v = current + 1; v <= target; v++) {
      const step = MIGRATIONS[v];
      if (!step) throw new Error(`Missing migration to v${v}`);
      await step(tx);
    }
    await tx.exec(`PRAGMA user_version = ${target}`);
  });
}
