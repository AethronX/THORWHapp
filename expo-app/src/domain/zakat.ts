/**
 * D-245 — «حاسبة الزكاة»: an estimate of zakat on money, offline.
 *
 * The common rule: 2.5 % of zakatable wealth held for a full lunar year (الحول), when it reaches the nisab. The nisab
 * is taken as the value of 85 g of gold (the most widely used figure today; some use 595 g of silver, which is
 * lower). The app has no network, so the user types today's gold price per gram — it is kept for next time with the
 * day it was entered, and the screen says how old it is.
 *
 * Starting values come from the user's own numbers (cash and bank accounts, savings, cash/bank/gold/investment assets,
 * debts due) and every one can be changed. Scholars differ on personal-use jewellery and on deducting debts; the
 * screen says the result is an estimate and to ask a trusted authority. Pure; integer minor units.
 */
import type { Day } from '../core/dates';

export const ZAKAT_RATE_PER_MILLE = 25; // 2.5 %
export const NISAB_GOLD_GRAMS = 85;

export interface ZakatInput {
  /** Cash in hand and current/bank accounts. */
  cashMinor: number;
  /** Savings accounts and deposits. */
  savingsMinor: number;
  /** Gold and silver kept as savings (by market value). */
  goldMinor: number;
  /** Shares, funds and other investments held for trade or growth (market value). */
  investMinor: number;
  /** Money owed to the user that they expect to get back. */
  receivableMinor: number;
  /** Debts and bills due now, deducted. */
  dueDebtsMinor: number;
  /** Today's price of one gram of gold, in the same currency. 0 = unknown. */
  goldGramPriceMinor: number;
}

export interface ZakatResult {
  /** Zakatable wealth after deducting debts due (never below 0). */
  baseMinor: number;
  /** 85 g × price; null while the price is unknown. */
  nisabMinor: number | null;
  /** Whether the base reaches the nisab; null while the price is unknown. */
  reachesNisab: boolean | null;
  /** 2.5 % of the base when it reaches the nisab, else 0. Rounded to the nearest minor unit, half up. */
  zakatMinor: number;
}

const nonNeg = (n: number) => (Number.isFinite(n) && n > 0 ? Math.round(n) : 0);

export function zakat(i: ZakatInput): ZakatResult {
  const gross = nonNeg(i.cashMinor) + nonNeg(i.savingsMinor) + nonNeg(i.goldMinor) + nonNeg(i.investMinor) + nonNeg(i.receivableMinor);
  const baseMinor = Math.max(0, gross - nonNeg(i.dueDebtsMinor));
  const price = nonNeg(i.goldGramPriceMinor);
  if (price === 0) return { baseMinor, nisabMinor: null, reachesNisab: null, zakatMinor: 0 };
  const nisabMinor = price * NISAB_GOLD_GRAMS;
  const reachesNisab = baseMinor >= nisabMinor;
  // Integer arithmetic: base × 25 / 1000, half up.
  const zakatMinor = reachesNisab ? Math.floor((baseMinor * ZAKAT_RATE_PER_MILLE + 500) / 1000) : 0;
  return { baseMinor, nisabMinor, reachesNisab, zakatMinor };
}

/** The remembered gold price: { priceMinor, day } — read defensively. */
export interface GoldPrice {
  priceMinor: number;
  day: Day;
}

export function parseGoldPrice(raw: string | null | undefined): GoldPrice | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as { priceMinor?: unknown; day?: { year?: unknown; month?: unknown; day?: unknown } };
    const p = Number(o.priceMinor);
    const d = o.day;
    if (!Number.isInteger(p) || p <= 0 || !d || !Number.isInteger(d.year) || !Number.isInteger(d.month) || !Number.isInteger(d.day)) return null;
    return { priceMinor: p, day: { year: d.year as number, month: d.month as number, day: d.day as number } };
  } catch {
    return null;
  }
}
