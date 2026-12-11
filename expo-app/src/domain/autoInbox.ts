/**
 * D-207 — the automatic-logging inbox. A bank alert reaches the app (pasted, shared, or sent by an iOS Shortcut
 * as `tharwati://auto?text=…`), is read on the device by `smsParse`, and waits here until the person confirms it.
 * Nothing is recorded without a tap, and the message text itself is never stored: only the amount, the shop and
 * the card's last four digits. Pure functions; the controller keeps the list as a JSON setting.
 */
import type { Currency } from '../core/currency';
import { type SmsKind, parseBankSms } from './smsParse';

export interface PendingItem {
  /** Hash of the message, so the same alert arriving twice is one item. */
  id: string;
  kind: Exclude<SmsKind, 'credit'>;
  amountMinor: number;
  currencyCode: string;
  merchant: string | null;
  cardLast4: string | null;
  /** The message's currency differs from the app's: shown as written, never converted or auto-saved. */
  foreign: boolean;
}

export const MAX_PENDING = 50;
const MAX_TEXT = 1000;

/** A short, stable hash of the text (not cryptographic; only for telling two messages apart). */
export function messageId(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export function parsePending(raw: string | undefined): PendingItem[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v
      .filter((x): x is PendingItem => !!x && typeof x.id === 'string' && Number.isInteger(x.amountMinor) && x.amountMinor > 0 && typeof x.currencyCode === 'string')
      .slice(0, MAX_PENDING);
  } catch {
    return [];
  }
}

export type IngestResult = 'added' | 'duplicate' | 'credit' | 'unknown';

/** Reads one message. `list` is returned unchanged unless the message became a new item. */
export function ingest(list: readonly PendingItem[], text: string, currency: Currency): { list: readonly PendingItem[]; result: IngestResult; item?: PendingItem } {
  const t = text.slice(0, MAX_TEXT);
  const c = parseBankSms(t, currency);
  if (!c) return { list, result: 'unknown' };
  if (c.isCredit) return { list, result: 'credit' };
  const id = messageId(t.trim());
  if (list.some((x) => x.id === id)) return { list, result: 'duplicate' };
  const item: PendingItem = { id, kind: c.kind === 'credit' ? 'purchase' : c.kind, amountMinor: c.amountMinor, currencyCode: c.currencyCode, merchant: c.merchant, cardLast4: c.cardLast4, foreign: c.foreignCurrency };
  return { list: [item, ...list].slice(0, MAX_PENDING), result: 'added', item };
}

export const removePending = (list: readonly PendingItem[], id: string): readonly PendingItem[] => list.filter((x) => x.id !== id);
