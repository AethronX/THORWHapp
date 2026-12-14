/** @jest-environment node */
import { currencyFromCode } from '../src/core/currency';
import { type AskContext, hasAskKeyword, parseQuestion } from '../src/domain/ask';
import type { Category } from '../src/domain/models';
import { AppController } from '../src/state/appController';
import { askAnswer, askSuggestions } from '../src/state/assistant';
import { categoryLabel } from '../src/ui/format';
import { STRINGS } from '../src/ui/i18n';
import { SqlJsDriver } from './helpers/sqlJsDriver';

// Synthetic data only.
const OMR = currencyFromCode('OMR');
const ctx: AskContext = {
  currency: OMR,
  categories: [
    { id: 1, key: 'food', label: 'الطعام والبقالة' },
    { id: 2, key: 'transport', label: 'المواصلات والوقود' },
    { id: 3, key: 'entertainment', label: 'الترفيه' },
    { id: 4, key: 'housing', label: 'السكن' },
  ],
  goals: [{ id: 7, name: 'سيارة جديدة' }],
  notes: ['قهوة', 'بنزين', 'لولو', 'نتفليكس', 'قهوة'],
};
const coffee = { kind: 'note', words: ['قهوه'], label: 'قهوة' };

test.each([
  ['كم صرفت على القهوة هذا الشهر؟', { kind: 'spent', period: 'month', target: coffee }],
  ['قديش صرفت عالقهوة امس', { kind: 'spent', period: 'yesterday', target: coffee }],
  ['شقد دفعت بالبنزين هالأسبوع', { kind: 'spent', period: 'week', target: { kind: 'note', words: ['بنزين'], label: 'بنزين' } }],
  ['كم صرفت على الأكل الشهر الماضي', { kind: 'spent', period: 'lastMonth', target: { kind: 'category', categoryId: 1 } }],
  ['كم صرفت اليوم', { kind: 'spent', period: 'today', target: null }],
  ['كم صرفت على البيتزا', { kind: 'spent', period: 'month', target: { kind: 'category', categoryId: 1, phrase: 'البيتزا' } }],
  ['كم صرفت على الجيم', { kind: 'spent', period: 'month', target: { kind: 'missing', label: 'الجيم' } }],
  ['قهوة', { kind: 'spent', period: 'month', target: coffee }],
  ['هل أقدر أشتري جوال بـ 250؟', { kind: 'afford', amountMinor: 250000, target: null }],
  ['اقدر اشتري عطر ب٤٥', { kind: 'afford', amountMinor: 45000, target: null }],
  ['كم أقدر أصرف اليوم؟', { kind: 'today' }],
  ['كم باقي لي', { kind: 'today' }],
  ['وين تروح فلوسي؟', { kind: 'top', period: 'month' }],
  ['وش أكثر شي صرفت عليه الشهر الماضي', { kind: 'top', period: 'lastMonth' }],
  ['هل صرفت أكثر من الشهر الماضي؟', { kind: 'compare', target: null }],
  ['قارن القهوة بالشهر الماضي', { kind: 'compare', target: coffee }],
  ['كم بصرف لآخر الشهر؟', { kind: 'forecast' }],
  ['كم باقي في ميزانية الأكل', { kind: 'budget', categoryId: 1 }],
  ['ميزانياتي', { kind: 'budget', categoryId: null }],
  ['متى أوصل لهدف السيارة؟', { kind: 'goal', goalId: 7 }],
  ['وش اشتراكاتي', { kind: 'subscriptions' }],
  ['كيف أوفّر؟', { kind: 'save' }],
  ['كم صرفت هذه السنة', { kind: 'longRange' }],
  ['مرحبا', { kind: 'unknown' }],
  ['', { kind: 'unknown' }],
])('«%s»', (q, intent) => {
  expect(parseQuestion(q, ctx)).toEqual(intent);
});

