import { cycleEndDay, cycleLength, cycleStartDay } from '../core/cycle';
import { addDays, addMonths, Day, dayFromDate, dayKey, monthKey, parseDayKey, parseMonthKey, YearMonth } from '../core/dates';
import type { BackupRow, BackupTable } from '../domain/backup';
import type { LedgerTx } from '../domain/ledger';
import { AccountsRepository } from './accountsRepository';
import { LedgerRepository } from './ledgerRepository';
import type { MonthTotals } from '../domain/analytics';
import { ASSET_KINDS, TRANSACTION_SOURCES } from '../domain/models';
import type { Asset, AssetKind, Budget, Category, Debt, Expense, IncomeEntry, SavingsGoal, TransactionSource } from '../domain/models';

import { exportTables, restoreTables } from './backupTables';
import type { Db, DbExecutor } from './db';
import { toCategory, type CategoryRow } from './rows';
import { SIGNED_EXPENSE } from './schema';
import { SettingKeys } from './settingKeys';
import { nonBlank, nonNegative, positive, validDebt, ValidationError } from './validation';

/** A stored provenance value, or 'unknown' for anything this app version does not recognise. */
const toSource = (v: string): TransactionSource => ((TRANSACTION_SOURCES as readonly string[]).includes(v) ? (v as TransactionSource) : 'unknown');

export { SettingKeys } from './settingKeys';
export { ValidationError } from './validation';


/**
 * Single local repository for all user finance data. v1 is local-only and
 * single-profile (no accounts, no sync), so no cross-user data path exists.
 */
