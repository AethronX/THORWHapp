import { HOME_SECTIONS, type HomeSection } from '../../domain/homeSections';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Card, type IconName, runGuarded, Screen, T } from '../../ui/components';
import { ToggleRow } from './settingsRows';

const ICONS: Record<HomeSection, IconName> = { month: 'summary', upcoming: 'calendar', budgets: 'wallet', goals: 'goals', netWorth: 'coins' };

/** «خصّص الرئيسية» (D-125): which optional sections Home shows. Home stays simple until the user asks for more. */
export default function HomeSectionsScreen() {
  const st = useAppState();
  const c = useController();
  const { s } = useUi();
  return (
    <Screen testID="homeSections">
      <T muted>{s.homeSectionsHint}</T>
      <Card>
        {HOME_SECTIONS.map((k) => (
          <ToggleRow
            key={k}
            icon={ICONS[k]}
            label={s.homeSection[k]}
            hint={s.homeSectionHint[k]}
            value={st.homeSections.includes(k)}
            onChange={(v) => runGuarded(() => c.setHomeSection(k, v), s.errGeneric)}
            testID={`homeSections.${k}`}
          />
        ))}
      </Card>
    </Screen>
  );
}
