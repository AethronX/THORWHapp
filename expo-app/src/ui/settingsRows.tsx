/** Rows shared by the settings screens (moved from (tabs)/settings.tsx for the reminders screen, D-081). */
import { Pressable, View } from 'react-native';
import { useUi } from './AppContext';
import { Icon, type IconName, Row, T, Toggle } from './components';
import { IconSize, MIN_TAP, Radii, Space } from './theme';

export function NavRow({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID?: string }) {
  const { p } = useUi();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ minHeight: MIN_TAP, justifyContent: 'center' }}>
      <Row>
        <Icon name={icon} color={p.primary} />
        <View style={{ flex: 1 }}>
          <T>{label}</T>
        </View>
        <Icon name="forward" weight="regular" size={IconSize.md} color={p.onSurfaceMuted} />
      </Row>
    </Pressable>
  );
}

export function Segmented<V extends string>({ value, options, onChange, testID }: { value: V; options: [V, string][]; onChange: (v: V) => void; testID?: string }) {
  const { p } = useUi();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', borderWidth: 1, borderColor: p.outline, borderRadius: Radii.md, overflow: 'hidden' }}>
      {options.map(([v, label]) => {
        const selected = v === value;
        return (
          <Pressable
            key={v}
            testID={`${testID}.${v}`}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={label}
            onPress={() => onChange(v)}
            style={{ flex: 1, minHeight: MIN_TAP, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Space.xs, backgroundColor: selected ? p.primaryContainer : 'transparent' }}
          >
            <T center color={selected ? p.onPrimaryContainer : p.onSurface}>
              {label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ToggleRow({ icon, label, hint, value, onChange, testID, disabled }: { icon: IconName; label: string; hint: string; value: boolean; onChange: (v: boolean) => void; testID: string; disabled?: boolean }) {
  const { p } = useUi();
  return (
    <Row style={{ alignItems: 'flex-start' }}>
      <Icon name={icon} color={p.primary} />
      <View style={{ flex: 1, gap: Space.xxs }}>
        <T>{label}</T>
        <T variant="small" muted>
          {hint}
        </T>
      </View>
      <Toggle testID={testID} value={value} onValueChange={onChange} accessibilityLabel={label} disabled={disabled} />
    </Row>
  );
}
