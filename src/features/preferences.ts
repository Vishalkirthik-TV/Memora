import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { preferencesKey } from './storageKeys';

export type AppPreferences = {
  reminderNotifications: boolean;
  friendlyReminders: boolean;
  quietHours: boolean;
};

export const defaultPreferences: AppPreferences = {
  reminderNotifications: true,
  friendlyReminders: true,
  quietHours: false,
};

function normalize(value: unknown): AppPreferences {
  if (!value || typeof value !== 'object') return defaultPreferences;
  const saved = value as Partial<AppPreferences>;
  const pick = (key: keyof AppPreferences) =>
    typeof saved[key] === 'boolean' ? saved[key] as boolean : defaultPreferences[key];
  return {
    reminderNotifications: pick('reminderNotifications'),
    friendlyReminders: pick('friendlyReminders'),
    quietHours: pick('quietHours'),
  };
}

export function usePreferences() {
  const [preferences, setPreferences] = useState<AppPreferences>(defaultPreferences);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const stored = useRef<AppPreferences>(defaultPreferences);
  const changed = useRef(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(preferencesKey)
      .then(saved => {
        // Do not overwrite a choice the user just made while loading.
        if (!active || !saved || changed.current) return;
        const value = normalize(JSON.parse(saved));
        stored.current = value;
        setPreferences(value);
      })
      .catch(() => {
        if (active) setError('Your saved preferences could not be loaded.');
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => { active = false; };
  }, []);

  const update = useCallback(async (change: Partial<AppPreferences>) => {
    changed.current = true;
    const next = { ...stored.current, ...change };
    stored.current = next;
    setPreferences(next);
    try {
      await AsyncStorage.setItem(preferencesKey, JSON.stringify(next));
      setError('');
    } catch {
      setError('Your preference could not be saved.');
    }
  }, []);

  return { preferences, ready, error, update };
}

export type PreferencesController = ReturnType<typeof usePreferences>;
