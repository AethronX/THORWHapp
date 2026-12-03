/**
 * «اسأل ثروتي» (Ask Tharwati): questions about the user's own money in
 * everyday Arabic — Modern Standard or Gulf dialect — or English, understood
 * ON THE DEVICE by rules. No AI service, no network: nothing leaves the phone.
 *
 * This file only turns a question into an `Intent`. `state/assistant.ts`
 * answers it from the same selectors the screens use, so an answer can never
 * disagree with a screen. Pure and deterministic; tested in
 * __tests__/ask.test.ts.
 */
import type { Currency } from '../core/currency';
import { keywordCategoryKey, normalizeText } from './smart';
import { parseTextEntry } from './textEntry';

export type AskPeriod = 'today' | 'yesterday' | 'week' | 'month' | 'lastMonth';

export type AskTarget =
  /** `phrase`: the user's word when the category was inferred from it ("بيتزا" → food) rather than named. */
  | { kind: 'category'; categoryId: number; phrase?: string }
  /** Expenses whose note contains all these words; `label` is the user's own spelling. */
  | { kind: 'note'; words: string[]; label: string }
  /** Something named that matches nothing recorded and no category. */
  | { kind: 'missing'; label: string };

export type Intent =
  | { kind: 'spent'; period: AskPeriod; target: AskTarget | null }
  | { kind: 'afford'; amountMinor: number; target: AskTarget | null }
  | { kind: 'today' }
  | { kind: 'top'; period: AskPeriod }
  | { kind: 'compare'; target: AskTarget | null }
  | { kind: 'forecast' }
  | { kind: 'budget'; categoryId: number | null }
  | { kind: 'goal'; goalId: number | null }
  | { kind: 'subscriptions' }
  | { kind: 'save' }
  | { kind: 'upcoming' }
  /** A year or several months: beyond the four months the app keeps loaded. */
  | { kind: 'longRange' }
  | { kind: 'unknown' };

export interface AskContext {
  currency: Currency;
  /** Active categories, labelled in the UI language. */
  categories: readonly { id: number; key: string | null; label: string }[];
  goals: readonly { id: number; name: string }[];
  /** Notes of the loaded expenses, newest first (the first spelling is shown back). */
  notes: readonly string[];
}

// -----------------------------------------------------------------------------
// Words
// -----------------------------------------------------------------------------

/**
 * Attached particles off: «بالمطاعم» → «مطاعم», «وللقهوة» → «قهوه»,
 * «هالشهر» → «شهر», «عالقهوة» → «قهوه». Runs after `normalizeText` (which already drops «ال»).
 */
function stem(w: string): string {
  let x = w;
  if (x.length > 4 && /^[وف](ال|بال|لل|كال)/.test(x)) x = x.slice(1);
  if (x.length > 4 && /^(بال|كال|هال|عال)/.test(x)) return x.slice(3);
  if (x.length > 3 && x.startsWith('لل')) return x.slice(2);
  if (x.length > 4 && x.startsWith('ال')) return x.slice(2);
  return x;
}

/** Normalised, stemmed words of a text. */
export function askWords(text: string): string[] {
  return normalizeText(text).split(' ').filter(Boolean).map(stem);
}

const set = (...xs: string[]) => new Set(xs.flatMap(askWords));

