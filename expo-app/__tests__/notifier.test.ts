/**
 * The native reminders layer (D-081, D-083). The planner is tested in
 * notifyPlan.test.ts; here: the app must start on a build WITHOUT the native
 * module (an over-the-air update reaching an older install), and on a build
 * with it the schedule is replaced, dated correctly and opens the right route.
 */
import type { PlannedReminder } from '../src/domain/notifyPlan';
import { STRINGS } from '../src/ui/i18n';

const ar = STRINGS.ar;

function withNative(present: boolean) {
  jest.resetModules();
  const N = {
    setNotificationHandler: jest.fn(),
    getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
    requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
    setNotificationChannelAsync: jest.fn(async () => null),
    cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
    scheduleNotificationAsync: jest.fn(async () => 'id'),
    getLastNotificationResponseAsync: jest.fn(async () => null as unknown),
    addNotificationResponseReceivedListener: jest.fn((_cb: (r: unknown) => void) => ({ remove: jest.fn() })),
    AndroidImportance: { DEFAULT: 3 },
    SchedulableTriggerInputTypes: { DATE: 'date' },
  };
  jest.doMock('expo', () => ({ requireOptionalNativeModule: () => (present ? {} : null) }));
  jest.doMock('expo-notifications', () => {
    if (!present) throw new Error("Cannot find native module 'ExpoNotificationScheduler'");
    return N;
  });
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const notifier = require('../src/ui/notifier') as typeof import('../src/ui/notifier');
  return { N, notifier };
}

describe('a build without the native module (older install + OTA update)', () => {
  test('nothing throws and reminders report themselves unavailable', async () => {
    const { notifier } = withNative(false);
    expect(notifier.remindersAvailable()).toBe(false);
    await expect(notifier.permission()).resolves.toBe('unsupported');
    await expect(notifier.requestPermission()).resolves.toBe(false);
    await expect(notifier.reschedule([{ kind: 'payday', day: { year: 2026, month: 12, day: 25 }, minutes: 630 }], ar)).resolves.toBeUndefined();
    const off = notifier.onReminderOpened(jest.fn());
    expect(() => off()).not.toThrow();
  });
});

describe('a build with the native module', () => {
  const plan: PlannedReminder[] = [
    { kind: 'commitmentDue', day: { year: 2026, month: 12, day: 8 }, minutes: 600 },
    { kind: 'weeklyReview', day: { year: 2026, month: 12, day: 11 }, minutes: 660 },
  ];

  test('rescheduling cancels everything first, then schedules each reminder at its local time', async () => {
    const { N, notifier } = withNative(true);
    expect(notifier.remindersAvailable()).toBe(true);
    await notifier.reschedule(plan, ar);
    expect(N.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
    const calls = N.scheduleNotificationAsync.mock.calls as unknown as [{ content: { title: string; body: string; data: { route: string } }; trigger: { date: Date } }][];
    const first = calls[0][0];
    expect(first.trigger.date).toEqual(new Date(2026, 11, 8, 10, 0, 0, 0));
    expect(first.content.title).toBe(ar.notifyText.commitmentDue.title);
    expect(first.content.data.route).toBe('/');
    expect(calls[1][0].content.data.route).toBe('/review');
    // No amounts in what the lock screen shows.
    for (const [c] of calls) expect(`${c.content.title} ${c.content.body}`).not.toMatch(/[0-9٠-٩]/);
  });

  test('an empty plan or a refused permission leaves nothing scheduled', async () => {
    const { N, notifier } = withNative(true);
    await notifier.reschedule([], ar);
    N.getPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: false });
    await notifier.reschedule(plan, ar);
    expect(N.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(2);
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  test('permission: granted / can ask / denied', async () => {
    const { N, notifier } = withNative(true);
    await expect(notifier.permission()).resolves.toBe('granted');
    N.getPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: true });
    await expect(notifier.permission()).resolves.toBe('undetermined');
    N.getPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: false });
    await expect(notifier.permission()).resolves.toBe('denied');
    // Asked only when the system still allows asking.
    N.getPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: false });
    await expect(notifier.requestPermission()).resolves.toBe(false);
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  test('a tapped reminder opens its route once, and a malformed route is ignored', async () => {
    const { N, notifier } = withNative(true);
    const open = jest.fn();
    const tap = (id: string, route: unknown) => ({ notification: { request: { identifier: id, content: { data: { route } } } } });
    N.getLastNotificationResponseAsync.mockResolvedValueOnce(tap('cold', '/income'));
    notifier.onReminderOpened(open);
    await new Promise((r) => setTimeout(r, 0));
    expect(open).toHaveBeenCalledWith('/income');
    const listener = N.addNotificationResponseReceivedListener.mock.calls[0][0];
    listener(tap('a', '/review'));
    listener(tap('a', '/review'));
    listener(tap('b', 'https://evil.example'));
    listener(null);
    expect(open.mock.calls).toEqual([['/income'], ['/review']]);
  });
});
