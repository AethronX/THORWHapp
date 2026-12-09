import { useState } from 'react';
import { dayToDate } from '../../core/dates';
import { lastSevenDays } from '../../state/selectors';
import { useAppState, useUi } from '../../ui/AppContext';
import { WeekBars } from '../../ui/charts';
import { T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { Section } from './Section';

/** Last 7 days as tappable bars; the selected day's total and entries are spelled out. */
export function WeekCard() {
  const st = useAppState();
  const { s, money, say } = useUi();
  const days = lastSevenDays(st);
  const [sel, setSel] = useState(6);
  const name = (i: number) => (i === 6 ? s.weekToday : s.weekdays[dayToDate(days[i].day).getDay()]);
  const detail = (i: number) => s.weekDetail(name(i), money(days[i].totalMinor), days[i].count);
  return (
    <Section title={s.weekTitle} testID="home.week">
      <WeekBars
        testID="week.bars"
        barHeight={64}
        avgLabel={s.weekAvg}
        days={days}
        selected={sel}
        onSelect={(i) => {
          haptic.tick();
          setSel(i);
        }}
        dayLabel={(i) => (i === 6 ? s.weekToday : s.weekdaysShort[dayToDate(days[i].day).getDay()])}
        dayName={(i) => say(detail(i))}
      />
      {/* The selected day in words, right under the bars: no extra box (home plan H5). */}
      <T variant="label" testID="week.detail">
        {detail(sel)}
      </T>
    </Section>
  );
}

// -- overview grid --------------------------------------------------------------