test('English questions', () => {
  const en: AskContext = { ...ctx, categories: [{ id: 1, key: 'food', label: 'Food & groceries' }], notes: ['coffee'], goals: [] };
  expect(parseQuestion('How much did I spend on coffee this week?', en)).toEqual({ kind: 'spent', period: 'week', target: { kind: 'note', words: ['coffee'], label: 'coffee' } });
  expect(parseQuestion('Can I afford a phone for 120?', en)).toEqual({ kind: 'afford', amountMinor: 120000, target: null });
  expect(parseQuestion('Where does most of my money go?', en)).toEqual({ kind: 'top', period: 'month' });
  expect(parseQuestion('Did I spend more than last month?', en)).toEqual({ kind: 'compare', target: null });
  expect(parseQuestion('How much will I spend by month end?', en)).toEqual({ kind: 'forecast' });
});

test('a note or goal name that would steer the parser is not offered back in a suggestion', () => {
  expect(hasAskKeyword('اشتراك النادي')).toBe(true);
  expect(hasAskKeyword('قهوة الصباح')).toBe(false);
  expect(hasAskKeyword('غداء في العمل')).toBe(false);
});

// -----------------------------------------------------------------------------
// Answers, from a real controller over an in-memory database (today: 20 Oct 2026)
// -----------------------------------------------------------------------------

async function started() {
  const app = new AppController(new SqlJsDriver(), () => new Date(2026, 9, 20, 10));
  await app.init();
  await app.completeOnboarding({ currency: OMR, monthlyIncomeMinor: 1_000_000 });
  const cat = new Map(app.getState().categories.map((c) => [c.key, c.id]));
  const add = (key: string, amountMinor: number, month: number, day: number, note: string) => app.addExpense({ amountMinor, categoryId: cat.get(key)!, date: { year: 2026, month, day }, note });
  for (const d of [2, 5, 9, 14, 18]) await add('food', 1500, 10, d, 'قهوة');
  await add('food', 2000, 10, 20, 'قهوة'); // today
  await add('transport', 8000, 10, 3, 'بنزين');
  await add('transport', 8000, 10, 17, 'بنزين');
  await add('food', 25000, 10, 6, 'لولو');
  await add('entertainment', 4500, 10, 8, 'نتفليكس');
  await add('housing', 300000, 10, 1, 'إيجار');
  await add('entertainment', 4500, 9, 8, 'نتفليكس');
  await add('food', 1500, 9, 4, 'قهوة');
  await add('food', 1500, 9, 10, 'قهوة');
  await add('housing', 300000, 9, 1, 'إيجار');
  await add('food', 30000, 9, 12, 'لولو');
  await add('entertainment', 4500, 8, 8, 'نتفليكس');
  await app.setBudget(cat.get('food')!, 50000);
  await app.addGoal({ name: 'سيارة جديدة', targetMinor: 2_000_000, targetDate: { year: 2027, month: 10, day: 1 } });
  return app;
}

const ar = STRINGS.ar;
const label = (c: Category) => categoryLabel(c, ar);