const HOW_MUCH = set('كم', 'قديش', 'شقد', 'بكم', 'كام', 'how', 'much', 'total', 'مجموع', 'إجمالي');
const SPENT = set('صرفت', 'صرف', 'صرفنا', 'دفعت', 'أنفقت', 'مصروف', 'مصروفي', 'مصاريف', 'مصاريفي', 'مصروفاتي', 'spent', 'spend', 'spending', 'paid', 'expenses');
const AFFORD = set('أقدر', 'نقدر', 'يمديني', 'يمدي', 'أستطيع', 'ينفع', 'أشتري', 'نشتري', 'شراء', 'afford', 'buy', 'purchase', 'can');
const LEFT = set('باقي', 'متبقي', 'يتبقى', 'بقي', 'متاح', 'مسموح', 'left', 'remaining', 'available');
const FORECAST = set('توقع', 'متوقع', 'توقعات', 'أتوقع', 'بصرف', 'سأصرف', 'هصرف', 'forecast', 'predict', 'projected');
const COMPARE = set('قارن', 'قارنها', 'مقارنة', 'مقابل', 'compare', 'comparison', 'vs', 'versus');
const MORE_LESS = set('أكثر', 'أقل', 'زاد', 'زادت', 'نقص', 'more', 'less');
const QWORD = set('وش', 'ايش', 'شو', 'ماذا', 'what', 'which', 'وين', 'أين', 'where');
const TOP = set('أكثر', 'أعلى', 'أغلى', 'أكبر', 'وين', 'أين', 'يروح', 'تروح', 'راحت', 'تذهب', 'يذهب', 'where', 'most', 'top', 'biggest');
const BUDGET = set('ميزانية', 'ميزانيتي', 'ميزانيات', 'ميزانياتي', 'حد', 'حدود', 'budget', 'budgets', 'limit');
const GOAL = set('هدف', 'هدفي', 'لهدف', 'لهدفي', 'أهداف', 'أهدافي', 'أوصل', 'يوصل', 'goal', 'goals', 'reach');
const SUBS = set('اشتراك', 'اشتراكات', 'اشتراكاتي', 'subscription', 'subscriptions');
const SAVE = set('أوفر', 'وفر', 'نوفر', 'توفير', 'أدخر', 'أقتصد', 'save', 'saving', 'cut');
const UPCOMING = set('قادم', 'قادمة', 'القادمة', 'جاي', 'جاية', 'الجاية', 'مستحق', 'مستحقة', 'مستحقات', 'التزامات', 'التزاماتي', 'أدفع', 'ندفع', 'upcoming', 'due', 'owe');
const YEAR = set('سنة', 'السنة', 'العام', 'year');
const MONTHS_PLURAL = set('شهور', 'أشهر', 'months');

const TODAY = set('اليوم', 'today');
const YESTERDAY = set('أمس', 'البارحة', 'yesterday');
const WEEK = set('أسبوع', 'week');
const MONTH = set('شهر', 'month');
const PREV = set('الماضي', 'فات', 'السابق', 'قبل', 'last', 'previous');
const DAYS = set('أيام', 'days');
const PERIOD = new Set([...TODAY, ...YESTERDAY, ...WEEK, ...MONTH, ...PREV, ...DAYS, ...set('آخر', 'هذا', 'هذه', 'this')]);

/** Prepositions after which the thing asked about is named: «على القهوة», «on coffee». */
const PREP = set('على', 'عل', 'ع', 'في', 'on', 'for');
const STOP = set(
  ...['هل', 'يا', 'ثروتي', 'أنا', 'لي', 'ليا', 'عليه', 'عليها', 'من', 'عن', 'إلى', 'هذا', 'هذه', 'هذي', 'ذا', 'شي', 'شيء', 'اللي', 'الي', 'كل', 'بس', 'لو', 'ممكن', 'ولا'],
  ...['i', 'did', 'do', 'does', 'me', 'my', 'of', 'is', 'a', 'an', 'the', 'to', 'have', 'with', 'this', 'in', 'so', 'far'],
);
const ALL_KNOWN = new Set([HOW_MUCH, SPENT, AFFORD, LEFT, FORECAST, COMPARE, MORE_LESS, QWORD, TOP, BUDGET, GOAL, SUBS, SAVE, UPCOMING, YEAR, MONTHS_PLURAL, PERIOD, PREP, STOP].flatMap((x) => [...x]));

