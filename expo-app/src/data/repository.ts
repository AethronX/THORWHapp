import { addDays, addMonths, Day, dayFromDate, dayKey, daysInMonth, firstDayKey, lastDayKey, monthKey, parseDayKey, parseMonthKey, YearMonth } from '../core/dates';
import { BACKUP_TABLES, type BackupRow, type BackupTable } from '../domain/backup';
import { HOLDING_KINDS, LedgerError, position, type Holding, type HoldingKind, type LedgerTx, type LedgerTxKind } from '../domain/ledger';
import type { MonthTotals } from '../domain/analytics';
import { ASSET_KINDS } from '../domain/models';
import type { Asset, AssetKind, Budget, Category, Debt, Expense, IncomeEntry, SavingsGoal } from '../domain/models';
import type { Db, DbExecutor } from './db';

export const SettingKeys = {
  currency: 'currency',
  locale: 'locale',
  onboarded: 'onboarded',
  themeMode: 'theme_mode',
  /** Questionnaire answers (JSON, validated by parseProfile on read). */
  profile: 'profile',
  /** '1' = ask for biometrics / device passcode on open. */
  appLock: 'app_lock',
  /** '1' = mask amounts on screen (privacy in public). */
  hideAmounts: 'hide_amounts',
  /** '0' = haptic feedback off. */
  haptics: 'haptics',
  /** 'arab' = show Arabic-Indic digits (١٢٣); default Western (123). */
  digits: 'digits',
  /** 'classic' = «ر.ع.»-style abbreviations instead of the new official currency signs. */
  currencySign: 'currency_sign',
  /** JSON { guidanceId: "YYYY-MM" } — steps the user said "not now" to, per month. */
  dismissedGuidance: 'dismissed_guidance',
  /** ISO 3166-1 alpha-2 of where the user lives; decides the weekend (D-055). */
  country: 'country',
  /** JSON FeedPrefs (domain/feed.ts): what the «For you» card learned, on this device only. */
  feedPrefs: 'feed_prefs',
  /** JSON ReviewLog (domain/weeklyReview.ts): the last weekly review, its streak and the freedom days then. */
  weeklyReview: 'weekly_review',
  /** JSON EventLog (domain/events.ts): per-day event counts, device only (D-081). */
  events: 'usage_events',
  /** JSON NotifyPrefs (domain/notifyPlan.ts): which local reminders are on (D-081). */
  notify: 'notify_prefs',
} as const;

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

function positive(v: number) {
  if (!Number.isSafeInteger(v) || v <= 0) throw new ValidationError('Amount must be > 0');
}

function nonBlank(s: string, what: string): string {
  const t = s.trim();
  if (t === '') throw new ValidationError(`${what} is empty`);
  return t;
}

type CategoryRow = {
  id: number;
  key: string | null;
  name: string | null;
  icon_code: number;
  is_essential: number;
  archived: number;
};

const toCategory = (r: CategoryRow): Category => ({
  id: r.id,
  key: r.key,
  name: r.name,
  iconCode: r.icon_code,
  isEssential: r.is_essential === 1,
  archived: r.archived === 1,
});

/**
 * Single local repository for all user finance data. v1 is local-only and
 * single-profile (no accounts, no sync), so no cross-user data path exists.
 */