test('answers come from the same figures as the screens', async () => {
  const app = await started();
  const st = () => app.getState();
  const ask = (q: string) => askAnswer(st(), q, label);

  // 5 × 1.500 + 2.000 today.
  expect(ask('كم صرفت على القهوة هذا الشهر؟')).toMatchObject({ kind: 'spent', totalMinor: 9500, count: 6, subject: { kind: 'note', label: 'قهوة' } });
  expect(ask('كم صرفت على القهوة الشهر الماضي')).toMatchObject({ kind: 'spent', totalMinor: 3000, count: 2 });
  // Income 1000.000 − spent 355.000 over 12 days (20–31 Oct): 53.750 a day.
  // D-228: «today» answers with the day's limit before today's own 2.000 — (1000 − 353) / 12 = 53.916 —
  // so «spent 2.000, left 51.916» does not take today's spending off twice.
  expect(ask('كم أقدر أصرف اليوم؟')).toEqual({ kind: 'today', perDayMinor: 53916, spentTodayMinor: 2000, daysLeft: 12, untilPayday: false });
  expect(ask('هل أقدر أشتري جوال بـ 250؟')).toMatchObject({ kind: 'afford', verdict: 'yes', leftMinor: 645000, perDayBeforeMinor: 53750, perDayAfterMinor: 32916 });
  expect(ask('هل أقدر أشتري ساعة بـ 700؟')).toMatchObject({ kind: 'afford', verdict: 'no' });
  // Food budget 50.000: buying 20.000 of food leaves 50 − 34.500 − 20 = −4.500.
  expect(ask('اقدر اشتري اكل ب 20')).toMatchObject({ kind: 'afford', verdict: 'yes', budget: { leftAfterMinor: -4500 } });
  expect(ask('وين يروح أغلب مصروفي؟')).toMatchObject({ kind: 'top', totalMinor: 355000, items: [{ totalMinor: 300000 }, { totalMinor: 34500 }, { totalMinor: 16000 }] });
  // 1–20 Oct vs 1–20 Sep.
  expect(ask('هل صرفت أكثر من الشهر الماضي؟')).toMatchObject({ kind: 'compare', currentMinor: 355000, previousMinor: 337500, day: 20 });
  // Rent counted once + 55.000 of everyday spending over 20 days × 31.
  expect(ask('كم بصرف لآخر الشهر؟')).toMatchObject({ kind: 'forecast', forecastMinor: 385250, spentMinor: 355000, incomeMinor: 1_000_000 });
  expect(ask('كم باقي في ميزانية الأكل')).toMatchObject({ kind: 'budget', limitMinor: 50000, spentMinor: 34500 });
  expect(ask('كم باقي في ميزانية الترفيه')).toMatchObject({ kind: 'noBudget' });
  const subs = ask('وش اشتراكاتي');
  expect(subs.kind).toBe('subscriptions');
  if (subs.kind === 'subscriptions') expect(subs.items.map((r) => r.label)).toContain('نتفليكس');
  // 2000.000 over 12 months, the same rule as the goal's card.
  expect(ask('متى أوصل لهدف السيارة؟')).toMatchObject({ kind: 'goal', remainingMinor: 2_000_000, months: 12, requiredMonthlyMinor: 166667, reached: false });
  expect(ask('كم صرفت على الجيم')).toMatchObject({ kind: 'spent', totalMinor: 0, subject: { kind: 'missing', label: 'الجيم' } });
  expect(ask('كم صرفت على البيتزا')).toMatchObject({ kind: 'spent', totalMinor: 34500, subject: { kind: 'category', phrase: 'البيتزا' } });
  expect(ask('كم صرفت هذه السنة')).toEqual({ kind: 'longRange' });

  // Another month on screen: no answers about "today" from the wrong data.
  await app.setMonth({ year: 2026, month: 9 });
  expect(ask('كم صرفت اليوم')).toEqual({ kind: 'notCurrentMonth' });
  app.dispose();
});

test('every suggested question is one the parser understands as intended, in both languages', async () => {
  const app = await started();
  const st = app.getState();
  const sug = askSuggestions(st);
  expect(sug.map((x) => x.kind)).toEqual(['today', 'spentOn', 'afford', 'top', 'forecast', 'compare', 'save', 'subscriptions', 'goal']);
  for (const locale of ['ar', 'en'] as const) {
    const s = STRINGS[locale];
    const lbl = (c: Category) => categoryLabel(c, s);
    for (const x of sug) {
      const q =
        x.kind === 'today'
          ? s.askQToday
          : x.kind === 'upcoming'
            ? s.askQUpcoming
            : x.kind === 'spentOn'
            ? s.askQSpentOn(x.label)
            : x.kind === 'afford'
              ? s.askQAfford(x.amount)
              : x.kind === 'top'
                ? s.askQTop
                : x.kind === 'compare'
                  ? s.askQCompare
                  : x.kind === 'forecast'
                    ? s.askQForecast
                    : x.kind === 'save'
                      ? s.askQSave
                      : x.kind === 'subscriptions'
                        ? s.askQSubs
                        : s.askQGoal(x.name);
      const a = askAnswer(st, q, lbl);
      const expected = { today: 'today', upcoming: 'upcoming', spentOn: 'spent', afford: 'afford', top: 'top', compare: 'compare', forecast: 'forecast', save: 'save', subscriptions: 'subscriptions', goal: 'goal' }[x.kind];
      expect([locale, q, a.kind]).toEqual([locale, q, expected]);
    }
  }
  app.dispose();
});
