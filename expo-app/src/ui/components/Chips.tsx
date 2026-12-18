/**
 * Chips (D-119): one look for every small pill in the app, instead of five
 * hand-made ones that each had their own height, border and selected colour.
 *
 *  - `Chip`: a choice in a set (category, kind, today / yesterday, a filter).
 *    Selected = tonal fill, primary border and a check mark, so the choice is
 *    never shown by colour alone.
 *  - `ActionChip`: a one-tap suggestion or shortcut («ما صرفت شي اليوم»,
 *    «1.500 مثل عادتك»). Primary text on a muted fill, no border.
 *  - `Tag`: a read-only label next to a value («تقديري»).
 *
 * Every chip is 40 points high with hitSlop to the 44-point touch target.
 */
import { View } from 'react-native';
import { useUi } from '../AppContext';
import { haptic } from '../feedback';
import { IconName } from '../icons';
import { PressScale } from '../motion';
import { Border, IconSize, Radii, Size, Space } from '../theme';
import { Icon, T } from './Text';

const HEIGHT = Size.controlSm;
const SLOP = { top: 4, bottom: 4, left: 2, right: 2 };

export function Chip({ label, icon, selected, onPress, testID, accessibilityLabel }: { label: string; icon?: IconName; selected: boolean; onPress: () => void; testID?: string; accessibilityLabel?: string }) {
  const { p } = useUi();
  const fg = selected ? p.onPrimaryContainer : p.onSurface;
  const mark: IconName | undefined = selected ? 'check' : icon;
  return (
    <PressScale
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={SLOP}
      onPress={() => {
        haptic.tick();
        onPress();
      }}
      style={{ minHeight: HEIGHT, flexDirection: 'row', alignItems: 'center', gap: Space.xs, paddingHorizontal: Space.md, borderRadius: Radii.pill, borderWidth: Border.hairline, borderColor: selected ? p.primary : p.outline, backgroundColor: selected ? p.primaryContainer : p.surface }}
    >
      {mark && <Icon name={mark} size={IconSize.sm} color={selected ? p.onPrimaryContainer : p.onSurfaceMuted} />}
      <T variant="label" color={fg}>
        {label}
      </T>
    </PressScale>
  );
}

export function ActionChip({ label, icon, onPress, testID }: { label: string; icon?: IconName; onPress: () => void; testID?: string }) {
  const { p } = useUi();
  return (
    <PressScale
      testID={testID}
      accessibilityRole="button"
      hitSlop={SLOP}
      onPress={() => {
        haptic.tick();
        onPress();
      }}
      style={{ minHeight: Size.chipSm, flexDirection: 'row', alignItems: 'center', gap: Space.xs, paddingHorizontal: Space.md, borderRadius: Radii.pill, backgroundColor: p.surfaceMuted }}
    >
      {icon && <Icon name={icon} size={IconSize.xs} color={p.primary} />}
      <T variant="small" color={p.primary}>
        {label}
      </T>
    </PressScale>
  );
}

export function Tag({ label, testID }: { label: string; testID?: string }) {
  const { p } = useUi();
  return (
    <View testID={testID} style={{ backgroundColor: p.surfaceMuted, borderRadius: Radii.pill, paddingHorizontal: Space.sm, paddingVertical: 2 }}>
      <T variant="small" color={p.onSurfaceMuted}>
        {label}
      </T>
    </View>
  );
}
