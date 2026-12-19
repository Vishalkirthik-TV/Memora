import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import type { Entry } from '../../memory';
import { isQuietHours } from './reminders';
import { entriesKey, placeCooldownsKey, placesKey, preferencesKey } from './storageKeys';

export const geofenceTaskName = 'neomemory-place-recall';
const placesChannelId = 'places';
const cooldownMs = 30 * 60 * 1000;

export type Place = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radius: number;
  entryId?: string;
  enabled: boolean;
};

export type OsmPlace = {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
};

type StoredPreferences = {
  friendlyReminders?: boolean;
  quietHours?: boolean;
};

export function newPlaceId() {
  return Date.now() + '-' + Math.random().toString(36).slice(2);
}

async function configurePlacesChannel() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(placesChannelId, {
      name: 'Place recall',
      description: 'A memory when you arrive at a saved place.',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  } catch {
    // The notification still falls back to the default channel.
  }
}

function placeMessage(place: Place, entry: Entry, friendly: boolean) {
  if (!friendly) return { title: place.name, body: entry.title };
  const messages = [
    `You're at ${place.name}. “${entry.title}” is ready.`,
    `Welcome to ${place.name} · “${entry.title}”`,
    `Back at ${place.name}. Here's “${entry.title}”.`,
  ];
  const seed = [...place.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return { title: place.name, body: messages[seed % messages.length] };
}

/**
 * Runs in the background when a geofence is crossed, even if the app is closed.
 * It reads the same AsyncStorage records the app writes and posts a local
 * notification that opens the linked memory.
 */
async function handleGeofenceEvent(
  region: Location.LocationRegion,
  eventType: Location.GeofencingEventType,
) {
  if (eventType !== Location.GeofencingEventType.Enter) return;
  const placeId = region.identifier;
  if (!placeId) return;

  const [placesRaw, entriesRaw, preferencesRaw, cooldownsRaw] = await Promise.all([
    AsyncStorage.getItem(placesKey),
    AsyncStorage.getItem(entriesKey),
    AsyncStorage.getItem(preferencesKey),
    AsyncStorage.getItem(placeCooldownsKey),
  ]);

  const places: Place[] = placesRaw ? JSON.parse(placesRaw) : [];
  const place = places.find(item => item.id === placeId && item.enabled);
  if (!place?.entryId) return;

  const entries: Entry[] = entriesRaw ? JSON.parse(entriesRaw) : [];
  const entry = entries.find(item => item.id === place.entryId);
  if (!entry) return;

  const preferences: StoredPreferences = preferencesRaw ? JSON.parse(preferencesRaw) : {};
  const now = Date.now();
  if (preferences.quietHours && isQuietHours(now)) return;

  const cooldowns: Record<string, number> = cooldownsRaw ? JSON.parse(cooldownsRaw) : {};
  if (now - (cooldowns[place.id] ?? 0) < cooldownMs) return;

  cooldowns[place.id] = now;
  await AsyncStorage.setItem(placeCooldownsKey, JSON.stringify(cooldowns));

  await configurePlacesChannel();
  const copy = placeMessage(place, entry, preferences.friendlyReminders !== false);
  await Notifications.scheduleNotificationAsync({
    content: { ...copy, data: { entryId: entry.id } },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(now + 1000),
      channelId: placesChannelId,
    },
  });
}

if (Platform.OS !== 'web') {
  TaskManager.defineTask<{
    eventType: Location.GeofencingEventType;
    region: Location.LocationRegion;
  }>(geofenceTaskName, async ({ data, error }) => {
    if (error || !data) return;
    try {
      await handleGeofenceEvent(data.region, data.eventType);
    } catch {
      // A background recall should never crash the app.
    }
  });
}

async function syncGeofences(places: Place[]) {
  const active = places.filter(place => place.enabled && place.entryId);
  const started = await Location.hasStartedGeofencingAsync(geofenceTaskName).catch(() => false);

  if (!active.length) {
    if (started) await Location.stopGeofencingAsync(geofenceTaskName);
    return;
  }

  await Location.startGeofencingAsync(geofenceTaskName, active.map(place => ({
    identifier: place.id,
    latitude: place.latitude,
    longitude: place.longitude,
    radius: place.radius,
    notifyOnEnter: true,
    notifyOnExit: false,
  })));
}

/**
 * Searches OpenStreetMap's Nominatim service so a place can be picked by name.
 * Results are shown with OpenStreetMap attribution in the UI.
 */
