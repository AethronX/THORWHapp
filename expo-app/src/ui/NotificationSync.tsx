import { router } from 'expo-router';
import { useEffect } from 'react';
import { plan, type PlannedReminder } from '../domain/notifyPlan';
import { isViewingCurrentMonth, notifyFacts } from '../state/selectors';
import { useAppState, useController, useUi } from './AppContext';
import { onReminderOpened, reschedule } from './notifier';

/**
 * Keeps the local reminder schedule in step with the data (D-081). Renders
 * nothing. The schedule is rebuilt whenever the plan changes, so a reminder
 * whose reason is gone is cancelled. While another month is being viewed the
 * facts are about that month, so the last schedule is kept as it is.
 */
export function NotificationSync() {
  const st = useAppState();
  const c = useController();
  const { s } = useUi();
  const ready = st.status === 'ready' && st.onboarded && isViewingCurrentMonth(st);
  const key = ready ? JSON.stringify(plan(notifyFacts(st, new Date()), st.notifyPrefs)) : null;

  useEffect(() => {
    if (key == null) return;
    reschedule(JSON.parse(key) as PlannedReminder[], s).catch(() => {
      // A failed schedule must never break the app; the next change retries.
    });
  }, [key, s]);

  useEffect(
    () =>
      onReminderOpened((route) => {
        void c.track('notification_opened');
        router.push(route as never);
      }),
    [c],
  );
  return null;
}
