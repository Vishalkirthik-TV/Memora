import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  NativeEventEmitter,
  NativeModules,
  PermissionsAndroid,
  Platform,
  Vibration,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Magnetometer } from 'expo-sensors';
import type { Entry } from '../../memory';

const STORAGE_KEY = 'memora.proximity.v1';
export const MIN_MAGNETIC_THRESHOLD_UT = 15;
export const MAX_MAGNETIC_THRESHOLD_UT = 200;
export const DEFAULT_MAGNETIC_THRESHOLD_UT = 45;
const REARM_HYSTERESIS_RATIO = 0.6;
const DISMISS_COOLDOWN_MS = 2500;
const CONSECUTIVE_SPIKES_REQUIRED = 2;
const CALIBRATION_SAMPLES = 5;

export type PairedBluetoothDevice = {
  id: string;
  name: string;
  connected: boolean;
};

export type ProximityConfig = {
  enabled: boolean;
  thresholdUt: number;
  deviceId?: string;
  deviceName?: string;
  deviceLinks: Record<string, string>;
};

export type TriggeredMemoryPopup = {
  entry: Entry;
  deviceId: string;
  deviceName: string;
  peakDeltaUt: number;
  triggeredAt: number;
};

export type MagnetometerReading = {
  available: boolean;
  calibrated: boolean;
  fieldUt: number;
  baselineUt: number;
  deltaUt: number;
  armed: boolean;
};

export type BluetoothStatus = {
  supported: boolean;
  enabled: boolean;
  permissionGranted: boolean;
  devices: PairedBluetoothDevice[];
  error: string;
};

type NativeBluetoothPayload = {
  supported: boolean;
  enabled: boolean;
  devices: PairedBluetoothDevice[];
};

const MemoraBluetooth = NativeModules.MemoraBluetooth as
  | {
      getPairedDevices: () => Promise<NativeBluetoothPayload>;
      addListener?: (eventName: string) => void;
      removeListeners?: (count: number) => void;
    }
  | undefined;

const defaultConfig: ProximityConfig = {
  enabled: false,
  thresholdUt: DEFAULT_MAGNETIC_THRESHOLD_UT,
  deviceLinks: {},
};

function clampThreshold(value: number) {
  if (!Number.isFinite(value)) return DEFAULT_MAGNETIC_THRESHOLD_UT;
  return Math.max(
    MIN_MAGNETIC_THRESHOLD_UT,
    Math.min(MAX_MAGNETIC_THRESHOLD_UT, Math.round(value)),
  );
}

async function readConfig(): Promise<ProximityConfig> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultConfig;
    const parsed = JSON.parse(raw) as Partial<ProximityConfig>;
    const deviceLinks: Record<string, string> = {};
    if (parsed.deviceLinks && typeof parsed.deviceLinks === 'object') {
      for (const [key, value] of Object.entries(parsed.deviceLinks)) {
        if (typeof key === 'string' && typeof value === 'string') {
          deviceLinks[key] = value;
        }
      }
    }
    return {
      enabled: Boolean(parsed.enabled),
      thresholdUt: clampThreshold(parsed.thresholdUt ?? DEFAULT_MAGNETIC_THRESHOLD_UT),
      deviceId: typeof parsed.deviceId === 'string' ? parsed.deviceId : undefined,
      deviceName: typeof parsed.deviceName === 'string' ? parsed.deviceName : undefined,
      deviceLinks,
    };
  } catch {
    return defaultConfig;
  }
}

async function writeConfig(config: ProximityConfig) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

async function triggerHapticFeedback() {
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Fall back to vibration below if haptics is unavailable
  }
  try {
    Vibration.vibrate(Platform.OS === 'android' ? [0, 50, 40, 70] : 80);
  } catch {
    // Ignore vibration errors on unsupported devices
  }
}

