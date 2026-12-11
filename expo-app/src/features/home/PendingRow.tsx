import { router } from 'expo-router';
import { View } from 'react-native';

import { useAppState, useUi } from '../../ui/AppContext';
import { Icon, T } from '../../ui/components';
import { PressScale } from '../../ui/motion';
import { IconSize, MIN_TAP, Radii, Space } from '../../ui/theme';

/** D-207: one quiet line when bank messages wait for a tap; nothing at all when none do. */
export function PendingRow() {
  const st = useAppState();
  const { s, p } = useUi();
  const n = st.pendingAuto.length;
  if (n === 0) return null;
  return (
    <PressScale testID="home.pending" accessibilityRole="button" onPress={() => router.push('/auto')} style={{ minHeight: MIN_TAP, borderRadius: Radii.lg, backgroundColor: p.primaryContainer, paddingHorizontal: Space.lg, flexDirection: 'row', alignItems: 'center', gap: Space.sm }}>
      <Icon name="sparkle" size={IconSize.md} color={p.primary} />
      <View style={{ flex: 1 }}>
        <T variant="label">{s.autoHomeRow(n)}</T>
      </View>
      <Icon name="forward" size={IconSize.xs} color={p.primary} />
    </PressScale>
  );
}
