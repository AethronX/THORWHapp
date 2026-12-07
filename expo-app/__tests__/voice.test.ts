/**
 * Arabic voice (D-080, docs/VOICE_GUIDE.md): one neutral Gulf voice, no stiff
 * formal stock phrases in the everyday UI, no single-country words, and no
 * English left in the Arabic UI.
 */
import { STRINGS } from '../src/ui/i18n';
import { REGIONAL_AR, stringsFor } from '../src/ui/voice';

const ar = STRINGS.ar as unknown as Record<string, unknown>;

/** Legal, disclaimer and security texts stay in precise فصحى by design. */
const FORMAL_KEYS = new Set([
  'calcDisclaimer', 'aboutBody', 'plusTerms', 'privacyBody', 'deleteAllData', 'deleteAllConfirmTitle', 'deleteAllConfirmBody',
  'investDisclaimer', 'safety', 'learn', 'concepts', 'waitNote', 'lcIntro', 'payoffAssumption', 'restoreConfirmBody', 'restoreFailed',
  'restoreWriteFailed', 'principlesDisclaimer', 'freedomSummitRule', 'moneyNote',
]);

/** Every visible string under a key: plain strings, arrays, objects, and functions called with sample values. */
function texts(v: unknown): string[] {
  if (typeof v === 'string') return [v];
  if (Array.isArray(v)) return v.flatMap(texts);
  if (typeof v === 'function') {
    const out: string[] = [];
    for (const sample of ['5', 1, 2, 0]) {
      try {
        out.push(...texts((v as (...a: unknown[]) => unknown)(...Array(Math.max(v.length, 1)).fill(sample))));
      } catch {
        /* a sample that does not fit this function */
      }
    }
    return out;
  }
  // `key`, `risk`, `liquidity` are internal ids inside lists, not shown text.
  if (v && typeof v === 'object')
    return Object.entries(v)
      .filter(([k]) => !['key', 'risk', 'liquidity'].includes(k))
      .flatMap(([, x]) => texts(x));
  return [];
}

const everyday = Object.entries(ar).filter(([k]) => !FORMAL_KEYS.has(k));

describe('Arabic voice', () => {
  it.each([
    ['يرجى'], ['تمت إضافة'], ['لا توجد بيانات'], ['لقد تجاوزت'], ['هل تريد'], ['حدث خطأ'],
  ])('no stiff formal phrase «%s» in the everyday UI', (phrase) => {
    const hits = everyday.filter(([, v]) => texts(v).some((t) => t.includes(phrase))).map(([k]) => k);
    expect(hits).toEqual([]);
  });

  it.each([['وش'], ['شو'], ['مب'], ['جوال'], ['تبي'], ['ما راح'], ['إيه']])('no single-country word «%s»', (word) => {
    const re = new RegExp(`(^|[\\s،.؟!«(])${word}($|[\\s،.؟!»)])`);
    const hits = everyday.filter(([, v]) => texts(v).some((t) => re.test(t))).map(([k]) => k);
    expect(hits).toEqual([]);
  });

  it('leaves no English-only text in the Arabic UI', () => {
    // Brand and standard names that are written in Latin letters on purpose.
    const allowed = /^(Face ID|JSON|CSV|Excel|Drive|ISO)$/;
    const hits = Object.entries(ar)
      .filter(([, v]) => texts(v).some((t) => /[A-Za-z]{3,}/.test(t) && !/[؀-ۿ]/.test(t) && !allowed.test(t.trim())))
      .map(([k]) => k);
    expect(hits).toEqual([]);
  });

  it('uses the required voice examples', () => {
    expect(STRINGS.ar.toastExpenseAdded('5', null as unknown as string)).toContain('تمام، أضفنا');
    expect(STRINGS.ar.insightOverBudget('الطعام', '5')).toMatch(/^انتبه، مصاريف/);
  });
});

describe('regional wording hook', () => {
  it('is empty by default and never applies without an explicit choice', () => {
    expect(Object.keys(REGIONAL_AR)).toEqual([]);
    expect(stringsFor('ar')).toBe(STRINGS.ar);
    expect(stringsFor('ar', null)).toBe(STRINGS.ar);
  });

  it('applies a chosen country override to Arabic only', () => {
    const o = { SA: { skip: 'تخطي' } };
    expect(stringsFor('ar', 'SA', o).skip).toBe('تخطي');
    expect(stringsFor('ar', 'SA', o).retry).toBe(STRINGS.ar.retry);
    expect(stringsFor('en', 'SA', o)).toBe(STRINGS.en);
    expect(stringsFor('ar', 'OM', o)).toBe(STRINGS.ar);
  });
});
