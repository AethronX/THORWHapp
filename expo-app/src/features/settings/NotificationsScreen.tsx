import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { MORNING_CHOICES, NOTIFY_KINDS, type NotifyKind, type NotifyPrefs } from '../../domain/notifyPlan';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Card, runGuarded, Screen, T } from '../../ui/components';
import { permission, requestPermission, type Permission } from '../../ui/notifier';
import { Segmented, ToggleRow } from './settingsRows';
import type { IconName } from '../../ui/components';
import { Space } from '../../ui/theme';

const ICON: Record<NotifyKind, IconName> = { commitmentDue: 'calendar', payday: 'wallet', weeklyReview: 'check', logNudge: 'expense', morning: 'sparkle' };

const clock = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;

/**
 * Reminders (D-081): off until the user turns them on here; each kind can be
 * switched off on its own. The system permission is asked only when the user
 * turns reminders on, never at first launch.
 */
export default function NotificationsScreen() {
  const st = useAppState();
  const c = useController();
  const { s } = useUi();
  const prefs = st.notifyPrefs;
  const [perm, setPerm] = useState<Permission>('undetermined');
  useEffect(() => {
    permission()
      .then(setPerm)
      .catch(() => setPerm('unsupported'));
  }, []);

  const save = (next: NotifyPrefs) => runGuarded(() => c.setNotifyPrefs(next), s.errGeneric);
  async function setEnabled(on: boolean) {
    if (!on) return save({ ...prefs, enabled: false });
    const granted = await requestPermission().catch(() => false);
    setPerm(granted ? 'granted' : await permission().catch(() => 'unsupported' as const));
    if (granted) await save({ ...prefs, enabled: true });
  }

  return (
    <Screen testID="notifications">
      <T muted>{s.notifyIntro}</T>
      <Card>
        <ToggleRow icon="message" label={s.notifyEnable} hint={s.notifyLimits} value={prefs.enabled && perm !== 'unsupported'} onChange={setEnabled} disabled={perm === 'unsupported'} testID="notify.enabled" />
        {perm === 'unsupported' && (
          <T variant="small" muted testID="notify.unavailable">
            {s.notifyUnavailable}
          </T>
        )}
        {perm === 'denied' && (
          <T variant="small" muted testID="notify.denied">
            {s.notifyDenied}
          </T>
        )}
      </Card>
      {prefs.enabled && (
        <Card testID="notify.kinds">
          {NOTIFY_KINDS.map((k) => (
            <ToggleRow
              key={k}
              icon={ICON[k]}
              label={s.notifyKind[k]}
              hint={s.notifyText[k].body}
              value={prefs.kinds[k]}
              onChange={(v) => save({ ...prefs, kinds: { ...prefs.kinds, [k]: v } })}
              testID={`notify.kind.${k}`}
            />
          ))}
          {prefs.kinds.morning && (
            <View style={{ gap: Space.sm }}>
              <T variant="label" muted>
                {s.notifyMorningAt}
              </T>
              <Segmented<string>
                testID="notify.morningAt"
                value={String(prefs.morningMinutes)}
                options={MORNING_CHOICES.map((m) => [String(m), clock(m)])}
                onChange={(v) => save({ ...prefs, morningMinutes: Number(v) })}
              />
            </View>
          )}
        </Card>
      )}
    </Screen>
  );
}
