import { router } from 'expo-router';
import { View } from 'react-native';
import { askSuggestions } from '../../state/assistant';
import { useAppState, useUi } from '../../ui/AppContext';
import { Icon, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { bidiIsolate } from '../../ui/format';
import { PressScale } from '../../ui/motion';
import { useGlassCard } from '../../ui/glass';
import { IconSize, Radii, Space } from '../../ui/theme';

// -- ask ----------------------------------------------------------------------

/** Ask Tharwati as a search bar, with a question from the user's own records as the placeholder. */
export function AskBar() {
  const glass = useGlassCard();
  const st = useAppState();
  const { s, p, say } = useUi();
  const example = askSuggestions(st).find((x) => x.kind === 'spentOn');
  const q = example?.kind === 'spentOn' ? s.askQSpentOn(example.label) : s.askQToday;
  // On screen the label (the user's own text, in either script) is isolated, so it
  // cannot reorder the sentence around it (I8). Screen readers get the plain text.
  const shown = example?.kind === 'spentOn' ? s.askQSpentOn(bidiIsolate(example.label)) : s.askQToday;
  return (
    <PressScale
      testID="home.ask"
      accessibilityRole="button"
      accessibilityLabel={say(`${s.askTitle}: ${s.askEntry(q)}`)}
      onPress={() => {
        haptic.tap();
        router.push('/ask');
      }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: Space.md,
        minHeight: 56,
        paddingHorizontal: Space.md,
        borderRadius: Radii.pill,
        // A glass pill over the aurora (D-072), not one more white card (home plan H3).
        ...glass,
      }}
    >
      <Icon name="sparkle" size={IconSize.lg} color={p.primary} />
      <View style={{ flex: 1 }}>
        <T variant="label" color={p.primary}>
          {s.askTitle}
        </T>
        <T variant="small" color={p.textSubtle} numberOfLines={1}>
          {s.askEntry(shown)}
        </T>
      </View>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: p.primary, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="search" size={IconSize.md} weight="regular" color={p.onPrimary} />
      </View>
    </PressScale>
  );
}

// -- weekly review (D-075) -------------------------------------------------------
