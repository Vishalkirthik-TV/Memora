import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { Entry } from '../../memory';
import type { AppPreferences } from './preferences';

const channelId = 'memora';
export const notificationPermissionMessage =
  'Enable notifications in your phone settings to set a reminder.';
export const quietHoursStart = 21;
export const quietHoursEnd = 8;

export function isQuietHours(time = Date.now()) {
  const hour = new Date(time).getHours();
  return hour >= quietHoursStart || hour < quietHoursEnd;
}

async function configureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(channelId, {
    name: 'Reminders',
    description: 'Gentle nudges for the reminders you set in NeoMemory.',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

async function ensurePermission() {
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted && permission.ios?.status !== Notifications.IosAuthorizationStatus.PROVISIONAL) {
    throw new Error(notificationPermissionMessage);
  }
}

/** Moves an overnight alert to the end of quiet hours instead of dropping it. */
export function plannedReminderTimeFrom(requested: number, quietHours: boolean) {
  if (!quietHours) return requested;
  const date = new Date(requested);
  const hour = date.getHours();
  if (hour >= quietHoursStart || hour < quietHoursEnd) {
    if (hour >= quietHoursStart) date.setDate(date.getDate() + 1);
    date.setHours(quietHoursEnd, 0, 0, 0);
    return date.getTime();
  }
  return requested;
}

export function plannedReminderTime(minutes: number, quietHours: boolean, from = Date.now()) {
  return plannedReminderTimeFrom(from + minutes * 60_000, quietHours);
}

/**
 * Warm, specific copy instead of a generic "Open the app" alert.
 * The message is picked from the reminder itself so repeats do not feel identical.
 */
export function buildReminderCopy(title: string, detail: string, due: number, friendly: boolean) {
  const trimmed = title.trim() || 'your reminder';
  if (!friendly) return { title: 'NeoMemory reminder', body: trimmed };

  const hour = new Date(due).getHours();
  const moment = hour < 12 ? 'Morning check-in' : hour < 17 ? 'Afternoon check-in' : 'Evening check-in';
  const messages = [
    `${moment}: “${trimmed}” is on your list.`,
    `Just a gentle nudge about “${trimmed}”.`,
    `You asked me to remember “${trimmed}”.`,
    `A quick one before it slips away: “${trimmed}”.`,
  ];
  const seed = [...(title + detail)].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const index = seed % messages.length;
  const extra = detail.trim() && detail.trim() !== title.trim()
    ? ` ${detail.trim().slice(0, 80)}`
    : '';
  const titles = ['A little nudge', 'Just a reminder', 'NeoMemory'];
  return { title: titles[index % titles.length], body: messages[index] + extra };
}

export async function scheduleReminder(entry: Entry, requestedDue: number, preferences: AppPreferences) {
  const due = plannedReminderTimeFrom(requestedDue, preferences.quietHours);
  // Notifications are optional: the reminder itself is still saved and listed.
  if (!preferences.reminderNotifications) return { due };
  await configureChannel();
  await ensurePermission();
  const copy = buildReminderCopy(entry.title, entry.detail, due, preferences.friendlyReminders);
  const notificationId = await Notifications.scheduleNotificationAsync({
    content: { ...copy, data: { entryId: entry.id } },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(due),
      channelId,
    },
  });
  return { due, notificationId };
}

export async function previewReminderNotification(
  preferences: AppPreferences,
  sample?: { title: string; detail: string },
) {
  if (!preferences.reminderNotifications) {
    throw new Error('Turn on reminder notifications first.');
  }
  await configureChannel();
  await ensurePermission();
  const at = Date.now() + 5_000;
  const copy = buildReminderCopy(
    sample?.title ?? 'Call the pharmacy',
    sample?.detail ?? '',
    at,
    preferences.friendlyReminders,
  );
  await Notifications.scheduleNotificationAsync({
    content: copy,
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(at),
      channelId,
    },
  });
}

export async function cancelScheduledReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
}
