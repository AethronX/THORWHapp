/** Rows shared by the settings screens (moved from (tabs)/settings.tsx for the reminders screen, D-081). */
import { Alert, Pressable, View } from 'react-native';
import { useController, useUi } from '../../ui/AppContext';
import { Icon, type IconName, Row, runGuarded, T, Toggle } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { authenticate, canUseLock } from '../../ui/lock';
import { Fin, IconSize, MIN_TAP, Radii, Space, Fixed } from '../../ui/theme';
import { RowBadge } from '../../ui/premium';

export function NavRow({
  icon,
  label,
  hint,
  value,
  quiet,
  onPress,
  testID,
}: {
  icon: IconName;
  label: string;
  /** One line under the label: what is behind the row. */
  hint?: string;
  /** A short current value shown before the chevron (D-218), e.g. the last backup date. */
  value?: string;
  /** D-218: keep the hint for screen readers only, so a list of doors stays one line each. */
  quiet?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { p, s } = useUi();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={[label, value, hint].filter(Boolean).join(s.listSep)}
      onPress={onPress}
      style={{ minHeight: Fin.row, justifyContent: 'center' }}
    >
      <Row gap={Space.md}>
        {/* D-216: the watchlist's mint badge, as on every list in the app. */}
        <RowBadge icon={icon} />
        <View style={{ flex: 1 }}>
          <T variant="subtitle">{label}</T>
          {hint && !quiet ? (
            <T variant="small" muted>
              {hint}
            </T>
          ) : null}
        </View>
        {value ? (
          <T variant="small" muted numberOfLines={1} style={{ maxWidth: '42%' }}>
            {value}
          </T>
        ) : null}
        <Icon name="forward" weight="regular" size={IconSize.md} color={p.onSurfaceMuted} />
      </Row>
    </Pressable>
  );
}

export function Segmented<V extends string>({ value, options, onChange, testID }: { value: V; options: [V, string][]; onChange: (v: V) => void; testID?: string }) {
  const { p } = useUi();
  return (
    // D-086: the platform segmented control — a neutral track with a raised thumb, no tinted fill.
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', padding: 3, gap: 3, backgroundColor: p.surfaceMuted, borderRadius: Radii.md }}>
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
            style={{
              flex: 1,
              minHeight: MIN_TAP - 6,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: Space.xs,
              borderRadius: Radii.md - 3,
              backgroundColor: selected ? (p.dark ? p.surfaceTonal : p.surface) : 'transparent',
              ...(selected && !p.dark ? { shadowColor: Fixed.black, shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 } : null),
            }}
          >
            <T center variant={selected ? 'label' : 'body'} color={selected ? p.onSurface : p.onSurfaceMuted}>
              {label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ToggleRow({
  icon,
  label,
  hint,
  quiet,
  value,
  onChange,
  testID,
  disabled,
}: {
  icon: IconName;
  label: string;
  hint: string;
  /** D-218: the hint is read out but not shown. */
  quiet?: boolean;
  value: boolean;
  onChange: (v: boolean) => void;
  testID: string;
  disabled?: boolean;
}) {
  const { s } = useUi();
  return (
    <Row gap={Space.md} style={{ minHeight: Fin.row }}>
      {/* D-217: the same badge as every list row, so a switch row lines up with a door row. */}
      <RowBadge icon={icon} />
      <View style={{ flex: 1, gap: Space.xxs }}>
        <T variant="subtitle">{label}</T>
        {quiet ? null : (
          <T variant="small" muted>
            {hint}
          </T>
        )}
      </View>
      <Toggle testID={testID} value={value} onValueChange={onChange} accessibilityLabel={quiet ? `${label}${s.listSep}${hint}` : label} disabled={disabled} />
    </Row>
  );
}

/**
 * Turns the app lock on or off, but only where the phone can lock and only once the owner
 * proves it is them (both ways). Shared by Settings and the privacy group of «ملفك» (D-217).
 */
export function useLockToggle() {
  const c = useController();
  const { s } = useUi();
  return async (on: boolean) => {
    if (!(await canUseLock())) {
      Alert.alert(s.appLock, s.lockUnavailable);
      return;
    }
    if (!(await authenticate(s.unlockPrompt, s.cancel))) return;
    haptic.success();
    await runGuarded(() => c.setAppLock(on), s.errGeneric);
  };
}
