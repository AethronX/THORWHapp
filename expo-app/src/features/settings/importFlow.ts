import { Alert } from 'react-native';

import { dayFromDate } from '../../core/dates';
import { type ImportRow, importTotal, planImport, readExpenseCsv } from '../../domain/csvImport';
import { suggestCategory } from '../../domain/smart';
import type { AppState } from '../../state/appController';
import type { Strings } from '../../ui/i18n';
import { confirm } from '../../ui/components';
import { categoryLabel } from '../../ui/format';
import { pickBackupText } from './exportData';

type Controller = {
  exportTables(): Promise<Record<string, Record<string, unknown>[]>>;
  importExpenses(rows: { amountMinor: number; categoryId: number; date: ImportRow['day']; note: string }[]): Promise<unknown>;
};

/**
 * D-175: pick a CSV → read it → show exactly what will be added (and what is skipped and why) → one confirmed,
 * all-or-nothing write. A category named in the file is matched by name; otherwise the app guesses from the note
 * the way quick add does, and falls back to «other». Nothing is added without the user's yes.
 */
export async function runCsvImport(c: Controller, st: AppState, s: Strings, money: (minor: number) => string): Promise<void> {
  const text = await pickBackupText().catch(() => null);
  if (text == null) return;
  const read = readExpenseCsv(text, st.currency, dayFromDate(new Date(st.today.year, st.today.month - 1, st.today.day)));
  if (!read.ok) {
    Alert.alert(s.importTitle, s.importFailed[read.reason]);
    return;
  }
  const existing = ((await c.exportTables()).expenses ?? []) as { day: string; amount_minor: number; note: string }[];
  const { fresh, duplicates } = planImport(read.rows, existing);
  if (fresh.length === 0) {
    Alert.alert(s.importTitle, s.importNothingNew(duplicates, read.unreadable, read.credits));
    return;
  }
  const byName = new Map(st.categories.map((cat) => [categoryLabel(cat, s).trim().toLowerCase(), cat.id]));
  const other = st.categories.find((cat) => cat.key === 'other')?.id ?? st.categories[0].id;
  const rows = fresh.map((r) => ({
    amountMinor: r.amountMinor,
    date: r.day,
    note: r.note,
    categoryId: byName.get(r.categoryName.toLowerCase()) ?? suggestCategory(r.note, st.history, st.categories)?.categoryId ?? other,
  }));
  const yes = await confirm({
    title: s.importConfirmTitle,
    body: s.importConfirmBody(rows.length, money(importTotal(fresh)), duplicates, read.unreadable, read.credits),
    confirmLabel: s.importConfirmAction,
    cancelLabel: s.cancel,
  });
  if (yes) await c.importExpenses(rows);
}
