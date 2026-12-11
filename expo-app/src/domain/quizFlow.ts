/**
 * The adaptive first-run questionnaire (D-154).
 *
 * One question decides which questions come next: «who are you?» (student,
 * employee, self-employed, retired, homemaker, job-seeker). From there the path
 * branches, and later answers prune it further (a stated debt goal skips the
 * debt question; no income skips the saving-habit one). Pure functions over the
 * Profile, so the whole tree is unit-testable and the UI only renders it.
 */
import type { CategoryKey } from './models';
import type { Buffer, Dependents, IncomeType, Living, MainGoal, Owe, Profile, Segment } from './profile';

export type StepKey = 'who' | 'goal' | 'income' | 'payday' | 'living' | 'debt' | 'dependents' | 'buffer' | 'focus' | 'habit';

export const SEGMENTS: readonly Segment[] = ['student', 'employee', 'selfEmployed', 'retired', 'homemaker', 'seeking'];

/** The income pattern each group almost always has; the user can still change it where asked. */
export const SEGMENT_INCOME: Record<Segment, IncomeType> = {
  student: 'allowance',
  employee: 'salary',
  selfEmployed: 'irregular',
  retired: 'salary',
  homemaker: 'allowance',
  seeking: 'none',
};

const GOALS: Record<Segment | 'any', readonly MainGoal[]> = {
  any: ['emergency', 'control', 'debt', 'purchase', 'track'],
  student: ['control', 'purchase', 'emergency', 'track'],
  employee: ['emergency', 'debt', 'purchase', 'control', 'track'],
  selfEmployed: ['emergency', 'control', 'debt', 'track'],
  retired: ['control', 'emergency', 'track'],
  homemaker: ['control', 'emergency', 'purchase', 'track'],
  seeking: ['control', 'emergency', 'track'],
};
export const goalOptions = (seg: Segment | undefined): readonly MainGoal[] => GOALS[seg ?? 'any'];

const FOCUS: Record<Segment | 'any', readonly CategoryKey[]> = {
  any: ['food', 'shopping', 'transport', 'entertainment', 'family', 'telecom'],
  student: ['food', 'transport', 'entertainment', 'shopping', 'telecom'],
  employee: ['food', 'transport', 'shopping', 'family', 'entertainment', 'telecom'],
  selfEmployed: ['food', 'transport', 'telecom', 'shopping'],
  retired: ['food', 'family', 'health', 'telecom', 'shopping'],
  homemaker: ['food', 'family', 'shopping', 'entertainment'],
  seeking: ['food', 'transport', 'telecom'],
};
export const focusOptions = (seg: Segment | undefined): readonly CategoryKey[] => FOCUS[seg ?? 'any'];

/** Income choices offered to the groups whose income is not already obvious. */
export const incomeOptions = (seg: Segment | undefined): readonly IncomeType[] =>
  seg === 'student' ? ['allowance', 'irregular', 'none'] : seg === 'homemaker' ? ['allowance', 'irregular', 'salary', 'none'] : ['salary', 'irregular', 'allowance', 'none'];

/**
 * D-204: the questions first-run onboarding asks. Only what changes the first screen: who you are, your goal,
 * and when money comes in. The rest (debt, dependents, buffer, living, focus, habit) start from safe defaults and
 * are asked later in «خطتي وإجاباتي», never before the user has seen the app.
 */
export const FIRST_RUN_STEPS: readonly StepKey[] = ['who', 'goal', 'income', 'payday'];

/** The ordered questions for these answers. Re-evaluated after every answer. `short` = first run (D-204). */
export function quizSteps(a: Profile, short = false): StepKey[] {
  const all = fullSteps(a);
  return short ? all.filter((k) => FIRST_RUN_STEPS.includes(k)) : all;
}

function fullSteps(a: Profile): StepKey[] {
  const seg = a.segment;
  const paid = a.incomeType === 'salary' || a.incomeType === 'allowance';
  const steps: StepKey[] = ['who', 'goal'];
  switch (seg) {
    case 'student':
      steps.push('income');
      if (paid) steps.push('payday');
      steps.push('living', 'focus');
      if (a.incomeType !== 'none') steps.push('habit');
      break;
    case 'employee':
      steps.push('payday');
      if (a.goal !== 'debt') steps.push('debt'); // a debt goal already says it
      steps.push('dependents', 'focus', 'habit');
      break;
    case 'selfEmployed':
      steps.push('buffer', 'focus', 'habit');
      break;
    case 'retired':
      steps.push('payday', 'focus', 'habit');
      break;
    case 'homemaker':
      steps.push('income');
      if (paid) steps.push('payday');
      steps.push('dependents', 'focus', 'habit');
      break;
    case 'seeking':
      steps.push('buffer', 'focus');
      break;
    default:
      steps.push('income');
      if (a.incomeType === 'salary') steps.push('payday');
      steps.push('focus', 'habit');
  }
  return steps;
}

/** Applies one answer and the knock-on changes it implies. */
export function applyAnswer(a: Profile, patch: Partial<Profile>): Profile {
  const next: Profile = { ...a, ...patch };
  if (patch.segment && patch.segment !== a.segment) {
    next.incomeType = SEGMENT_INCOME[patch.segment];
    next.payday = null;
    // Earlier answers that no longer belong to the new path are dropped.
    next.living = undefined;
    next.owe = undefined;
    next.dependents = undefined;
    next.buffer = undefined;
    if (!goalOptions(patch.segment).includes(next.goal)) next.goal = goalOptions(patch.segment)[0];
  }
  if (patch.incomeType && patch.incomeType !== 'salary' && patch.incomeType !== 'allowance') next.payday = null;
  if (patch.goal === 'debt' && !next.owe) next.owe = 'some';
  return next;
}

export type { Buffer, Dependents, Living, Owe };
