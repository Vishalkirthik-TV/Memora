import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { safePlaceKey } from './storageKeys';

export type SafePlace = {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  updatedAt: number;
};

function normalize(value: unknown): SafePlace | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const item = value as Partial<SafePlace>;
  if (typeof item.latitude !== 'number' || typeof item.longitude !== 'number') return undefined;
  return {
    name: typeof item.name === 'string' && item.name.trim() ? item.name : 'Home',
    address: typeof item.address === 'string' ? item.address : '',
    latitude: item.latitude,
    longitude: item.longitude,
    updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
  };
}

export function useSafePlace() {
  const [safePlace, setSafePlace] = useState<SafePlace>();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const stored = useRef<SafePlace | undefined>(undefined);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(safePlaceKey)
      .then(raw => {
        if (!active || !raw) return;
        const value = normalize(JSON.parse(raw));
        stored.current = value;
        setSafePlace(value);
      })
      .catch(() => {
        if (active) setError('Your saved safe place could not be opened.');
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => { active = false; };
  }, []);

  const save = useCallback(async (value: SafePlace) => {
    setBusy(true);
    setError('');
    try {
      await AsyncStorage.setItem(safePlaceKey, JSON.stringify(value));
      stored.current = value;
      setSafePlace(value);
      return true;
    } catch {
      setError('Your safe place could not be saved. Please try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const remove = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      await AsyncStorage.removeItem(safePlaceKey);
      stored.current = undefined;
      setSafePlace(undefined);
      return true;
    } catch {
      setError('Your safe place could not be removed. Please try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  return { safePlace, ready, busy, error, save, remove };
}

export type SafePlaceController = ReturnType<typeof useSafePlace>;
