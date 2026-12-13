import { dayKey, Day, parseDayKey } from '../core/dates';
import { ACCOUNT_KINDS, type AccountBalance, type AccountKind, MAX_ACCOUNTS, type Transfer } from '../domain/accounts';
import type { Db } from './db';
import { SIGNED_EXPENSE } from './schema';
import { nonBlank, positive, ValidationError } from './validation';

interface Row {
  id: number;
  name: string;
  kind: string;
  opening_minor: number;
  opening_day: string;
  inc: number;
  exp: number;
  t_in: number;
  t_out: number;
}

/** Accounts, balances and transfers (D-177). Split out of the main repository. */
export class AccountsRepository {
  constructor(
    private readonly db: Db,
    private readonly now: () => number,
  ) {}

  /** Active accounts with their balances, oldest first. Rows without an account count on the first one. */
  async balances(): Promise<AccountBalance[]> {
    const def = await this.db.first<{ id: number }>('SELECT MIN(id) AS id FROM accounts WHERE archived = 0');
    const d = def?.id ?? -1;
    const rows = await this.db.all<Row>(
      `SELECT a.id, a.name, a.kind, a.opening_minor, a.opening_day,
        (SELECT COALESCE(SUM(i.amount_minor), 0) FROM incomes i WHERE (i.account_id = a.id OR (i.account_id IS NULL AND a.id = ?)) AND i.created_at > a.created_at) AS inc,
        (SELECT COALESCE(SUM(${SIGNED_EXPENSE('e.')}), 0) FROM expenses e WHERE (e.account_id = a.id OR (e.account_id IS NULL AND a.id = ?)) AND (e.day > a.opening_day OR (e.day = a.opening_day AND e.created_at > a.created_at))) AS exp,
        (SELECT COALESCE(SUM(t.amount_minor), 0) FROM transfers t WHERE t.to_id = a.id AND (t.day > a.opening_day OR (t.day = a.opening_day AND t.created_at > a.created_at))) AS t_in,
        (SELECT COALESCE(SUM(t.amount_minor), 0) FROM transfers t WHERE t.from_id = a.id AND (t.day > a.opening_day OR (t.day = a.opening_day AND t.created_at > a.created_at))) AS t_out
       FROM accounts a WHERE a.archived = 0 ORDER BY a.id`,
      [d, d],
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      kind: (ACCOUNT_KINDS as readonly string[]).includes(r.kind) ? (r.kind as AccountKind) : 'other',
      openingMinor: r.opening_minor,
      openingDay: parseDayKey(r.opening_day),
      balanceMinor: r.opening_minor + r.inc - r.exp + r.t_in - r.t_out,
      isDefault: r.id === d,
    }));
  }

  async add(a: { name: string; kind: AccountKind; openingMinor: number; today: Day }): Promise<number> {
    const name = nonBlank(a.name, 'Account name');
    if (!(ACCOUNT_KINDS as readonly string[]).includes(a.kind)) throw new ValidationError('Unknown account kind');
    if (!Number.isSafeInteger(a.openingMinor)) throw new ValidationError('Opening balance must be a whole number of minor units');
    const n = await this.db.first<{ n: number }>('SELECT COUNT(*) AS n FROM accounts WHERE archived = 0');
    if ((n?.n ?? 0) >= MAX_ACCOUNTS) throw new ValidationError('Too many accounts');
    const r = await this.db.run('INSERT INTO accounts (name, kind, opening_minor, opening_day, created_at) VALUES (?, ?, ?, ?, ?)', [name, a.kind, a.openingMinor, dayKey(a.today), this.now()]);
    return r.lastInsertRowId;
  }

  async rename(id: number, name: string) {
    await this.db.run('UPDATE accounts SET name = ? WHERE id = ?', [nonBlank(name, 'Account name'), id]);
  }

  /** Hides an account. Its rows move to the first remaining account, so no money disappears from the totals. */
  async archive(id: number) {
    await this.db.transaction(async (tx) => {
      const left = await tx.first<{ n: number }>('SELECT COUNT(*) AS n FROM accounts WHERE archived = 0 AND id != ?', [id]);
      if ((left?.n ?? 0) === 0) throw new ValidationError('Keep at least one account');
      await tx.run('UPDATE expenses SET account_id = NULL WHERE account_id = ?', [id]);
      await tx.run('UPDATE incomes SET account_id = NULL WHERE account_id = ?', [id]);
      await tx.run('UPDATE accounts SET archived = 1 WHERE id = ?', [id]);
    });
  }

  async transfers(limit = 50): Promise<Transfer[]> {
    const rows = await this.db.all<{ id: number; from_id: number; to_id: number; amount_minor: number; day: string; note: string }>(
      'SELECT t.id, t.from_id, t.to_id, t.amount_minor, t.day, t.note FROM transfers t JOIN accounts f ON f.id = t.from_id JOIN accounts o ON o.id = t.to_id WHERE f.archived = 0 AND o.archived = 0 ORDER BY t.day DESC, t.id DESC LIMIT ?',
      [limit],
    );
    return rows.map((r) => ({ id: r.id, fromId: r.from_id, toId: r.to_id, amountMinor: r.amount_minor, day: parseDayKey(r.day), note: r.note }));
  }

  /** D-225: every transfer dated within [from, to] (the viewed month), newest first, for the unified list. */
  async transfersIn(from: Day, to: Day): Promise<Transfer[]> {
    const rows = await this.db.all<{ id: number; from_id: number; to_id: number; amount_minor: number; day: string; note: string }>(
      'SELECT id, from_id, to_id, amount_minor, day, note FROM transfers WHERE day BETWEEN ? AND ? ORDER BY day DESC, id DESC',
      [dayKey(from), dayKey(to)],
    );
    return rows.map((r) => ({ id: r.id, fromId: r.from_id, toId: r.to_id, amountMinor: r.amount_minor, day: parseDayKey(r.day), note: r.note }));
  }

  private async checkTransfer(t: { fromId: number; toId: number; amountMinor: number }) {
    positive(t.amountMinor);
    if (t.fromId === t.toId) throw new ValidationError('Pick two different accounts');
    const ok = await this.db.first<{ n: number }>('SELECT COUNT(*) AS n FROM accounts WHERE archived = 0 AND id IN (?, ?)', [t.fromId, t.toId]);
    if (ok?.n !== 2) throw new ValidationError('Unknown account');
  }

  /** D-225: one transfer by id (null when gone), for its edit screen. */
  async transfer(id: number): Promise<Transfer | null> {
    const r = await this.db.first<{ id: number; from_id: number; to_id: number; amount_minor: number; day: string; note: string }>('SELECT id, from_id, to_id, amount_minor, day, note FROM transfers WHERE id = ?', [id]);
    return r ? { id: r.id, fromId: r.from_id, toId: r.to_id, amountMinor: r.amount_minor, day: parseDayKey(r.day), note: r.note } : null;
  }

  /** D-225: edit a transfer — same rules as adding one; the row keeps its id and creation time. */
  async updateTransfer(t: { id: number; fromId: number; toId: number; amountMinor: number; day: Day; note?: string }) {
    await this.checkTransfer(t);
    const r = await this.db.run('UPDATE transfers SET from_id = ?, to_id = ?, amount_minor = ?, day = ?, note = ? WHERE id = ?', [t.fromId, t.toId, t.amountMinor, dayKey(t.day), (t.note ?? '').trim(), t.id]);
    if (r.changes === 0) throw new ValidationError('Unknown transfer');
  }

  async addTransfer(t: { fromId: number; toId: number; amountMinor: number; day: Day; note?: string }): Promise<number> {
    await this.checkTransfer(t);
    const r = await this.db.run('INSERT INTO transfers (from_id, to_id, amount_minor, day, note, created_at) VALUES (?, ?, ?, ?, ?, ?)', [t.fromId, t.toId, t.amountMinor, dayKey(t.day), (t.note ?? '').trim(), this.now()]);
    return r.lastInsertRowId;
  }

  async deleteTransfer(id: number) {
    await this.db.run('DELETE FROM transfers WHERE id = ?', [id]);
  }

  /** Files an expense under an account (null = back to the default one). */
  async assignExpense(expenseId: number, accountId: number | null) {
    await this.db.run('UPDATE expenses SET account_id = ? WHERE id = ?', [accountId, expenseId]);
  }
}
