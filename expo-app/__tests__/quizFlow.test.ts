import { DEFAULT_PROFILE, parseProfile, suggestPlan } from '../src/domain/profile';
import { applyAnswer, focusOptions, goalOptions, quizSteps } from '../src/domain/quizFlow';
import { currencyFromCode } from '../src/core/currency';

const OMR = currencyFromCode('OMR');
const as = (patch: Parameters<typeof applyAnswer>[1], from = DEFAULT_PROFILE) => applyAnswer(from, patch);

describe('adaptive questionnaire (D-154)', () => {
  test('every path starts with «who are you?» and differs by group', () => {
    expect(quizSteps(DEFAULT_PROFILE)[0]).toBe('who');
    expect(quizSteps(as({ segment: 'employee' }))).toEqual(['who', 'goal', 'payday', 'debt', 'dependents', 'focus', 'habit']);
    expect(quizSteps(as({ segment: 'student' }))).toEqual(['who', 'goal', 'income', 'payday', 'living', 'focus', 'habit']);
    expect(quizSteps(as({ segment: 'selfEmployed' }))).toEqual(['who', 'goal', 'buffer', 'focus', 'habit']);
    expect(quizSteps(as({ segment: 'seeking' }))).toEqual(['who', 'goal', 'buffer', 'focus']); // no habit question without income
  });

  test('later answers prune the path', () => {
    const emp = as({ segment: 'employee' });
    expect(quizSteps(as({ goal: 'debt' }, emp))).not.toContain('debt'); // a debt goal already says it
    expect(applyAnswer(emp, { goal: 'debt' }).owe).toBe('some');
    const stu = as({ segment: 'student' });
    const noIncome = as({ incomeType: 'none' }, stu);
    expect(quizSteps(noIncome)).not.toContain('payday');
    expect(quizSteps(noIncome)).not.toContain('habit');
  });

  test('changing the group drops answers that no longer apply', () => {
    const emp = as({ owe: 'heavy', dependents: 'yes', payday: 25 }, as({ segment: 'employee' }));
    const stu = applyAnswer(emp, { segment: 'student' });
    expect(stu.owe).toBeUndefined();
    expect(stu.dependents).toBeUndefined();
    expect(stu.payday).toBeNull();
    expect(stu.incomeType).toBe('allowance');
  });

  test('goals and spending areas are offered per group', () => {
    expect(goalOptions('retired')).not.toContain('debt');
    expect(goalOptions('employee')).toContain('debt');
    expect(focusOptions('retired')).toContain('health');
    expect(focusOptions(undefined)).toHaveLength(6);
  });

  test('the plan follows the person: no income saves nothing, heavy debt starts gently, dependants need a bigger buffer', () => {
    const base = { ...DEFAULT_PROFILE, goal: 'emergency' as const, savingHabit: 'regularly' as const };
    const income = 1000000; // 1 000 OMR
    expect(suggestPlan(base, income, OMR).savingsRate).toBe(0.2);
    expect(suggestPlan({ ...base, segment: 'seeking' }, income, OMR).savingsRate).toBe(0);
    expect(suggestPlan({ ...base, segment: 'student' }, income, OMR).savingsRate).toBe(0.1);
    expect(suggestPlan({ ...base, owe: 'heavy' }, income, OMR).savingsRate).toBe(0.1);
    expect(suggestPlan(base, income, OMR).goal?.targetMinor).toBe(1500000);
    expect(suggestPlan({ ...base, dependents: 'yes' }, income, OMR).goal?.targetMinor).toBe(2000000);
  });

  test('profiles saved before the new questions still load, and bad values are dropped', () => {
    const old = parseProfile(JSON.stringify({ goal: 'debt', incomeType: 'salary', payday: 25, focusCategory: 'food', savingHabit: 'rarely' }));
    expect(old?.segment).toBeUndefined();
    const bad = parseProfile(JSON.stringify({ ...DEFAULT_PROFILE, segment: 'astronaut', owe: 'heavy' }));
    expect(bad?.segment).toBeUndefined();
    expect(bad?.owe).toBe('heavy');
  });
});

describe('first run is short (D-204)', () => {
  const as = (patch: Parameters<typeof applyAnswer>[1]) => applyAnswer(DEFAULT_PROFILE, patch);
  test('at most four questions on first run, whatever the path', () => {
    for (const segment of ['student', 'employee', 'selfEmployed', 'retired', 'homemaker', 'seeking'] as const) {
      const steps = quizSteps(as({ segment }), true);
      expect(steps.slice(0, 2)).toEqual(['who', 'goal']);
      expect(steps.length).toBeLessThanOrEqual(4);
      expect(steps.every((k) => ['who', 'goal', 'income', 'payday'].includes(k))).toBe(true);
    }
    expect(quizSteps(as({ segment: 'employee' }), true)).toEqual(['who', 'goal', 'payday']);
  });
  test('the full questionnaire (My plan) still asks everything', () => {
    expect(quizSteps(as({ segment: 'employee' }))).toEqual(['who', 'goal', 'payday', 'debt', 'dependents', 'focus', 'habit']);
  });
});
