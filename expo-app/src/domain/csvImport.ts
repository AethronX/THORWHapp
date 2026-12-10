/**
 * Import expenses from a CSV file (D-175): Tharwati's own export, or a bank-statement/spreadsheet export.
 * Pure and tested; nothing here touches the database. The user always sees a preview and confirms.
 *
 * Rules (each is a test): needs a header row naming a date and an amount column; dates are
 * YYYY-MM-DD or DAY/MONTH/YEAR (never guessed as month-first) and never in the future; if any amount in the
 * file is negative, negatives are the spending and positives (credits) are skipped, otherwise every amount
 * is spending; a row that cannot be read is counted and skipped, never invented; a row already in the app
 * (same day, amount and note) is not added again, so re-importing a file never doubles it.
 */
import { normalizeDigits, parseAmount } from '../core/amountParser';
import type { Currency } from '../core/currency';
import { compareDays, Day, daysInMonth, dayKey } from '../core/dates';

export const MAX_IMPORT_ROWS = 5000;

/** RFC 4180 reader: quotes, doubled quotes, CRLF/LF, a leading BOM. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',' || ch === ';') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

const DATE_NAMES = ['date', 'التاريخ', 'تاريخ', 'transaction date', 'booking date', 'posting date', 'value date', 'day'];
const AMOUNT_NAMES = ['amount', 'المبلغ', 'مبلغ', 'debit', 'withdrawal', 'value', 'مدين', 'السحب'];
const NOTE_NAMES = ['note', 'notes', 'ملاحظة', 'ملاحظات', 'description', 'details', 'narration', 'memo', 'merchant', 'payee', 'التفاصيل', 'البيان', 'الوصف'];
const CATEGORY_NAMES = ['category', 'التصنيف', 'الفئة'];

const find = (header: string[], names: string[]) => header.findIndex((h) => names.includes(h.trim().toLowerCase()));

/** YYYY-MM-DD / YYYY/MM/DD / DD/MM/YYYY / DD-MM-YYYY / DD.MM.YYYY → a real calendar day, or null. */
export function parseCsvDate(raw: string): Day | null {
  const s = normalizeDigits(raw.trim().replace(/[T ].*$/, ''));
  let y: number, m: number, d: number;
  let r = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (r) [y, m, d] = [+r[1], +r[2], +r[3]];
  else if ((r = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s))) [d, m, y] = [+r[1], +r[2], +r[3]];
  else return null;
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null;
  return { year: y, month: m, day: d };
}

/** An amount cell → signed minor units. Currency words/symbols and spaces are ignored; (5.000) and -5.000 are both negative. */
function parseSignedAmount(raw: string, currency: Currency): { minor: number; negative: boolean } | null {
  let s = normalizeDigits(raw.trim());
  const negative = /^\(.*\)$/.test(s) || /(^|\s)-/.test(s) || /-$/.test(s);
  s = s.replace(/[^\d.,_]/g, '');
  // «5.0000» with a 3-digit currency: extra zeros are not extra precision.
  s = s.replace(/^(\d+\.\d{0,})$/, (m) => {
    const [i, f] = m.split('.');
    return f.length > currency.exponent && /^0+$/.test(f.slice(currency.exponent)) ? `${i}.${f.slice(0, currency.exponent)}` : m;
  });
  const p = parseAmount(s, currency);
  return p.ok ? { minor: p.minor, negative } : null;
}

export interface ImportRow {
  day: Day;
  amountMinor: number;
  note: string;
  /** Category name from the file, if it has that column ('' otherwise). */
  categoryName: string;
}

export type CsvRead =
  | { ok: true; rows: ImportRow[]; unreadable: number; credits: number }
  | { ok: false; reason: 'noColumns' | 'tooMany' | 'empty' };

export function readExpenseCsv(text: string, currency: Currency, today: Day): CsvRead {
  const all = parseCsv(text);
  if (all.length < 2) return { ok: false, reason: 'empty' };
  if (all.length - 1 > MAX_IMPORT_ROWS) return { ok: false, reason: 'tooMany' };
  const header = all[0].map((h) => h.trim().toLowerCase());
  const di = find(header, DATE_NAMES);
  const ai = find(header, AMOUNT_NAMES);
  if (di < 0 || ai < 0) return { ok: false, reason: 'noColumns' };
  const ni = find(header, NOTE_NAMES);
  const ci = find(header, CATEGORY_NAMES);
  const parsed: { day: Day; minor: number; negative: boolean; note: string; categoryName: string }[] = [];
  let unreadable = 0;
  for (const r of all.slice(1)) {
    const day = parseCsvDate(r[di] ?? '');
    const amt = parseSignedAmount(r[ai] ?? '', currency);
    if (!day || !amt || compareDays(day, today) > 0) {
      unreadable++;
      continue;
    }
    // Our own export prefixes formula-looking notes with ' (CSV-injection guard): undo that.
    const note = (ni >= 0 ? (r[ni] ?? '') : '').replace(/^'(?=[=+\-@])/, '').trim().slice(0, 120);
    parsed.push({ day, minor: amt.minor, negative: amt.negative, note, categoryName: ci >= 0 ? (r[ci] ?? '').trim() : '' });
  }
  const signed = parsed.some((p) => p.negative);
  const spending = signed ? parsed.filter((p) => p.negative) : parsed;
  return { ok: true, rows: spending.map((p) => ({ day: p.day, amountMinor: p.minor, note: p.note, categoryName: p.categoryName })), unreadable, credits: parsed.length - spending.length };
}

/**
 * Drops rows the app already has. Counted as a multiset: if the app has two «coffee 1.500» on a day and the file has
 * three, one is new — two real coffees on one day are not duplicates of each other.
 */
export function planImport(rows: ImportRow[], existing: { day: string; amount_minor: number; note: string }[]): { fresh: ImportRow[]; duplicates: number } {
  const have = new Map<string, number>();
  const key = (day: string, minor: number, note: string) => `${day}|${minor}|${note.trim()}`;
  for (const e of existing) have.set(key(e.day, e.amount_minor, e.note ?? ''), (have.get(key(e.day, e.amount_minor, e.note ?? '')) ?? 0) + 1);
  const fresh: ImportRow[] = [];
  let duplicates = 0;
  for (const r of rows) {
    const k = key(dayKey(r.day), r.amountMinor, r.note);
    const n = have.get(k) ?? 0;
    if (n > 0) {
      have.set(k, n - 1);
      duplicates++;
    } else fresh.push(r);
  }
  return { fresh, duplicates };
}

/** Sum used by the preview. */
export const importTotal = (rows: ImportRow[]) => rows.reduce((t, r) => t + r.amountMinor, 0);
