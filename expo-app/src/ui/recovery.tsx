import { Alert, ScrollView } from 'react-native';

import { useAppState, useController, useUi } from './AppContext';
import { Button, EmptyState, T } from './components';
import { Space } from './theme';

/**
 * D-243: the database is encrypted but its key is not on this phone (a phone restored from a cloud backup, or a
 * reinstall: the key is kept «this device only»). Say so plainly, keep the records, and give two ways forward:
 * try again, or set the locked file aside (renamed, never deleted) and start fresh, then restore a backup file.
 */
export function KeyMissingScreen() {
  const { s, p } = useUi();
  const c = useController();
  const st = useAppState();
  const setAside = () =>
    Alert.alert(s.keyMissingFreshTitle, s.keyMissingFreshConfirm, [
      { text: s.cancel, style: 'cancel' },
      { text: s.keyMissingFresh, onPress: () => void c.setAsideLockedData() },
    ]);
  return (
    <ScrollView testID="keyMissing" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: Space.xl, gap: Space.lg }} style={{ backgroundColor: p.background }}>
      <EmptyState icon="lock" title={s.keyMissingTitle} body={s.keyMissingBody} />
      <Button label={s.retry} onPress={() => c.init()} testID="keyMissing.retry" />
      {c.canSetAside && st.loadError === 'keyMissing' ? (
        <Button kind="outlined" label={s.keyMissingFresh} onPress={setAside} testID="keyMissing.fresh" />
      ) : null}
      <T variant="small" muted center>
        {s.keyMissingNote}
      </T>
    </ScrollView>
  );
}