export function useProximityRecall(entries: Entry[], monitorLiveReading: boolean) {
  const [config, setConfig] = useState<ProximityConfig>(defaultConfig);
  const [configReady, setConfigReady] = useState(false);
  const [bluetooth, setBluetooth] = useState<BluetoothStatus>({
    supported: Platform.OS === 'android' && Boolean(MemoraBluetooth),
    enabled: false,
    permissionGranted: Platform.OS !== 'android' || Number(Platform.Version) < 31,
    devices: [],
    error: '',
  });
  const [reading, setReading] = useState<MagnetometerReading>({
    available: true,
    calibrated: false,
    fieldUt: 0,
    baselineUt: 0,
    deltaUt: 0,
    armed: true,
  });
  const [activePopup, setActivePopup] = useState<TriggeredMemoryPopup | null>(null);

  const configRef = useRef(config);
  const entriesRef = useRef(entries);
  const bluetoothRef = useRef(bluetooth);
  const activePopupRef = useRef(activePopup);
  const monitorLiveRef = useRef(monitorLiveReading);
  configRef.current = config;
  entriesRef.current = entries;
  bluetoothRef.current = bluetooth;
  activePopupRef.current = activePopup;
  monitorLiveRef.current = monitorLiveReading;

  // Sensor state machine refs (kept in refs so 20Hz magnetometer updates don't re-render the whole app)
  const calibrationSamplesRef = useRef<number[]>([]);
  const baselineRef = useRef<number | null>(null);
  const consecutiveSpikesRef = useRef(0);
  const armedRef = useRef(true);
  const cooldownUntilRef = useRef(0);
  const lastUiPublishRef = useRef(0);

  useEffect(() => {
    let active = true;
    readConfig()
      .then(saved => {
        if (active) setConfig(saved);
      })
      .finally(() => {
        if (active) setConfigReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateConfig = useCallback((updater: (current: ProximityConfig) => ProximityConfig) => {
    setConfig(current => {
      const next = updater(current);
      const normalized: ProximityConfig = {
        ...next,
        thresholdUt: clampThreshold(next.thresholdUt),
      };
      configRef.current = normalized;
      void writeConfig(normalized);
      return normalized;
    });
  }, []);

  const setEnabled = useCallback(
    (enabled: boolean) => {
      if (enabled) {
        calibrationSamplesRef.current = [];
        baselineRef.current = null;
        consecutiveSpikesRef.current = 0;
        armedRef.current = true;
      }
      updateConfig(current => ({ ...current, enabled }));
    },
    [updateConfig],
  );

  const setThresholdUt = useCallback(
    (thresholdUt: number) => {
      updateConfig(current => ({ ...current, thresholdUt }));
    },
    [updateConfig],
  );

  const selectDevice = useCallback(
    (device: PairedBluetoothDevice) => {
      updateConfig(current => ({
        ...current,
        deviceId: device.id,
        deviceName: device.name,
      }));
    },
    [updateConfig],
  );

  const associateEntryWithDevice = useCallback(
    (deviceId: string, entryId: string | undefined) => {
      updateConfig(current => {
        const nextLinks = { ...current.deviceLinks };
        if (entryId) nextLinks[deviceId] = entryId;
        else delete nextLinks[deviceId];
        return { ...current, deviceLinks: nextLinks };
      });
    },
    [updateConfig],
  );

  const recalibrate = useCallback(() => {
    calibrationSamplesRef.current = [];
    baselineRef.current = null;
    consecutiveSpikesRef.current = 0;
    armedRef.current = !activePopupRef.current;
    setReading(current => ({ ...current, calibrated: false, deltaUt: 0, armed: armedRef.current }));
  }, []);

  const refreshBluetooth = useCallback(async () => {
    if (Platform.OS !== 'android' || !MemoraBluetooth) {
      setBluetooth({
        supported: false,
        enabled: false,
        permissionGranted: false,
        devices: [],
        error:
          Platform.OS === 'android'
            ? 'Bluetooth native module is unavailable. Rebuild the Android development client.'
            : 'Bluetooth proximity recall is currently available on Android.',
      });
      return;
    }

    if (Number(Platform.Version) >= 31) {
      const hasPermission = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      );
      if (!hasPermission) {
        setBluetooth(current => ({
          ...current,
          supported: true,
          permissionGranted: false,
          devices: [],
          error: 'Grant Nearby Devices (Bluetooth) permission to identify your paired laptop.',
        }));
        return;
      }
    }

    try {
      const result = await MemoraBluetooth.getPairedDevices();
      setBluetooth({
        supported: result.supported,
        enabled: result.enabled,
        permissionGranted: true,
        devices: result.devices,
        error: !result.supported
          ? 'Bluetooth is not supported on this phone.'
          : !result.enabled
            ? 'Turn on Bluetooth on your phone to detect your connected laptop.'
            : '',
      });
    } catch (error) {
      const code = (error as { code?: string })?.code;
      setBluetooth(current => ({
        ...current,
        supported: true,
        permissionGranted: code !== 'PERMISSION_DENIED',
        devices: [],
        error:
          code === 'PERMISSION_DENIED'
            ? 'Grant Nearby Devices (Bluetooth) permission to identify your paired laptop.'
            : error instanceof Error
              ? error.message
              : 'Could not read paired Bluetooth devices.',
      }));
    }
  }, []);

  const requestBluetoothPermission = useCallback(async () => {
    if (Platform.OS !== 'android') return false;
    if (Number(Platform.Version) >= 31) {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        {
          title: 'Bluetooth permission',
          message:
            'NeoMemory uses Bluetooth only to identify your paired laptop so it can show the right memory when you bring your phone close.',
          buttonPositive: 'Allow',
          buttonNegative: 'Cancel',
        },
      );
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        setBluetooth(current => ({
          ...current,
          permissionGranted: false,
          error: 'Bluetooth permission was denied. Enable Nearby Devices in Android Settings.',
        }));
        return false;
      }
    }
    await refreshBluetooth();
    return true;
  }, [refreshBluetooth]);

  // Keep Bluetooth connection state fresh when enabled or viewing Settings
  useEffect(() => {
    if (!configReady) return;
    if (!config.enabled && !monitorLiveReading) return;

    void refreshBluetooth();

    let emitterSub: { remove: () => void } | undefined;
    if (Platform.OS === 'android' && MemoraBluetooth) {
      const emitter = new NativeEventEmitter(NativeModules.MemoraBluetooth);
      emitterSub = emitter.addListener('MemoraBluetoothStateChanged', () => {
        void refreshBluetooth();
      });
    }

    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'active') void refreshBluetooth();
    });

    // Periodic refresh guarantees we detect pre-existing or silently changed Bluetooth links
    const poll = setInterval(() => {
      void refreshBluetooth();
    }, 3000);

    return () => {
      emitterSub?.remove();
      appStateSub.remove();
      clearInterval(poll);
    };
  }, [configReady, config.enabled, monitorLiveReading, refreshBluetooth]);

  // Magnetometer listener (active when proximity recall is enabled OR Settings is open for live calibration)
  useEffect(() => {
    if (!configReady) return;
    if (!config.enabled && !monitorLiveReading) return;

    let cancelled = false;
    let subscription: { remove: () => void } | undefined;

    calibrationSamplesRef.current = [];
    baselineRef.current = null;
    consecutiveSpikesRef.current = 0;

    Magnetometer.isAvailableAsync()
      .then(available => {
        if (cancelled) return;
        if (!available) {
          setReading(current => ({ ...current, available: false }));
          return;
        }

        Magnetometer.setUpdateInterval(50);
        subscription = Magnetometer.addListener(({ x, y, z }) => {
          const fieldUt = Math.sqrt(x * x + y * y + z * z);
          const now = Date.now();
          const currentConfig = configRef.current;
          const threshold = currentConfig.thresholdUt;

          // Step 1: Initial baseline calibration from first few samples
          if (baselineRef.current === null) {
            calibrationSamplesRef.current.push(fieldUt);
            if (calibrationSamplesRef.current.length >= CALIBRATION_SAMPLES) {
              const sum = calibrationSamplesRef.current.reduce((acc, v) => acc + v, 0);
              baselineRef.current = sum / calibrationSamplesRef.current.length;
            }
            if (monitorLiveRef.current && now - lastUiPublishRef.current >= 150) {
              lastUiPublishRef.current = now;
              setReading({
                available: true,
                calibrated: baselineRef.current !== null,
                fieldUt,
                baselineUt: baselineRef.current ?? fieldUt,
                deltaUt: 0,
                armed: armedRef.current,
              });
            }
            return;
          }

          const baseline = baselineRef.current;
          const deltaUt = Math.abs(fieldUt - baseline);

          // Step 2: Slowly track natural ambient magnetic drift ONLY when far from a disturbance
          if (deltaUt < threshold * 0.45) {
            baselineRef.current = baseline * 0.96 + fieldUt * 0.04;
          }

          // Step 3: Hysteresis + cooldown re-arming (never while popup is open)
          if (!armedRef.current) {
            consecutiveSpikesRef.current = 0;
            if (
              !activePopupRef.current &&
              now >= cooldownUntilRef.current &&
              deltaUt < threshold * REARM_HYSTERESIS_RATIO
            ) {
              armedRef.current = true;
            }
          } else if (currentConfig.enabled && !activePopupRef.current) {
            // Step 4: Check magnetic disturbance + designated Bluetooth device paired
            if (deltaUt >= threshold) {
              consecutiveSpikesRef.current += 1;
              if (consecutiveSpikesRef.current >= CONSECUTIVE_SPIKES_REQUIRED) {
                const designatedId = currentConfig.deviceId;
                const bt = bluetoothRef.current;
                // Pairing is enough: the device does not need an active connection.
                const designatedDevice = designatedId
                  ? bt.devices.find(device => device.id === designatedId)
                  : undefined;

                if (designatedDevice) {
                  const linkedEntryId = currentConfig.deviceLinks[designatedDevice.id];
                  const matchedEntry = linkedEntryId
                    ? entriesRef.current.find(entry => entry.id === linkedEntryId)
                    : undefined;

                  if (matchedEntry) {
                    // Lock out immediately to prevent repeated triggers
                    armedRef.current = false;
                    consecutiveSpikesRef.current = 0;
                    void triggerHapticFeedback();
                    // Freeze a snapshot of the entry so the popup stays open even if Bluetooth disconnects or phone moves away
                    const snapshot: TriggeredMemoryPopup = {
                      entry: { ...matchedEntry },
                      deviceId: designatedDevice.id,
                      deviceName: designatedDevice.name,
                      peakDeltaUt: Math.round(deltaUt),
                      triggeredAt: now,
                    };
                    activePopupRef.current = snapshot;
                    setActivePopup(snapshot);
                  }
                }
              }
            } else {
              consecutiveSpikesRef.current = 0;
            }
          }

          // Publish live magnetometer readout only while Settings screen is open (throttled)
          if (monitorLiveRef.current && now - lastUiPublishRef.current >= 150) {
            lastUiPublishRef.current = now;
            setReading({
              available: true,
              calibrated: true,
              fieldUt,
              baselineUt: baselineRef.current,
              deltaUt,
              armed: armedRef.current,
            });
          }
        });
      })
      .catch(() => {
        if (!cancelled) setReading(current => ({ ...current, available: false }));
      });

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [configReady, config.enabled, monitorLiveReading]);

  // Explicit user dismissal — the ONLY way the popup closes
  const dismissPopup = useCallback(() => {
    activePopupRef.current = null;
    setActivePopup(null);
    consecutiveSpikesRef.current = 0;
    armedRef.current = false;
    cooldownUntilRef.current = Date.now() + DISMISS_COOLDOWN_MS;
  }, []);

  const designatedDevice = config.deviceId
    ? bluetooth.devices.find(device => device.id === config.deviceId)
    : undefined;
  const linkedEntryId = config.deviceId ? config.deviceLinks[config.deviceId] : undefined;
  const linkedEntry = linkedEntryId
    ? entries.find(entry => entry.id === linkedEntryId)
    : undefined;

  return {
    config,
    configReady,
    bluetooth,
    reading,
    activePopup,
    designatedDevice,
    linkedEntry,
    setEnabled,
    setThresholdUt,
    selectDevice,
    associateEntryWithDevice,
    refreshBluetooth,
    requestBluetoothPermission,
    recalibrate,
    dismissPopup,
  };
}

export type ProximityController = ReturnType<typeof useProximityRecall>;
