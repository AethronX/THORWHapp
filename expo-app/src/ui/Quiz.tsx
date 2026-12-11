import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { CategoryKey } from '../domain/models';
import { DEFAULT_PROFILE, MainGoal, Profile, SavingHabit } from '../domain/profile';
import { applyAnswer, focusOptions, goalOptions, incomeOptions, quizSteps, SEGMENTS, type StepKey } from '../domain/quizFlow';
import { useUi } from './AppContext';
import { Button, Icon, IconName, ProgressBar, Row, Screen, T } from './components';
import { categoryTone, IconSize, MIN_TAP, Radii, Space } from './theme';

/**
 * The adaptive profile quiz (D-154), shared by first-run onboarding and
 * Settings → "My plan & answers". `onDone(null)` = skipped. The questions
 * come from domain/quizFlow.ts: «who are you?» first, then a path that
 * changes with every answer.
 */

export function Quiz({ onDone, initial, skipLabel, short = false }: { onDone: (p: Profile | null) => void; initial?: Profile | null; skipLabel?: string; /** First run: only the questions that change the first screen (D-204). */ short?: boolean }) {
  const { s, p } = useUi();
  const [answers, setAnswers] = useState<Profile>(initial ?? DEFAULT_PROFILE);
  const [step, setStep] = useState(0);
  const steps = quizSteps(answers, short);
  const key = steps[Math.min(step, steps.length - 1)];

  function answer(patch: Partial<Profile>) {
    const next = applyAnswer(answers, patch);
    setAnswers(next);
    if (step + 1 >= quizSteps(next, short).length) onDone(next);
    else setStep(step + 1);
  }

  type Item = { id: string; label: string; icon: IconName; tone?: string; onPress: () => void; selected: boolean };
  const pick = <T extends string>(rows: readonly (readonly [T, string, IconName])[], current: T | undefined, field: keyof Profile, id?: (v: T) => string): Item[] =>
    rows.map(([v, label, icon]) => ({ id: id ? id(v) : v, label, icon, selected: current === v, onPress: () => answer({ [field]: v } as Partial<Profile>) }));
  const goalLabel: Record<MainGoal, [string, IconName]> = {
    emergency: [s.goalEmergency, 'shield'],
    control: [s.goalControl, 'scales'],
    debt: [s.goalDebt, 'catDebt'],
    purchase: [s.goalPurchase, 'target'],
    track: [s.goalTrack, 'analytics'],
  };
  const focusIcon: Partial<Record<CategoryKey, IconName>> = { food: 'catFood', shopping: 'catShopping', transport: 'catTransport', entertainment: 'catEntertainment', family: 'catFamily', telecom: 'catTelecom', health: 'catHealth' };
  const segLabel = { student: [s.segStudent, 'catEducation'], employee: [s.segEmployee, 'calendar'], selfEmployed: [s.segSelf, 'chartUp'], retired: [s.segRetired, 'hourglass'], homemaker: [s.segHomemaker, 'catFamily'], seeking: [s.segSeeking, 'question'] } as const;
  const incomeLabel = { salary: [s.incomeSalary, 'calendar'], irregular: [s.incomeIrregular, 'chartUp'], allowance: [s.incomeAllowance, 'catEducation'], none: [s.incomeNone, 'hourglass'] } as const;

  const options: Record<Exclude<StepKey, 'payday'>, { title: string; items: Item[] }> = {
    who: { title: s.qWho, items: pick(SEGMENTS.map((g) => [g, segLabel[g][0], segLabel[g][1]] as const), answers.segment, 'segment') },
    goal: { title: s.qGoal, items: pick(goalOptions(answers.segment).map((g) => [g, goalLabel[g][0], goalLabel[g][1]] as const), answers.goal, 'goal') },
    income: {
      title: s.qIncome,
      items: incomeOptions(answers.segment).map((id) => ({ id, label: incomeLabel[id][0], icon: incomeLabel[id][1] as IconName, selected: answers.incomeType === id, onPress: () => answer({ incomeType: id }) })),
    },
    living: { title: s.qLiving, items: pick([['family', s.livingFamily, 'catFamily'], ['rent', s.livingRent, 'catHousing'], ['dorm', s.livingDorm, 'catEducation']] as const, answers.living, 'living', (v) => `live.${v}`) },
    debt: { title: s.qOwe, items: pick([['none', s.oweNone, 'ciPiggyBank'], ['some', s.oweSome, 'scales'], ['heavy', s.oweHeavy, 'catDebt']] as const, answers.owe, 'owe', (v) => `owe.${v}`) },
    dependents: { title: s.qDependents, items: pick([['no', s.depNo, 'coins'], ['yes', s.depYes, 'catFamily']] as const, answers.dependents, 'dependents', (v) => `dep.${v}`) },
    buffer: { title: s.qBuffer, items: pick([['none', s.bufNone, 'hourglass'], ['short', s.bufShort, 'scales'], ['solid', s.bufSolid, 'shield']] as const, answers.buffer, 'buffer', (v) => `buf.${v}`) },
    focus: {
      title: s.qFocus,
      items: [
        ...focusOptions(answers.segment).map((id) => ({
          id,
          label: s.cat[id],
          icon: focusIcon[id] ?? ('question' as IconName),
          tone: categoryTone(p, id, 0).fg,
          selected: answers.focusCategory === id,
          onPress: () => answer({ focusCategory: id }),
        })),
        { id: 'none', label: s.notSure, icon: 'question' as IconName, selected: false, onPress: () => answer({ focusCategory: null }) },
      ],
    },
    habit: {
      title: s.qHabit,
      items: (
        [
          ['rarely', s.habitRarely, 'hourglass'],
          ['sometimes', s.habitSometimes, 'coins'],
          ['regularly', s.habitRegularly, 'ciPiggyBank'],
        ] as [SavingHabit, string, IconName][]
      ).map(([id, label, icon]) => ({ id, label, icon, selected: answers.savingHabit === id, onPress: () => answer({ savingHabit: id }) })),
    },
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.background }}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: Space.sm }}>
        {step > 0 ? <Button kind="text" icon="back" label={s.quizBack} onPress={() => setStep(step - 1)} testID="quiz.back" /> : <View />}
        <Button kind="text" label={skipLabel ?? s.quizSkipAll} onPress={() => onDone(null)} testID="quiz.skipAll" />
      </Row>
      {/* Progress: text + bar (never colour alone). */}
      <View style={{ paddingHorizontal: Space.gutter, gap: Space.sm }}>
        <T variant="label" muted testID="quiz.progress">
          {s.quizProgress(step + 1, steps.length)}
        </T>
        <ProgressBar value={(step + 1) / steps.length} tone="primary" height={6} />
      </View>
      <Screen testID={`quiz.${key}`}>
        {key === 'payday' ? (
          <PaydayStep value={answers.payday} allowance={answers.incomeType === 'allowance'} onPick={(d) => answer({ payday: d })} />
        ) : (
          <>
            <T variant="headline">{options[key].title}</T>
            <View accessibilityRole="radiogroup" style={{ gap: Space.sm }}>
              {options[key].items.map((o) => (
                <Pressable
                  key={o.id}
                  testID={`quiz.opt.${o.id}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: o.selected }}
                  accessibilityLabel={o.label}
                  onPress={o.onPress}
                  style={({ pressed }) => ({
                    minHeight: 60,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: Space.md,
                    paddingHorizontal: Space.lg,
                    borderRadius: Radii.lg,
                    borderWidth: o.selected ? 2 : 1,
                    borderColor: o.selected ? p.primary : p.outline,
                    backgroundColor: pressed || o.selected ? p.primaryContainer : p.surface,
                  })}
                >
                  <View style={{ width: 40, height: 40, borderRadius: Radii.sm, backgroundColor: p.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={o.icon} size={IconSize.xl} color={o.tone ?? p.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T variant="subtitle">{o.label}</T>
                  </View>
                  <Icon name="forward" weight="regular" size={IconSize.md} color={p.textSubtle} />
                </Pressable>
              ))}
            </View>
          </>
        )}
      </Screen>
    </SafeAreaView>
  );
}

function PaydayStep({ value, allowance, onPick }: { value: number | null; allowance: boolean; onPick: (d: number | null) => void }) {
  const { s, p } = useUi();
  const days = Array.from({ length: 31 }, (_, i) => i + 1);
  return (
    <View style={{ gap: Space.lg }}>
      <T variant="headline">{allowance ? s.qPaydayAllowance : s.qPayday}</T>
      <T muted>{s.paydayHint}</T>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm }}>
        {days.map((d) => {
          const selected = value === d;
          return (
            <Pressable
              key={d}
              testID={`quiz.payday.${d}`}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={String(d)}
              onPress={() => onPick(d)}
              style={{ width: MIN_TAP, height: MIN_TAP, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: selected ? p.primary : p.outline, backgroundColor: selected ? p.primary : p.surface }}
            >
              <T variant="subtitle" center color={selected ? p.onPrimary : p.onSurface}>
                {String(d)}
              </T>
            </Pressable>
          );
        })}
      </View>
      <Button kind="outlined" label={s.paydayNotSure} onPress={() => onPick(null)} testID="quiz.payday.none" />
    </View>
  );
}