/** Category-level words for the built-in categories (items like «بنزين» are left to notes and keywords). */
const SYN_RAW: Record<string, string[]> = {
  food: ['أكل', 'طعام', 'مطاعم', 'بقالة', 'مقاضي', 'food', 'groceries', 'restaurants', 'eating'],
  transport: ['مواصلات', 'تنقل', 'سيارة', 'سيارتي', 'transport', 'car'],
  housing: ['سكن', 'housing', 'rent'],
  utilities: ['فواتير', 'كهرباء', 'ماء', 'utilities', 'bills'],
  telecom: ['اتصالات', 'هاتف', 'انترنت', 'النت', 'telecom', 'internet', 'phone'],
  health: ['صحة', 'علاج', 'health', 'medical'],
  education: ['تعليم', 'دراسة', 'مدارس', 'education', 'school'],
  family: ['عائلة', 'أهل', 'هدايا', 'family', 'gifts'],
  shopping: ['تسوق', 'مشتريات', 'ملابس', 'shopping', 'clothes'],
  entertainment: ['ترفيه', 'طلعات', 'سفر', 'entertainment', 'fun', 'travel'],
  debt: ['قروض', 'أقساط', 'ديون', 'debt', 'loans', 'instalments'],
  other: ['أخرى', 'other'],
};
const SYN: Record<string, Set<string>> = Object.fromEntries(Object.entries(SYN_RAW).map(([k, v]) => [k, set(...v)]));

interface Tok {
  w: string;
  /** The user's own token, punctuation removed. */
  raw: string;
}