export async function searchOpenStreetMap(query: string): Promise<OsmPlace[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&q=${encodeURIComponent(query)}`;
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'NeoMemory/1.0 (on-device memory app)',
      Accept: 'application/json',
    },
  });
  if (!response.ok) throw new Error('OpenStreetMap search is unavailable right now.');
  const data = await response.json() as Array<{
    place_id?: number;
    display_name?: string;
    name?: string;
    lat?: string;
    lon?: string;
  }>;
  return data.flatMap(item => {
    const latitude = Number(item.lat);
    const longitude = Number(item.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return [];
    const address = item.display_name ?? '';
    return [{
      id: String(item.place_id ?? `${latitude},${longitude}`),
      name: item.name || address.split(',')[0] || 'Place',
      address,
      latitude,
      longitude,
    }];
  });
}

export function usePlaces() {
  const [places, setPlaces] = useState<Place[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [permissions, setPermissions] = useState({ foreground: false, background: false });
  const stored = useRef<Place[]>([]);

  const refreshPermissions = useCallback(async () => {
    try {
      const foreground = await Location.getForegroundPermissionsAsync();
      const background = await Location.getBackgroundPermissionsAsync();
      const granted = background.status === 'granted';
      setPermissions({ foreground: foreground.status === 'granted', background: granted });
      return granted;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const raw = await AsyncStorage.getItem(placesKey).catch(() => null);
      const loaded: Place[] = raw ? JSON.parse(raw) : [];
      stored.current = loaded;
      if (!active) return;
      setPlaces(loaded);
      setReady(true);
      if (await refreshPermissions()) {
        await syncGeofences(loaded).catch(() => {});
      }
    })().catch(() => {
      if (active) {
        setError('Your saved places could not be opened.');
        setReady(true);
      }
    });
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') return;
      void refreshPermissions().then(granted => {
        if (granted) void syncGeofences(stored.current).catch(() => {});
      });
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [refreshPermissions]);

  const persist = useCallback(async (next: Place[]) => {
    setBusy(true);
    setError('');
    try {
      await AsyncStorage.setItem(placesKey, JSON.stringify(next));
      stored.current = next;
      setPlaces(next);
      if (permissions.background) await syncGeofences(next);
      return true;
    } catch {
      setError('This place could not be saved. Please try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }, [permissions.background]);

  const save = useCallback(async (place: Place) => {
    const exists = stored.current.some(item => item.id === place.id);
    const next = exists
      ? stored.current.map(item => item.id === place.id ? place : item)
      : [...stored.current, place];
    if (!await persist(next)) return false;
    // Avoid an instant "arrival" alert right after saving while already there.
    try {
      const raw = await AsyncStorage.getItem(placeCooldownsKey);
      const cooldowns: Record<string, number> = raw ? JSON.parse(raw) : {};
      cooldowns[place.id] = Date.now();
      await AsyncStorage.setItem(placeCooldownsKey, JSON.stringify(cooldowns));
    } catch {
      // Cooldowns are best effort.
    }
    return true;
  }, [persist]);

  const remove = useCallback(async (id: string) => {
    if (!await persist(stored.current.filter(item => item.id !== id))) return false;
    try {
      const raw = await AsyncStorage.getItem(placeCooldownsKey);
      const cooldowns: Record<string, number> = raw ? JSON.parse(raw) : {};
      delete cooldowns[id];
      await AsyncStorage.setItem(placeCooldownsKey, JSON.stringify(cooldowns));
    } catch {
      // Cooldowns are best effort.
    }
    return true;
  }, [persist]);

  const requestPermissions = useCallback(async () => {
    setError('');
    const foreground = await Location.requestForegroundPermissionsAsync();
    if (foreground.status !== 'granted') {
      setPermissions(current => ({ ...current, foreground: false }));
      setError('Location access is needed to add places.');
      return false;
    }
    const background = await Location.requestBackgroundPermissionsAsync();
    const granted = background.status === 'granted';
    setPermissions({ foreground: true, background: granted });
    if (!granted) {
      setError('Choose “Allow all the time” in Android settings so arrivals are noticed while NeoMemory is closed.');
      return false;
    }
    await syncGeofences(stored.current).catch(() => {});
    return true;
  }, []);

  const currentCoordinates = useCallback(async () => {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') {
      setError('Location access is needed to use your current position.');
      return undefined;
    }
    setPermissions(current => ({ ...current, foreground: true }));
    try {
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      return { latitude: position.coords.latitude, longitude: position.coords.longitude };
    } catch {
      setError('Your location could not be read. Try again outdoors or near a window.');
      return undefined;
    }
  }, []);

  return {
    places,
    ready,
    busy,
    error,
    foregroundGranted: permissions.foreground,
    backgroundGranted: permissions.background,
    requestPermissions,
    currentCoordinates,
    save,
    remove,
  };
}

export type PlacesController = ReturnType<typeof usePlaces>;
