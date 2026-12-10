import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import * as ImagePicker from 'expo-image-picker';
import type { Entry, Kind } from '../../memory';

const storageKey = 'memora.entries.v1';
const channelId = 'memora';
const notificationPermissionMessage = 'Enable notifications in your phone settings to set a reminder.';
export type Draft = { kind: Kind; title: string; detail: string; photo?: string; audioUri?: string; delay: number };

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false,
  }),
});

async function scheduleReminder(entry: Entry, minutes: number) {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: 'Reminders', importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted && permission.ios?.status !== Notifications.IosAuthorizationStatus.PROVISIONAL) {
    throw new Error(notificationPermissionMessage);
  }
  const due = Date.now() + minutes * 60_000;
  const notificationId = await Notifications.scheduleNotificationAsync({
    content: { title: 'Memora reminder', body: 'Open Memora to see your reminder.', data: { entryId: entry.id } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(due), channelId },
  });
  return { due, notificationId };
}

function removeAttachment(name?: string) {
  if (!name) return;
  try {
    new File(Paths.document, name).delete();
  } catch {
    // The entry remains usable if the file has already been removed.
  }
}

function copyAttachment(uri: string, filename: string) {
  const destination = new File(Paths.document, filename);
  new File(uri).copy(destination);
  return destination.name;
}

export function useLibrary(setMessage: (message: string) => void) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const entriesRef = useRef<Entry[]>([]);

  const load = useCallback(async () => {
    setMessage('');
    try {
      const data = await AsyncStorage.getItem(storageKey);
      const loaded = data ? JSON.parse(data) as Entry[] : [];
      entriesRef.current = loaded;
      setEntries(loaded);
      setReady(true);
    } catch {
      setMessage('Your saved memories could not be loaded. Please try again.');
    }
  }, [setMessage]);

  useEffect(() => { void load(); }, [load]);

  async function run<T>(operation: () => Promise<T>, failureMessage: string): Promise<T | undefined> {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage('');
    try {
      return await operation();
    } catch (error) {
      setMessage(error instanceof Error && error.message === notificationPermissionMessage ? error.message : failureMessage);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const updateEntries = useCallback(async (next: Entry[]) => {
    await AsyncStorage.setItem(storageKey, JSON.stringify(next));
    entriesRef.current = next;
    setEntries(next);
  }, []);

  const replaceFromSync = useCallback(async (merge: (current: Entry[]) => Entry[]) => {
    const next = merge(entriesRef.current);
    await AsyncStorage.setItem(storageKey, JSON.stringify(next));
    entriesRef.current = next;
    setEntries(next);
  }, []);

  function pickPhoto(camera: boolean) {
    return run(async () => {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        setMessage('Allow camera access in your phone settings or choose an existing photo.');
        return;
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
      const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      return result.canceled ? undefined : result.assets[0].uri;
    }, 'The photo could not be opened. Please try again.');
  }

  function save(draft: Draft) {
    const title = draft.title.trim() || (draft.audioUri && draft.kind === 'Memory' ? 'Voice note' : '');
    if (!title) return;
    if (draft.kind === 'Item' && !draft.detail.trim()) {
      setMessage('Add the place where you left this item.');
      return;
    }

    return run(async () => {
      const createdAt = Date.now();
      const entry: Entry = {
        id: createdAt + '-' + Math.random().toString(36).slice(2), createdAt,
        kind: draft.kind, title, detail: draft.detail.trim(),
      };
      try {
        if (draft.photo) {
          const source = new File(draft.photo);
          entry.photo = copyAttachment(draft.photo, entry.id + (source.extension || '.jpg'));
        }
        if (draft.audioUri) entry.audio = copyAttachment(draft.audioUri, entry.id + '-voice.m4a');
        if (entry.kind === 'Reminder') Object.assign(entry, await scheduleReminder(entry, draft.delay));
        await updateEntries([entry, ...entriesRef.current]);
        return entry;
      } catch (error) {
        if (entry.notificationId) {
          await Notifications.cancelScheduledNotificationAsync(entry.notificationId).catch(() => {});
        }
        removeAttachment(entry.photo);
        removeAttachment(entry.audio);
        throw error;
      }
    }, 'This entry could not be saved. Please try again.');
  }

  function remove(entry: Entry) {
    return run(async () => {
      if (entry.notificationId) await Notifications.cancelScheduledNotificationAsync(entry.notificationId);
      await updateEntries(entriesRef.current.filter(item => item.id !== entry.id));
      removeAttachment(entry.photo);
      removeAttachment(entry.audio);
      return true;
    }, 'This entry could not be deleted. Please try again.');
  }

  return { entries, ready, busy, load, pickPhoto, save, remove, replaceFromSync };
}

export function useReminderResponse(ready: boolean, entries: Entry[], onOpen: (entry: Entry) => void) {
  useEffect(() => {
    if (!ready) return;
    let handledId: string | undefined;
    function openReminder(response: Notifications.NotificationResponse) {
      const request = response.notification.request;
      if (request.identifier === handledId) return;
      handledId = request.identifier;
      const entry = entries.find(item => item.id === request.content.data?.entryId);
      if (entry) onOpen(entry);
      void Notifications.clearLastNotificationResponseAsync().catch(() => {});
    }
    const subscription = Notifications.addNotificationResponseReceivedListener(openReminder);
    const response = Notifications.getLastNotificationResponse();
    if (response) openReminder(response);
    return () => subscription.remove();
  }, [ready, entries, onOpen]);
}
