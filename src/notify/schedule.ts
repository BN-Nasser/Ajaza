import * as Notifications from 'expo-notifications';
import type { Reminder } from './reminders.ts';

const CHANNEL = 'ajaza';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

let channelReady = false;

async function prepareChannel(name: string): Promise<void> {
  if (channelReady) return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name,
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: null,
  }).catch(() => {});
  channelReady = true;
}

/** Ask for the notification permission once, when the user turns reminders on. */
export async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync().catch(() => null);
  if (current?.granted) return true;
  const asked = await Notifications.requestPermissionsAsync().catch(() => null);
  return Boolean(asked?.granted);
}

export async function permissionGranted(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync().catch(() => null);
  return Boolean(current?.granted);
}

/**
 * Replace every scheduled reminder with the current list. Nothing is scheduled
 * while the permission is missing, so the app never asks on its own.
 */
export async function syncReminders(reminders: Reminder[], enabled: boolean, channelName: string): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
  if (!enabled) return;
  if (!(await permissionGranted())) return;
  await prepareChannel(channelName);
  const now = Date.now();
  for (const r of reminders) {
    const [y, m, d] = r.date.split('-').map(Number);
    // Morning, so the reminder is there when he wakes up rather than at midnight.
    const when = new Date(y, m - 1, d, 9, 0, 0, 0);
    if (when.getTime() <= now) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: `ajaza-${r.key}`,
      content: { title: r.title, body: r.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: CHANNEL },
    }).catch(() => {});
  }
}