export class FinanceRepository {
  constructor(
    private readonly db: Db,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  private get nowUtc() {
    return this.clock().getTime();
  }

  close() {
    return this.db.close();
  }

  // -- settings --------------------------------------------------------------

  async loadSettings(): Promise<Record<string, string>> {
    const rows = await this.db.all<{ key: string; value: string }>('SELECT key, value FROM settings');
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }

  async setSetting(key: string, value: string, tx: DbExecutor = this.db) {
    await tx.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]);
  }

  /**
   * Currency, optional first income and the onboarded flag in ONE transaction,
   * so an interrupted onboarding can't leave income under a later-changed
   * currency.
   */
  completeOnboarding(args: {
    currencyCode: string;
    month: YearMonth;
    incomeMinor?: number | null;
    incomeLabel?: string;
    /** Questionnaire answers, stored as JSON. */
    profileJson?: string;
    /** Accepted plan items, created in the same transaction. */
    goal?: { name: string; targetMinor: number; targetDate: Day } | null;
    budget?: { categoryKey: string; limitMinor: number } | null;
  }): Promise<void> {
    return this.db.transaction(async (tx) => {
      // The currency only changes while the ledger is empty. Every amount is an
      // integer in the current currency's minor units and nothing rescales them,
      // so switching OMR (3 decimals) to SAR (2) would multiply every number in
      // the app by ten (D-054). Income and goals are already guarded this way.
      const hasMoney = await tx.first<{ n: number }>('SELECT (SELECT COUNT(*) FROM expenses) + (SELECT COUNT(*) FROM incomes) AS n');
      if ((hasMoney?.n ?? 0) === 0) await this.setSetting(SettingKeys.currency, args.currencyCode, tx);
      if (args.incomeMinor != null && args.incomeMinor > 0) {
        const existing = await tx.first<{ n: number }>('SELECT COUNT(*) AS n FROM incomes WHERE month = ?', [monthKey(args.month)]);
        if ((existing?.n ?? 0) === 0) {
          const now = this.nowUtc;
          await tx.run('INSERT INTO incomes (month, amount_minor, label, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [
            monthKey(args.month),
            args.incomeMinor,
            (args.incomeLabel ?? '').trim(),
            now,
            now,
          ]);
        }
      }
      if (args.profileJson) await this.setSetting(SettingKeys.profile, args.profileJson, tx);
      const now = this.nowUtc;
      if (args.goal && args.goal.name.trim() !== '' && args.goal.targetMinor > 0) {
        const n = await tx.first<{ n: number }>('SELECT COUNT(*) AS n FROM goals');
        if ((n?.n ?? 0) === 0) {
          await tx.run('INSERT INTO goals (name, target_minor, target_day, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [
            args.goal.name.trim(),
            args.goal.targetMinor,
            dayKey(args.goal.targetDate),
            now,
            now,
          ]);
        }
      }
      if (args.budget && args.budget.limitMinor > 0) {
        const c = await tx.first<{ id: number }>('SELECT id FROM categories WHERE key = ? AND archived = 0', [args.budget.categoryKey]);
        if (c) {
          // Never overwrite a limit the user has since edited — the same reason
          // income and goals are inserted only when none exist (D-054).
          await tx.run('INSERT OR IGNORE INTO budgets (category_id, limit_minor) VALUES (?, ?)', [c.id, args.budget.limitMinor]);
        }
      }
      await this.setSetting(SettingKeys.onboarded, '1', tx);
    });
  }

  /**
   * Income and expense totals per month for `count` months ending at `last`
   * (oldest first). Months without data are included as zeros.
   */
  /** Total spent from the 1st of `month` to `day` (clamped to the month's length). */
  async expensesUntil(month: YearMonth, day: number): Promise<number> {
    const last = Math.min(Math.max(1, day), daysInMonth(month.year, month.month));
    const row = await this.db.first<{ total: number | null }>('SELECT SUM(amount_minor) AS total FROM expenses WHERE day BETWEEN ? AND ?', [firstDayKey(month), dayKey({ ...month, day: last })]);
    return row?.total ?? 0;
  }

  async monthlyTotals(last: YearMonth, count: number): Promise<MonthTotals[]> {
    const months: YearMonth[] = [];
    for (let i = count - 1; i >= 0; i--) months.push(addMonths(last, -i));
    const first = months[0];
    const exp = await this.db.all<{ m: string; total: number }>(
      `SELECT substr(day, 1, 7) AS m, SUM(amount_minor) AS total FROM expenses
       WHERE day BETWEEN ? AND ? GROUP BY m`,
      [firstDayKey(first), lastDayKey(last)],
    );
    const inc = await this.db.all<{ m: string; total: number }>('SELECT month AS m, SUM(amount_minor) AS total FROM incomes WHERE month BETWEEN ? AND ? GROUP BY m', [monthKey(first), monthKey(last)]);
    const e = new Map(exp.map((r) => [r.m, r.total]));
    const i = new Map(inc.map((r) => [r.m, r.total]));
    return months.map((m) => ({
      month: m,
      incomeMinor: i.get(monthKey(m)) ?? 0,
      expensesMinor: e.get(monthKey(m)) ?? 0,
    }));
  }

  /** Income and expense totals of every month before `month` that has any data (oldest first). */
  async totalsBefore(month: YearMonth): Promise<MonthTotals[]> {
    const exp = await this.db.all<{ m: string; total: number }>('SELECT substr(day, 1, 7) AS m, SUM(amount_minor) AS total FROM expenses WHERE day < ? GROUP BY m', [firstDayKey(month)]);
    const inc = await this.db.all<{ m: string; total: number }>('SELECT month AS m, SUM(amount_minor) AS total FROM incomes WHERE month < ? GROUP BY m', [monthKey(month)]);
    const e = new Map(exp.map((r) => [r.m, r.total]));
    const i = new Map(inc.map((r) => [r.m, r.total]));
    return [...new Set([...e.keys(), ...i.keys()])].sort().map((k) => ({ month: parseMonthKey(k), incomeMinor: i.get(k) ?? 0, expensesMinor: e.get(k) ?? 0 }));
  }

  // -- categories ------------------------------------------------------------

  async categories(includeArchived = false): Promise<Category[]> {
    const rows = await this.db.all<CategoryRow>(
      `SELECT id, key, name, icon_code, is_essential, archived FROM categories
       ${includeArchived ? '' : 'WHERE archived = 0'} ORDER BY sort_order, id`,
    );
    return rows.map(toCategory);
  }

  async addCategory(name: string, iconCode = 11): Promise<number> {
    const n = nonBlank(name, 'Category name');
    const max = await this.db.first<{ m: number | null }>('SELECT MAX(sort_order) AS m FROM categories');
    const r = await this.db.run('INSERT INTO categories (name, icon_code, sort_order) VALUES (?, ?, ?)', [n, iconCode, (max?.m ?? 0) + 1]);
    return r.lastInsertRowId;
  }

  async renameCategory(id: number, name: string) {
    await this.db.run('UPDATE categories SET name = ? WHERE id = ?', [nonBlank(name, 'Category name'), id]);
  }

  /** Deletes an unused category; archives one with expenses. True if archived. */
  async removeCategory(id: number): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const used = await tx.first<{ n: number }>('SELECT COUNT(*) AS n FROM expenses WHERE category_id = ?', [id]);
      // A built-in category (one with a `key`) is archived even when nothing
      // uses it: the schema seeds those once, in v1, so a deleted one never
      // comes back — and the app looks them up by key (a debt payment recorded
      // as an expense needs 'debt'), which then failed for good (D-054).
      const builtIn = await tx.first<{ key: string | null }>('SELECT key FROM categories WHERE id = ?', [id]);
      if ((used?.n ?? 0) > 0 || builtIn?.key != null) {
        await tx.run('UPDATE categories SET archived = 1 WHERE id = ?', [id]);
        await tx.run('DELETE FROM budgets WHERE category_id = ?', [id]);
        return true;
      }
      await tx.run('DELETE FROM categories WHERE id = ?', [id]);
      return false;
    });
  }

  // -- expenses --------------------------------------------------------------

  async expensesFor(month: YearMonth): Promise<Expense[]> {
    return this.expensesBetween(month, month);
  }

  /** Expenses from the first day of `from` to the last day of `to`, newest first. */
  async expensesBetween(from: YearMonth, to: YearMonth): Promise<Expense[]> {
    const rows = await this.db.all<{
      id: number;
      amount_minor: number;
      category_id: number;
      day: string;
      note: string;
    }>(
      `SELECT id, amount_minor, category_id, day, note FROM expenses
       WHERE day BETWEEN ? AND ? ORDER BY day DESC, id DESC`,
      [firstDayKey(from), lastDayKey(to)],
    );
    return rows.map((r) => ({
      id: r.id,
      amountMinor: r.amount_minor,
      categoryId: r.category_id,
      date: parseDayKey(r.day),
      note: r.note,
    }));
  }

  async addExpense(e: Omit<Expense, 'id'>): Promise<number> {
    positive(e.amountMinor);
    const now = this.nowUtc;
    const r = await this.db.run(
      `INSERT INTO expenses (amount_minor, category_id, day, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [e.amountMinor, e.categoryId, dayKey(e.date), e.note.trim(), now, now],
    );
    return r.lastInsertRowId;
  }

  async updateExpense(e: Expense) {
    positive(e.amountMinor);
    await this.db.run(
      `UPDATE expenses SET amount_minor = ?, category_id = ?, day = ?, note = ?, updated_at = ?
       WHERE id = ?`,
      [e.amountMinor, e.categoryId, dayKey(e.date), e.note.trim(), this.nowUtc, e.id],
    );
  }

  async deleteExpense(id: number) {
    await this.db.run('DELETE FROM expenses WHERE id = ?', [id]);
  }

  // -- income ----------------------------------------------------------------

  async incomesFor(month: YearMonth): Promise<IncomeEntry[]> {
    const rows = await this.db.all<{ id: number; month: string; amount_minor: number; label: string }>('SELECT id, month, amount_minor, label FROM incomes WHERE month = ? ORDER BY id', [
      monthKey(month),
    ]);
    return rows.map((r) => ({
      id: r.id,
      month: parseMonthKey(r.month),
      amountMinor: r.amount_minor,
      label: r.label,
    }));
  }

  async addIncome(month: YearMonth, amountMinor: number, label = ''): Promise<number> {
    positive(amountMinor);
    const now = this.nowUtc;
    const r = await this.db.run('INSERT INTO incomes (month, amount_minor, label, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [monthKey(month), amountMinor, label.trim(), now, now]);
    return r.lastInsertRowId;
  }

  async updateIncome(e: IncomeEntry) {
    positive(e.amountMinor);
    await this.db.run('UPDATE incomes SET amount_minor = ?, label = ?, updated_at = ? WHERE id = ?', [e.amountMinor, e.label.trim(), this.nowUtc, e.id]);
  }

  async deleteIncome(id: number) {
    await this.db.run('DELETE FROM incomes WHERE id = ?', [id]);
  }

  /** Copies `from`'s income into `to`. No-op if `to` already has income. */
  copyIncome(from: YearMonth, to: YearMonth): Promise<number> {
    return this.db.transaction(async (tx) => {
      const existing = await tx.first<{ n: number }>('SELECT COUNT(*) AS n FROM incomes WHERE month = ?', [monthKey(to)]);
      if ((existing?.n ?? 0) > 0) return 0;
      const rows = await tx.all<{ amount_minor: number; label: string }>('SELECT amount_minor, label FROM incomes WHERE month = ? ORDER BY id', [monthKey(from)]);
      const now = this.nowUtc;
      for (const r of rows) {
        await tx.run('INSERT INTO incomes (month, amount_minor, label, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [monthKey(to), r.amount_minor, r.label, now, now]);
      }
      return rows.length;
    });
  }

  // -- budgets ---------------------------------------------------------------

  async budgets(): Promise<Budget[]> {
    const rows = await this.db.all<{ category_id: number; limit_minor: number }>('SELECT category_id, limit_minor FROM budgets');
    return rows.map((r) => ({ categoryId: r.category_id, limitMinor: r.limit_minor }));
  }

  /** Sets (or with null, clears) a category's monthly limit. */
  async setBudget(categoryId: number, limitMinor: number | null) {
    if (limitMinor == null) {
      await this.db.run('DELETE FROM budgets WHERE category_id = ?', [categoryId]);
      return;
    }
    positive(limitMinor);
    await this.db.run('INSERT OR REPLACE INTO budgets (category_id, limit_minor) VALUES (?, ?)', [categoryId, limitMinor]);
  }

  // -- goals -----------------------------------------------------------------

  async goals(): Promise<SavingsGoal[]> {
    const rows = await this.db.all<{
      id: number;
      name: string;
      target_minor: number;
      target_day: string;
      saved_minor: number;
      paused: number;
      last_day: string | null;
      recent_minor: number;
      created_at: number;
    }>(
      `
      SELECT g.id, g.name, g.target_minor, g.target_day, g.paused, g.created_at,
             COALESCE(SUM(c.amount_minor), 0) AS saved_minor,
             MAX(CASE WHEN c.amount_minor > 0 THEN c.day END) AS last_day,
             COALESCE(SUM(CASE WHEN c.amount_minor > 0 AND c.day >= ? THEN c.amount_minor END), 0) AS recent_minor
      FROM goals g LEFT JOIN goal_contributions c ON c.goal_id = g.id
      GROUP BY g.id ORDER BY g.target_day, g.id`,
      [dayKey(addDays(dayFromDate(this.clock()), -90))],
    );
    const now = this.nowUtc;
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      targetMinor: r.target_minor,
      savedMinor: r.saved_minor,
      targetDate: parseDayKey(r.target_day),
      paused: r.paused === 1,
      lastContributionDay: r.last_day ? parseDayKey(r.last_day) : null,
      recent90Minor: r.recent_minor,
      ageDays: Math.max(0, Math.floor((now - r.created_at) / 86400000)),
    }));
  }

  async setGoalPaused(id: number, paused: boolean) {
    await this.db.run('UPDATE goals SET paused = ?, updated_at = ? WHERE id = ?', [paused ? 1 : 0, this.nowUtc, id]);
  }

  // -- obligations (v2) ---------------------------------------------------------

  async debts(): Promise<Debt[]> {
    const rows = await this.db.all<{
      id: number;
      name: string;
      original_minor: number;
      annual_rate_bp: number;
      monthly_payment_minor: number;
      due_day: number | null;
      paid_minor: number;
      last_paid: string | null;
    }>(`
      SELECT d.id, d.name, d.original_minor, d.annual_rate_bp, d.monthly_payment_minor, d.due_day,
             COALESCE(SUM(p.amount_minor), 0) AS paid_minor, MAX(p.day) AS last_paid
      FROM debts d LEFT JOIN debt_payments p ON p.debt_id = d.id
      GROUP BY d.id ORDER BY d.id`);
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      originalMinor: r.original_minor,
      paidMinor: r.paid_minor,
      remainingMinor: Math.max(0, r.original_minor - r.paid_minor),
      annualRatePercent: r.annual_rate_bp / 100,
      monthlyPaymentMinor: r.monthly_payment_minor,
      dueDay: r.due_day,
      lastPaidDay: r.last_paid ? parseDayKey(r.last_paid) : null,
    }));
  }

  async addDebt(d: { name: string; remainingMinor: number; annualRatePercent: number; monthlyPaymentMinor: number; dueDay: number | null }): Promise<number> {
    const v = validDebt(d);
    const now = this.nowUtc;
    const r = await this.db.run('INSERT INTO debts (name, original_minor, annual_rate_bp, monthly_payment_minor, due_day, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
      v.name,
      d.remainingMinor,
      v.rateBp,
      d.monthlyPaymentMinor,
      d.dueDay,
      now,
      now,
    ]);
    return r.lastInsertRowId;
  }

  /** Editing sets the CURRENT remaining amount; recorded payments are kept. */
  updateDebt(d: { id: number; name: string; remainingMinor: number; annualRatePercent: number; monthlyPaymentMinor: number; dueDay: number | null }): Promise<void> {
    const v = validDebt(d);
    return this.db.transaction(async (tx) => {
      const paid = await tx.first<{ s: number }>('SELECT COALESCE(SUM(amount_minor), 0) AS s FROM debt_payments WHERE debt_id = ?', [d.id]);
      await tx.run('UPDATE debts SET name = ?, original_minor = ?, annual_rate_bp = ?, monthly_payment_minor = ?, due_day = ?, updated_at = ? WHERE id = ?', [
        v.name,
        d.remainingMinor + (paid?.s ?? 0),
        v.rateBp,
        d.monthlyPaymentMinor,
        d.dueDay,
        this.nowUtc,
        d.id,
      ]);
    });
  }

  async deleteDebt(id: number) {
    await this.db.run('DELETE FROM debts WHERE id = ?', [id]);
  }

  /**
   * Record a payment (cannot exceed what remains). With `alsoExpense`, the
   * same amount is logged as an expense in the built-in «debt» category in
   * the same transaction, so cash flow and the debt stay consistent.
   */
  addDebtPayment(args: { debtId: number; amountMinor: number; date: Day; alsoExpense: boolean; note: string }): Promise<void> {
    positive(args.amountMinor);
    return this.db.transaction(async (tx) => {
      const d = await tx.first<{ original_minor: number; paid: number }>(
        `SELECT d.original_minor, COALESCE((SELECT SUM(amount_minor) FROM debt_payments WHERE debt_id = d.id), 0) AS paid
         FROM debts d WHERE d.id = ?`,
        [args.debtId],
      );
      if (!d) throw new ValidationError('Unknown debt');
      if (args.amountMinor > d.original_minor - d.paid) throw new ValidationError('Payment exceeds remaining amount');
      const now = this.nowUtc;
      await tx.run('INSERT INTO debt_payments (debt_id, amount_minor, day, created_at) VALUES (?, ?, ?, ?)', [args.debtId, args.amountMinor, dayKey(args.date), now]);
      if (args.alsoExpense) {
        const cat = await tx.first<{ id: number }>("SELECT id FROM categories WHERE key = 'debt'");
        if (!cat) throw new ValidationError('Debt category missing');
        await tx.run('INSERT INTO expenses (amount_minor, category_id, day, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [
          args.amountMinor,
          cat.id,
          dayKey(args.date),
          args.note.trim(),
          now,
          now,
        ]);
      }
    });
  }

  /** Every table, as stored, for a manual backup file. */
  async exportTables(): Promise<Record<string, Record<string, unknown>[]>> {
    const out: Record<string, Record<string, unknown>[]> = {};
    // One transaction, so a write landing mid-export cannot produce a file
    // whose tables disagree with each other (D-054).
    await this.db.transaction(async (tx) => {
      for (const t of EXPORT_TABLES) out[t] = await tx.all<Record<string, unknown>>(`SELECT * FROM ${t} ORDER BY rowid`);
    });
    return out;
  }

  /**
   * Replaces EVERYTHING with the rows of a parsed backup, in one transaction
   * (D-058). Any failure — an unknown column, a row whose category does not
   * exist, a constraint — rolls the whole thing back and the current data is
   * left exactly as it was. Table names come from our own fixed list and every
   * column is checked against the real table, so nothing in the file is ever
   * spliced into SQL unchecked. This device's app-lock setting is kept: it
   * belongs to the phone, not to the data.
   */
  async restoreTables(tables: Partial<Record<BackupTable, BackupRow[]>>): Promise<void> {
    await this.db.transaction(async (tx) => {
      const keep = await tx.all<{ key: string; value: string }>('SELECT key, value FROM settings WHERE key = ?', [SettingKeys.appLock]);
      for (const t of [...BACKUP_TABLES].reverse()) await tx.run(`DELETE FROM ${t}`);
      for (const t of BACKUP_TABLES) {
        const rows = tables[t];
        if (!rows || rows.length === 0) continue;
        const columns = new Set((await tx.all<{ name: string }>(`PRAGMA table_info(${t})`)).map((c) => c.name));
        for (const row of rows) {
          const keys = Object.keys(row);
          if (keys.length === 0) throw new ValidationError(`Empty row in ${t}`);
          for (const k of keys) if (!columns.has(k)) throw new ValidationError(`Unknown column ${t}.${k}`);
          await tx.run(
            `INSERT INTO ${t} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
            keys.map((k) => row[k]),
          );
        }
      }
      await tx.run('DELETE FROM settings WHERE key = ?', [SettingKeys.appLock]);
      for (const r of keep) await tx.run('INSERT INTO settings (key, value) VALUES (?, ?)', [r.key, r.value]);
      // Verify BEFORE commit (THARWATI_AUDIT F-04): every row landed and every
      // reference points at a row that exists. Any doubt throws, and the
      // transaction rolls back to the data the user had.
      for (const t of BACKUP_TABLES) {
        if (t === 'settings') continue;
        const want = tables[t]?.length ?? 0;
        const got = await tx.first<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t}`);
        if ((got?.n ?? 0) !== want) throw new ValidationError(`Restore count mismatch in ${t}`);
      }
      const broken = await tx.all<{ table: string }>('PRAGMA foreign_key_check');
      if (broken.length > 0) throw new ValidationError(`Restore left ${broken.length} broken reference(s)`);
    });
  }

  // -- investments ledger (v3, D-059) -------------------------------------------

  async holdings(): Promise<Holding[]> {
    const rows = await this.db.all<{ id: number; name: string; kind: string; currency: string; price_minor: number | null; price_day: string | null; note: string }>(
      'SELECT id, name, kind, currency, price_minor, price_day, note FROM holdings ORDER BY name COLLATE NOCASE, id',
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      kind: (HOLDING_KINDS as readonly string[]).includes(r.kind) ? (r.kind as HoldingKind) : 'other',
      currency: r.currency,
      priceMinor: r.price_minor,
      priceDay: r.price_day ? parseDayKey(r.price_day) : null,
      note: r.note,
    }));
  }

  async holdingTxs(): Promise<LedgerTx[]> {
    const rows = await this.db.all<{
      id: number;
      holding_id: number;
      kind: string;
      day: string;
      quantity_micro: number;
      price_minor: number;
      amount_minor: number;
      fee_minor: number;
      reason: string;
      risks: string;
    }>('SELECT id, holding_id, kind, day, quantity_micro, price_minor, amount_minor, fee_minor, reason, risks FROM holding_txs ORDER BY day, id');
    return rows.map((r) => ({
      id: r.id,
      holdingId: r.holding_id,
      kind: r.kind as LedgerTxKind,
      day: parseDayKey(r.day),
      quantityMicro: r.quantity_micro,
      priceMinor: r.price_minor,
      amountMinor: r.amount_minor,
      feeMinor: r.fee_minor,
      reason: r.reason,
      risks: r.risks,
    }));
  }

  async addHolding(h: { name: string; kind: HoldingKind; currency: string; note?: string }): Promise<number> {
    const name = nonBlank(h.name, 'Holding name');
    if (!/^[A-Z]{3}$/.test(h.currency)) throw new ValidationError('Currency must be an ISO code');
    if (!(HOLDING_KINDS as readonly string[]).includes(h.kind)) throw new ValidationError('Unknown holding kind');
    const now = this.nowUtc;
    const r = await this.db.run('INSERT INTO holdings (name, kind, currency, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [name, h.kind, h.currency, (h.note ?? '').trim(), now, now]);
    return r.lastInsertRowId;
  }

  /** The user's own price per unit, stamped with the day they entered it — never a market feed. */
  async setHoldingPrice(id: number, priceMinor: number | null, day: Day): Promise<void> {
    if (priceMinor != null) nonNegative(priceMinor);
    await this.db.run('UPDATE holdings SET price_minor = ?, price_day = ?, updated_at = ? WHERE id = ?', [priceMinor, priceMinor == null ? null : dayKey(day), this.nowUtc, id]);
  }

  async deleteHolding(id: number): Promise<void> {
    await this.db.run('DELETE FROM holdings WHERE id = ?', [id]);
  }

  /**
   * Records a transaction only if the holding's history still adds up with it
   * — the whole history is replayed inside the same transaction, so a sale of
   * more units than were held on that date is refused, not stored (D-059).
   */
  async addHoldingTx(t: Omit<LedgerTx, 'id'>): Promise<number> {
    for (const v of [t.quantityMicro, t.priceMinor, t.amountMinor, t.feeMinor]) nonNegative(v);
    if ((t.kind === 'buy' || t.kind === 'sell') && t.quantityMicro <= 0) throw new ValidationError('Quantity must be > 0');
    if ((t.kind === 'dividend' || t.kind === 'fee') && t.amountMinor <= 0) throw new ValidationError('Amount must be > 0');
    return this.db.transaction(async (tx) => {
      const h = await tx.first<{ id: number; name: string; kind: string; currency: string }>('SELECT id, name, kind, currency FROM holdings WHERE id = ?', [t.holdingId]);
      if (!h) throw new ValidationError('Unknown holding');
      const existing = await tx.all<{ id: number; kind: string; day: string; quantity_micro: number; price_minor: number; amount_minor: number; fee_minor: number }>(
        'SELECT id, kind, day, quantity_micro, price_minor, amount_minor, fee_minor FROM holding_txs WHERE holding_id = ?',
        [t.holdingId],
      );
      const replay: LedgerTx[] = existing.map((r) => ({
        id: r.id,
        holdingId: t.holdingId,
        kind: r.kind as LedgerTxKind,
        day: parseDayKey(r.day),
        quantityMicro: r.quantity_micro,
        priceMinor: r.price_minor,
        amountMinor: r.amount_minor,
        feeMinor: r.fee_minor,
        reason: '',
        risks: '',
      }));
      replay.push({ ...t, id: Number.MAX_SAFE_INTEGER });
      try {
        position({ id: h.id, name: h.name, kind: 'other', currency: h.currency, priceMinor: null, priceDay: null, note: '' }, replay);
      } catch (e) {
        if (e instanceof LedgerError) throw new ValidationError(e.code);
        throw e;
      }
      const r = await tx.run('INSERT INTO holding_txs (holding_id, kind, day, quantity_micro, price_minor, amount_minor, fee_minor, reason, risks, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [
        t.holdingId,
        t.kind,
        dayKey(t.day),
        t.quantityMicro,
        t.priceMinor,
        t.amountMinor,
        t.feeMinor,
        t.reason.trim(),
        t.risks.trim(),
        this.nowUtc,
      ]);
      return r.lastInsertRowId;
    });
  }

  /** Deleting a buy could leave a later sale selling units that never existed: replayed and refused if so. */
  async deleteHoldingTx(id: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      const row = await tx.first<{ holding_id: number }>('SELECT holding_id FROM holding_txs WHERE id = ?', [id]);
      if (!row) return;
      const rest = await tx.all<{ id: number; kind: string; day: string; quantity_micro: number; price_minor: number; amount_minor: number; fee_minor: number }>(
        'SELECT id, kind, day, quantity_micro, price_minor, amount_minor, fee_minor FROM holding_txs WHERE holding_id = ? AND id != ?',
        [row.holding_id, id],
      );
      try {
        position(
          { id: row.holding_id, name: 'x', kind: 'other', currency: 'XXX', priceMinor: null, priceDay: null, note: '' },
          rest.map((r) => ({
            id: r.id,
            holdingId: row.holding_id,
            kind: r.kind as LedgerTxKind,
            day: parseDayKey(r.day),
            quantityMicro: r.quantity_micro,
            priceMinor: r.price_minor,
            amountMinor: r.amount_minor,
            feeMinor: r.fee_minor,
            reason: '',
            risks: '',
          })),
        );
      } catch (e) {
        if (e instanceof LedgerError) throw new ValidationError(e.code);
        throw e;
      }
      await tx.run('DELETE FROM holding_txs WHERE id = ?', [id]);
    });
  }

  // -- assets (v2) ---------------------------------------------------------------

  async assets(): Promise<Asset[]> {
    const rows = await this.db.all<{ id: number; name: string; kind: string; value_minor: number; is_estimate: number; updated_day: string }>(
      'SELECT id, name, kind, value_minor, is_estimate, updated_day FROM assets ORDER BY value_minor DESC, id',
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      kind: (ASSET_KINDS as readonly string[]).includes(r.kind) ? (r.kind as AssetKind) : 'other',
      valueMinor: r.value_minor,
      isEstimate: r.is_estimate === 1,
      updatedDay: parseDayKey(r.updated_day),
    }));
  }

  async addAsset(a: { name: string; kind: AssetKind; valueMinor: number; isEstimate: boolean; today: Day }): Promise<number> {
    const name = nonBlank(a.name, 'Asset name');
    nonNegative(a.valueMinor);
    const now = this.nowUtc;
    const r = await this.db.run('INSERT INTO assets (name, kind, value_minor, is_estimate, updated_day, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
      name,
      a.kind,
      a.valueMinor,
      a.isEstimate ? 1 : 0,
      dayKey(a.today),
      now,
      now,
    ]);
    return r.lastInsertRowId;
  }

  async updateAsset(a: { id: number; name: string; kind: AssetKind; valueMinor: number; isEstimate: boolean; today: Day }) {
    const name = nonBlank(a.name, 'Asset name');
    nonNegative(a.valueMinor);
    await this.db.run('UPDATE assets SET name = ?, kind = ?, value_minor = ?, is_estimate = ?, updated_day = ?, updated_at = ? WHERE id = ?', [
      name,
      a.kind,
      a.valueMinor,
      a.isEstimate ? 1 : 0,
      dayKey(a.today),
      this.nowUtc,
      a.id,
    ]);
  }

  async deleteAsset(id: number) {
    await this.db.run('DELETE FROM assets WHERE id = ?', [id]);
  }

  addGoal(args: { name: string; targetMinor: number; targetDate: Day; initialSavedMinor?: number; today: Day }): Promise<number> {
    const name = nonBlank(args.name, 'Goal name');
    positive(args.targetMinor);
    const initial = args.initialSavedMinor ?? 0;
    if (!Number.isInteger(initial) || initial < 0) throw new ValidationError('Negative saved amount');
    const now = this.nowUtc;
    return this.db.transaction(async (tx) => {
      const r = await tx.run('INSERT INTO goals (name, target_minor, target_day, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [name, args.targetMinor, dayKey(args.targetDate), now, now]);
      if (initial > 0) {
        await tx.run('INSERT INTO goal_contributions (goal_id, amount_minor, day, created_at) VALUES (?, ?, ?, ?)', [r.lastInsertRowId, initial, dayKey(args.today), now]);
      }
      return r.lastInsertRowId;
    });
  }

  async updateGoal(args: { id: number; name: string; targetMinor: number; targetDate: Day }) {
    const name = nonBlank(args.name, 'Goal name');
    positive(args.targetMinor);
    await this.db.run('UPDATE goals SET name = ?, target_minor = ?, target_day = ?, updated_at = ? WHERE id = ?', [name, args.targetMinor, dayKey(args.targetDate), this.nowUtc, args.id]);
  }

  async deleteGoal(id: number) {
    await this.db.run('DELETE FROM goals WHERE id = ?', [id]);
  }

  /** Deposit (positive) or withdrawal (negative); can't go below zero. */
  addContribution(goalId: number, amountMinor: number, date: Day): Promise<void> {
    if (!Number.isInteger(amountMinor) || amountMinor === 0) {
      throw new ValidationError('Contribution must be non-zero');
    }
    return this.db.transaction(async (tx) => {
      if (amountMinor < 0) {
        const s = await tx.first<{ s: number }>('SELECT COALESCE(SUM(amount_minor), 0) AS s FROM goal_contributions WHERE goal_id = ?', [goalId]);
        if ((s?.s ?? 0) + amountMinor < 0) throw new ValidationError('Withdrawal exceeds saved amount');
      }
      await tx.run('INSERT INTO goal_contributions (goal_id, amount_minor, day, created_at) VALUES (?, ?, ?, ?)', [goalId, amountMinor, dayKey(date), this.nowUtc]);
    });
  }
}

function nonNegative(minor: number) {
  if (!Number.isSafeInteger(minor) || minor < 0) throw new ValidationError('Amount must be zero or more');
}

/** Rate 0..100 % with at most 2 decimals → basis points; payment and remaining checked. */
function validDebt(d: { name: string; remainingMinor: number; annualRatePercent: number; monthlyPaymentMinor: number; dueDay: number | null }) {
  const name = nonBlank(d.name, 'Debt name');
  positive(d.remainingMinor);
  nonNegative(d.monthlyPaymentMinor);
  const rateBp = Math.round(d.annualRatePercent * 100);
  if (!Number.isFinite(d.annualRatePercent) || rateBp < 0 || rateBp > 10000 || Math.abs(rateBp - d.annualRatePercent * 100) > 1e-6) {
    throw new ValidationError('Rate must be 0–100 with at most 2 decimals');
  }
  if (d.dueDay != null && (!Number.isInteger(d.dueDay) || d.dueDay < 1 || d.dueDay > 31)) throw new ValidationError('Due day must be 1–31');
  return { name, rateBp };
}

/** Tables included in a backup (fixed list — never interpolate user input into SQL). */
/** One list for export and restore, so a table can never be backed up but not restored. */
const EXPORT_TABLES = BACKUP_TABLES;
