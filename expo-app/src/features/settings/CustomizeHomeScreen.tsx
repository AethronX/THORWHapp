import { View } from 'react-native';

import { HOME_PRESETS, HOME_SECTIONS, type HomeLayout, type HomePreset, type HomeSection, isShown, presetOf, SECTIONS_BY_STYLE, toggleSection } from '../../domain/homeLayout';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, Card, Row, runGuarded, Screen, T, Toggle } from '../../ui/components';
import { Space } from '../../ui/theme';
import { Segmented } from './settingsRows';

/**
 * D-232 «تخصيص الرئيسية»: how much the home shows. A preset sets everything at once; each section and
 * «less detail» can then be tuned by hand. Only what the chosen home style can draw is listed.
 */
export default function CustomizeHomeScreen() {
  const st = useAppState();
  const c = useController();
  const { s } = useUi();
  const layout = st.homeLayout;
  const sections = SECTIONS_BY_STYLE[st.homeStyle];
  const preset = presetOf(layout, st.homeStyle);
  const names: Record<HomeSection, string> = {
    heroCards: s.homeSecHeroCards,
    today: s.homeSecToday,
    setup: s.homeSecSetup,
    quick: s.homeSecQuick,
    month: s.homeSecMonth,
    accounts: s.homeSecAccounts,
    categories: s.homeSecCategories,
    recent: s.homeSecRecent,
    attention: s.homeSecAttention,
    week: s.homeSecWeek,
  };
  const save = (next: HomeLayout | ((cur: HomeLayout) => HomeLayout)) => runGuarded(() => c.setHomeLayout(next), s.errGeneric);
  // A preset only decides the sections this home style draws; the others keep what the owner had.
  const applyPreset = (k: HomePreset) => {
    const p = HOME_PRESETS[k];
    return save((cur) => ({ hidden: HOME_SECTIONS.filter((x) => (sections.includes(x) ? p.hidden.includes(x) : cur.hidden.includes(x))), compact: p.compact }));
  };

  return (
    <Screen testID="customizeHome">
      <Card>
        <T variant="label">{s.homeDetailLevel}</T>
        <Segmented<HomePreset | 'custom'>
          testID="customizeHome.preset"
          value={preset ?? 'custom'}
          options={[
            ['minimal', s.homePresetMinimal],
            ['balanced', s.homePresetBalanced],
            ['full', s.homePresetFull],
            ...(preset ? [] : ([['custom', s.homePresetCustom]] as [HomePreset | 'custom', string][])),
          ]}
          onChange={(k) => (k === 'custom' ? undefined : applyPreset(k))}
        />
      </Card>
      <Card>
        <T variant="label">{s.homeSectionsTitle}</T>
        {sections.map((id) => (
          <Row key={id} style={{ justifyContent: 'space-between', minHeight: 48 }} gap={Space.md}>
            <T style={{ flex: 1 }}>{names[id]}</T>
            <Toggle testID={`customizeHome.${id}`} value={isShown(layout, id)} onValueChange={() => save((cur) => toggleSection(cur, id))} accessibilityLabel={names[id]} />
          </Row>
        ))}
        <Row style={{ justifyContent: 'space-between', minHeight: 48 }} gap={Space.md}>
          <View style={{ flex: 1 }}>
            <T>{s.homeLessDetail}</T>
            <T variant="small" muted>
              {s.homeLessDetailHint}
            </T>
          </View>
          <Toggle testID="customizeHome.compact" value={layout.compact} onValueChange={(v) => save((cur) => ({ ...cur, compact: v }))} accessibilityLabel={s.homeLessDetail} />
        </Row>
      </Card>
      <Button kind="outlined" label={s.homeReset} onPress={() => save({ hidden: [], compact: false })} testID="customizeHome.reset" />
    </Screen>
  );
}