function tokens(text: string): Tok[] {
  const out: Tok[] = [];
  for (const piece of text.split(/\s+/)) {
    const raw = piece.replace(/[؟?!،,.:;«»"'()]/g, '');
    for (const w of askWords(piece)) out.push({ w, raw });
  }
  return out;
}

/** Light normalisation that keeps «ال», for the few phrases where it matters («آخر الشهر» vs «آخر شهر»). */
const light = (t: string) =>
  t
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');

// -----------------------------------------------------------------------------
// Pieces
// -----------------------------------------------------------------------------

function findPeriod(toks: Tok[], lightText: string): AskPeriod {
  const has = (s: Set<string>) => toks.some((t) => s.has(t.w));
  if (has(YESTERDAY)) return 'yesterday';
  if ((has(PREV) && has(MONTH)) || /اخر\s+شهر(\s|$)/.test(lightText)) return 'lastMonth';
  if (has(WEEK) || (has(DAYS) && /(اخر|last)/.test(lightText))) return 'week';
  if (has(TODAY)) return 'today';
  return 'month';
}

function matchNote(words: Set<string>, notes: readonly string[]): AskTarget | null {
  const seen = new Map<string, { words: string[]; label: string; n: number }>();
  for (const note of notes) {
    const ws = askWords(note).filter((w) => w.length >= 2);
    if (!ws.length || ws.every((w) => ALL_KNOWN.has(w))) continue;
    const key = ws.join(' ');
    const e = seen.get(key);
    if (e) e.n++;
    else seen.set(key, { words: ws, label: note.trim(), n: 1 });
  }
  let best: { words: string[]; label: string; n: number } | null = null;
  for (const e of seen.values()) {
    if (!e.words.every((w) => words.has(w))) continue;
    if (!best || e.words.length > best.words.length || (e.words.length === best.words.length && e.n > best.n)) best = e;
  }
  return best ? { kind: 'note', words: best.words, label: best.label } : null;
}

/** Words after «على / في / on / for», up to the first period or filler word. */
function phraseAfterPreposition(toks: Tok[]): Tok[] {
  const i = toks.findIndex((t) => PREP.has(t.w));
  if (i < 0) return [];
  const out: Tok[] = [];
  for (const t of toks.slice(i + 1)) {
    if (ALL_KNOWN.has(t.w) || t.w.length < 2) {
      if (out.length) break;
      continue;
    }
    out.push(t);
  }
  return out;
}

/**
 * What the question is about, in this order: a category the user named (its
 * label or a category word), then one of the user's own notes, then a word
 * after «على/في» — mapped to a category by keyword if it can be, else reported
 * as not found rather than guessed.
 */
function findTarget(toks: Tok[], ctx: AskContext): AskTarget | null {
  const words = new Set(toks.map((t) => t.w));
  let best: { id: number; score: number } | null = null;
  for (const c of ctx.categories) {
    const names = new Set([...askWords(c.label).filter((w) => w.length >= 3 && !ALL_KNOWN.has(w)), ...(c.key ? (SYN[c.key] ?? []) : [])]);
    let score = 0;
    for (const n of names) if (words.has(n)) score++;
    if (score && (!best || score > best.score)) best = { id: c.id, score };
  }
  if (best) return { kind: 'category', categoryId: best.id };

  const note = matchNote(words, ctx.notes);
  if (note) return note;

  const phrase = phraseAfterPreposition(toks);
  if (!phrase.length) return null;
  const label = phrase.map((t) => t.raw).join(' ');
  const key = keywordCategoryKey(phrase.map((t) => t.w).join(' '));
  const cat = key ? ctx.categories.find((c) => c.key === key) : undefined;
  return cat ? { kind: 'category', categoryId: cat.id, phrase: label } : { kind: 'missing', label };
}

function findGoal(words: Set<string>, goals: AskContext['goals']): number | null {
  let best: { id: number; score: number } | null = null;
  for (const g of goals) {
    let score = 0;
    for (const w of askWords(g.name)) if (w.length >= 3 && !ALL_KNOWN.has(w) && words.has(w)) score++;
    if (score && (!best || score > best.score)) best = { id: g.id, score };
  }
  return best?.id ?? null;
}

function amountIn(text: string, currency: Currency): number | null {
  const a = parseTextEntry(text.replace(/[؟?!]/g, ' '), currency).amountMinor;
  return a != null && a > 0 ? a : null;
}

/**
 * True if a text holds a word that steers the parser (a period, "goal",
 * "subscription", "more"…). A note or goal name like that is not offered
 * back inside a suggested question, where it would change the question.
 */
export function hasAskKeyword(text: string): boolean {
  return askWords(text).some((w) => ALL_KNOWN.has(w) && !STOP.has(w) && !PREP.has(w) && !HOW_MUCH.has(w) && !SPENT.has(w));
}

// -----------------------------------------------------------------------------
// Question → intent
// -----------------------------------------------------------------------------

/**
 * The order matters and is the whole "understanding": a purchase with an
 * amount, then the specific subjects (subscriptions, goals, budgets, saving),
 * then comparison, forecast and "where does it go", then "what's left", and
 * finally plain "how much did I spend". Anything else is `unknown` — the
 * screen then offers questions it does understand instead of guessing.
 */
export function parseQuestion(text: string, ctx: AskContext): Intent {
  const toks = tokens(text);
  if (!toks.length) return { kind: 'unknown' };
  const words = new Set(toks.map((t) => t.w));
  const has = (s: Set<string>) => toks.some((t) => s.has(t.w));
  const lt = light(text);
  const amount = amountIn(text, ctx.currency);
  const target = () => findTarget(toks, ctx);
  const period = findPeriod(toks, lt);

  if (amount != null && has(AFFORD)) return { kind: 'afford', amountMinor: amount, target: target() };
  if (has(SUBS)) return { kind: 'subscriptions' };
  // «وش المدفوعات القادمة؟» — but «كم صرفت على الفواتير» stays a spending question.
  if (has(UPCOMING) && !has(SPENT)) return { kind: 'upcoming' };
  if (has(GOAL)) return { kind: 'goal', goalId: findGoal(words, ctx.goals) };
  if (has(BUDGET)) {
    const t = target();
    return { kind: 'budget', categoryId: t?.kind === 'category' ? t.categoryId : null };
  }
  if (has(SAVE)) return { kind: 'save' };
  if (has(COMPARE) || (has(MORE_LESS) && has(PREV) && !has(QWORD))) return { kind: 'compare', target: target() };
  if (has(FORECAST) || /(لاخر|لنهايه|نهايه)\s+(ال)?شهر|اخر\s+الشهر|end of (the )?month|month end/.test(lt)) return { kind: 'forecast' };
  if (has(TOP)) return { kind: 'top', period };
  if (has(AFFORD) || has(LEFT)) return { kind: 'today' };
  const asksSpending = has(SPENT) || has(HOW_MUCH);
  if (asksSpending && (has(YEAR) || has(MONTHS_PLURAL))) return { kind: 'longRange' };
  const t = target();
  if (asksSpending || (t && t.kind !== 'missing')) return { kind: 'spent', period, target: t };
  const goalId = findGoal(words, ctx.goals);
  if (goalId != null) return { kind: 'goal', goalId };
  return { kind: 'unknown' };
}