export class FinanceRepository {
  constructor(
    private readonly db: Db,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  /** First day of the financial month, 1..28 (D-176). 1 = the calendar month, as before. */
  cycleStart = 1;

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

  /** Several writes that succeed or fail together. */
  atomically<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
    return this.db.transaction(fn);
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
          await tx.run("INSERT INTO incomes (month, amount_minor, label, created_at, updated_at, source) VALUES (?, ?, ?, ?, ?, 'manual')", [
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
    const start = cycleStartDay(month, this.cycleStart);
    const last = Math.min(Math.max(1, day), cycleLength(month, this.cycleStart));
    const row = await this.db.first<{ total: number | null }>(`SELECT SUM(${SIGNED_EXPENSE()}) AS total FROM expenses WHERE day BETWEEN ? AND ?`, [dayKey(start), dayKey(addDays(start, last - 1))]);
    return row?.total ?? 0;
  }

  /** SQL for «the cycle a day belongs to», as 'YYYY-MM' (D-176): the day moved back by (start − 1) days, then its month. */
  private get cycleSql() {
    return `substr(date(day, '-${this.cycleStart - 1} days'), 1, 7)`;
  }

  async monthlyTotals(last: YearMonth, count: number): Promise<MonthTotals[]> {
    const months: YearMonth[] = [];
    for (let i = count - 1; i >= 0; i--) months.push(addMonths(last, -i));
    const first = months[0];
    const exp = await this.db.all<{ m: string; total: number }>(
      `SELECT ${this.cycleSql} AS m, SUM(${SIGNED_EXPENSE()}) AS total FROM expenses
       WHERE day BETWEEN ? AND ? GROUP BY m`,
      [dayKey(cycleStartDay(first, this.cycleStart)), dayKey(cycleEndDay(last, this.cycleStart))],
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
    const exp = await this.db.all<{ m: string; total: number }>(`SELECT ${this.cycleSql} AS m, SUM(${SIGNED_EXPENSE()}) AS total FROM expenses WHERE day < ? GROUP BY m`, [dayKey(cycleStartDay(month, this.cycleStart))]);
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

  /** Renames a category and/or changes its icon (any category, built-in too). `name` null keeps the current name. */
  async renameCategory(id: number, name: string | null, iconCode?: number) {
    if (name === null) {
      if (iconCode !== undefined) await this.db.run('UPDATE categories SET icon_code = ? WHERE id = ?', [iconCode, id]);
      return;
    }
    const n = nonBlank(name, 'Category name');
    if (iconCode === undefined) await this.db.run('UPDATE categories SET name = ? WHERE id = ?', [n, id]);
    else await this.db.run('UPDATE categories SET name = ?, icon_code = ? WHERE id = ?', [n, iconCode, id]);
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
      created_at: number;
      account_id: number | null;
      kind: string;
      refund_of: number | null;
      source: string;
    }>(
      `SELECT id, amount_minor, category_id, day, note, created_at, account_id, kind, refund_of, source FROM expenses
       WHERE day BETWEEN ? AND ? ORDER BY day DESC, id DESC`,
      [dayKey(cycleStartDay(from, this.cycleStart)), dayKey(cycleEndDay(to, this.cycleStart))],
    );
    return rows.map((r) => ({
      id: r.id,
      amountMinor: r.amount_minor,
      categoryId: r.category_id,
      date: parseDayKey(r.day),
      note: r.note,
      loggedAt: r.created_at,
      accountId: r.account_id,
      source: toSource(r.source),
      // D-225: a refund is read as negative spending, so every sum nets it out with no special case.
      ...(r.kind === 'refund' ? { amountMinor: -r.amount_minor, kind: 'refund' as const, refundOf: r.refund_of } : null),
    }));
  }

  async addExpense(e: Omit<Expense, 'id'>, tx: DbExecutor = this.db): Promise<number> {
    positive(e.amountMinor);
    const now = this.nowUtc;
    const r = await tx.run(
      `INSERT INTO expenses (amount_minor, category_id, day, note, created_at, updated_at, account_id, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [e.amountMinor, e.categoryId, dayKey(e.date), e.note.trim(), now, now, e.accountId ?? null, e.source && e.source !== 'unknown' ? e.source : 'manual'],
    );
    return r.lastInsertRowId;
  }

  async updateExpense(e: Expense) {
    // A refund arrives signed (negative); it is stored as a positive amount and keeps its kind (D-225).
    const amount = e.kind === 'refund' ? -e.amountMinor : e.amountMinor;
    positive(amount);
    await this.db.transaction(async (tx) => {
      const row = await tx.first<{ kind: string; refund_of: number | null }>('SELECT kind, refund_of FROM expenses WHERE id = ?', [e.id]);
      if (row?.kind === 'refund' && row.refund_of != null) await this.checkRefundRoom(tx, row.refund_of, amount, e.id);
      if (row?.kind === 'expense') {
        const back = await tx.first<{ n: number | null }>("SELECT SUM(amount_minor) AS n FROM expenses WHERE kind = 'refund' AND refund_of = ?", [e.id]);
        if ((back?.n ?? 0) > amount) throw new ValidationError('Amount is below what was already refunded');
      }
      await tx.run(
        // An edit that does not mention an account keeps the one it has (D-177).
        `UPDATE expenses SET amount_minor = ?, category_id = ?, day = ?, note = ?, updated_at = ?${e.accountId === undefined ? '' : ', account_id = ?'}
         WHERE id = ?`,
        [amount, e.categoryId, dayKey(e.date), e.note.trim(), this.nowUtc, ...(e.accountId === undefined ? [] : [e.accountId]), e.id],
      );
    });
  }

  /** Throws when `amount` more would refund an expense past what was paid for it. `except` = a refund being edited. */
  private async checkRefundRoom(tx: DbExecutor, expenseId: number, amount: number, except = -1) {
    const orig = await tx.first<{ amount_minor: number; kind: string }>('SELECT amount_minor, kind FROM expenses WHERE id = ?', [expenseId]);
    if (!orig || orig.kind !== 'expense') throw new ValidationError('Unknown expense');
    const done = await tx.first<{ n: number | null }>("SELECT SUM(amount_minor) AS n FROM expenses WHERE kind = 'refund' AND refund_of = ? AND id != ?", [expenseId, except]);
    if ((done?.n ?? 0) + amount > orig.amount_minor) throw new ValidationError('Refund exceeds the amount paid');
  }

  /**
   * D-225: money back for something bought. Stored once, as a refund row in its category and account;
   * linked to the original expense when there is one (which also fills in category and account).
   */
  async addRefund(f: { amountMinor: number; date: Day; note: string; refundOf?: number | null; categoryId?: number; accountId?: number | null }): Promise<number> {
    positive(f.amountMinor);
    return this.db.transaction(async (tx) => {
      let categoryId = f.categoryId;
      let accountId = f.accountId ?? null;
      if (f.refundOf != null) {
        await this.checkRefundRoom(tx, f.refundOf, f.amountMinor);
        const o = await tx.first<{ category_id: number; account_id: number | null }>('SELECT category_id, account_id FROM expenses WHERE id = ?', [f.refundOf]);
        categoryId = categoryId ?? o!.category_id;
        accountId = f.accountId === undefined ? o!.account_id : accountId;
      }
      if (categoryId == null) throw new ValidationError('Pick a category');
      const now = this.nowUtc;
      const r = await tx.run(
        `INSERT INTO expenses (amount_minor, category_id, day, note, created_at, updated_at, account_id, kind, refund_of, source)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'refund', ?, 'manual')`,
        [f.amountMinor, categoryId, dayKey(f.date), f.note.trim(), now, now, accountId, f.refundOf ?? null],
      );
      return r.lastInsertRowId;
    });
  }

  async deleteExpense(id: number) {
    await this.db.run('DELETE FROM expenses WHERE id = ?', [id]);
  }

  // -- income ----------------------------------------------------------------

  async incomesFor(month: YearMonth): Promise<IncomeEntry[]> {
    const rows = await this.db.all<{ id: number; month: string; amount_minor: number; label: string; account_id: number | null; source: string }>('SELECT id, month, amount_minor, label, account_id, source FROM incomes WHERE month = ? ORDER BY id', [
      monthKey(month),
    ]);
    return rows.map((r) => ({
      id: r.id,
      month: parseMonthKey(r.month),
      amountMinor: r.amount_minor,
      label: r.label,
      accountId: r.account_id,
      source: toSource(r.source),
    }));
  }

  async addIncome(month: YearMonth, amountMinor: number, label = '', source: TransactionSource = 'manual'): Promise<number> {
    positive(amountMinor);
    const now = this.nowUtc;
    const r = await this.db.run('INSERT INTO incomes (month, amount_minor, label, created_at, updated_at, source) VALUES (?, ?, ?, ?, ?, ?)', [monthKey(month), amountMinor, label.trim(), now, now, source === 'unknown' ? 'manual' : source]);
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
        await tx.run("INSERT INTO incomes (month, amount_minor, label, created_at, updated_at, source) VALUES (?, ?, ?, ?, ?, 'manual')", [monthKey(to), r.amount_minor, r.label, now, now]);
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
        await tx.run("INSERT INTO expenses (amount_minor, category_id, day, note, created_at, updated_at, source) VALUES (?, ?, ?, ?, ?, ?, 'manual')", [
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

  /** Every table, as stored, for a manual backup file (see backupTables.ts). */
  exportTables(): Promise<Record<string, Record<string, unknown>[]>> {
    return exportTables(this.db);
  }

  /** Replaces everything with a parsed backup, all or nothing (see backupTables.ts). */
  restoreTables(tables: Partial<Record<BackupTable, BackupRow[]>>): Promise<void> {
    return restoreTables(this.db, tables);
  }

  // -- investments ledger (v3, D-059): see ledgerRepository.ts -------------------

  private ledgerRepo?: LedgerRepository;
  private get ledger() {
    return (this.ledgerRepo ??= new LedgerRepository(this.db, () => this.nowUtc));
  }
  holdings = () => this.ledger.holdings();
  holdingTxs = () => this.ledger.holdingTxs();
  addHolding = (h: Parameters<LedgerRepository['addHolding']>[0]) => this.ledger.addHolding(h);
  setHoldingPrice = (id: number, priceMinor: number | null, day: Day) => this.ledger.setHoldingPrice(id, priceMinor, day);
  deleteHolding = (id: number) => this.ledger.deleteHolding(id);
  addHoldingTx = (t: Omit<LedgerTx, 'id'>) => this.ledger.addHoldingTx(t);
  deleteHoldingTx = (id: number) => this.ledger.deleteHoldingTx(id);

  // -- accounts and transfers (v4, D-177): see accountsRepository.ts ------------------

  private accountsRepo?: AccountsRepository;
  get accounts() {
    return (this.accountsRepo ??= new AccountsRepository(this.db, () => this.nowUtc));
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

