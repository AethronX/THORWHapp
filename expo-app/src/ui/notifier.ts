/**
 * The thin native layer for local reminders (D-081). All decisions live in
 * domain/notifyPlan.ts; this file only talks to expo-notifications: ask for
 * permission, then cancel and rebuild the schedule. Local only: no push
 * token is ever requested and nothing leaves the device.
 */
import type * as NotificationsModule from 'expo-notifications';
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { dayToDate } from '../core/dates';
import type { NotifyKind, PlannedReminder } from '../domain/notifyPlan';
import type { Strings } from './i18n';

const CHANNEL = 'reminders';
/** Where a tap on each reminder leads. */
export const ROUTE: Record<NotifyKind, string> = { commitmentDue: '/', payday: '/income', weeklyReview: '/review', logNudge: '/', morning: '/' };

/**
 * Loaded lazily and only when this build has the native module (D-083). An
 * over-the-air update reaches phones whose app was built before reminders
 * existed; importing expo-notifications there throws at start-up. On such a
 * build reminders are simply unavailable and the app runs as before.
 */
function load(): typeof NotificationsModule | null {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;
  try {
    if (!requireOptionalNativeModule('ExpoNotificationScheduler') || !requireOptionalNativeModule('ExpoNotificationPermissionsModule')) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const N = require('expo-notifications') as typeof NotificationsModule;
    // In the foreground the app already shows everything: no banner, no sound.
    N.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
    return N;
  } catch {
    return null;
  }
}

let cached: typeof NotificationsModule | null | undefined;
const notifications = () => (cached === undefined ? (cached = load()) : cached);

/** False on the web and on app builds made before reminders were added. */
export const remindersAvailable = () => notifications() != null;

export type Permission = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export async function permission(): Promise<Permission> {
  const Notifications = notifications();
  if (!Notifications) return 'unsupported';
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied';
}

/** Asks the system once, only after the user turned reminders on. */
export async function requestPermission(): Promise<boolean> {
  const Notifications = notifications();
  if (!Notifications) return false;
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Reminders', importance: Notifications.AndroidImportance.DEFAULT });
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Replaces every scheduled reminder with `plan`. */
export async function reschedule(plan: readonly PlannedReminder[], s: Strings): Promise<void> {
  const Notifications = notifications();
  if (!Notifications) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (plan.length === 0 || !(await Notifications.getPermissionsAsync()).granted) return;
  for (const r of plan) {
    const date = dayToDate(r.day);
    date.setHours(Math.floor(r.minutes / 60), r.minutes % 60, 0, 0);
    const text = s.notifyText[r.kind];
    await Notifications.scheduleNotificationAsync({
      content: { title: text.title, body: text.body, data: { route: ROUTE[r.kind], kind: r.kind } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
    });
  }
}

const handled = new Set<string>();

/** Calls `onOpen` with the route of a tapped reminder (also the one that cold-started the app). */
export function onReminderOpened(onOpen: (route: string) => void): () => void {
  const Notifications = notifications();
  if (!Notifications) return () => undefined;
  const handle = (r: NotificationsModule.NotificationResponse | null) => {
    const id = r?.notification?.request?.identifier;
    const route = r?.notification?.request?.content?.data?.route;
    // The cold-start response is returned again on every call: act on each tap once.
    if (!id || handled.has(id)) return;
    handled.add(id);
    if (typeof route === 'string' && route.startsWith('/')) onOpen(route);
  };
  // Guarded: a reminder tap is a convenience and must never break app start.
  Promise.resolve()
    .then(() => Notifications.getLastNotificationResponseAsync())
    .then(handle)
    .catch(() => undefined);
  try {
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      try {
        handle(r);
      } catch {
        // ignore a malformed response
      }
    });
    return () => sub.remove();
  } catch {
    return () => undefined;
  }
}
