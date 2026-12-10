import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColorScheme } from 'react-native';
import { LaunchLogoCanvas } from './LaunchSplash';

export type ThemeMode = 'system' | 'light' | 'dark';

const light = {
  dark: false, background: '#F2F2F7', surface: '#FFFFFF', surfaceSecondary: '#F7F7F9',
  recessed: '#ECECF2',
  text: '#1C1C1E', muted: '#636366',
  accent: '#C76132', primaryOrange: '#C76132', onAccent: '#FFFFFF',
  line: 'rgba(0, 0, 0, 0.12)', border: 'rgba(0, 0, 0, 0.14)',
  cardBorder: 'rgba(0, 0, 0, 0.14)', controlBorder: 'rgba(0, 0, 0, 0.18)',
  specular: 'rgba(255, 255, 255, 0.9)', bevelAccent: 'rgba(255, 255, 255, 0.35)',
  bevelSurface: 'rgba(255, 255, 255, 0.85)', overheadSheen: 'rgba(255, 255, 255, 0.14)',
  overheadDepth: 'rgba(0, 0, 0, 0.08)', focusRing: 'rgba(199, 97, 50, 0.20)',
  switchOffTrack: 'rgba(120, 120, 128, 0.24)', pressOverlay: 'rgba(0, 0, 0, 0.04)',
  shadowColor: '#000000',
  dangerFill: '#B42318', sage: '#E6EEE4', sageText: '#456B53',
  peach: '#F7E5DC', peachText: '#8F4728',
  sand: '#F4E3D8', sandText: '#8F4728', blue: '#E7EEF1', blueText: '#395A68',
  lilac: '#EEE8F1', lilacText: '#604C6A', danger: '#973933',
};

const dark: typeof light = {
  dark: true, background: '#000000', surface: '#1C1C1E', surfaceSecondary: '#262629',
  recessed: '#121214',
  text: '#F2F2F7', muted: '#AEAEB2',
  accent: '#ED956A', primaryOrange: '#D6632E', onAccent: '#FFFFFF',
  line: 'rgba(255, 255, 255, 0.12)', border: 'rgba(255, 255, 255, 0.12)',
  cardBorder: 'rgba(255, 255, 255, 0.12)', controlBorder: 'rgba(255, 255, 255, 0.14)',
  specular: 'rgba(255, 255, 255, 0.16)', bevelAccent: 'rgba(255, 255, 255, 0.32)',
  bevelSurface: 'rgba(255, 255, 255, 0.14)', overheadSheen: 'rgba(255, 255, 255, 0.14)',
  overheadDepth: 'rgba(0, 0, 0, 0.08)', focusRing: 'rgba(237, 149, 106, 0.26)',
  switchOffTrack: 'rgba(120, 120, 128, 0.36)', pressOverlay: 'rgba(255, 255, 255, 0.06)',
  shadowColor: '#000000',
  dangerFill: '#A8342A', sage: '#2D3E32', sageText: '#C2DEC9',
  peach: '#483229', peachText: '#F3C9AE',
  sand: '#45332A', sandText: '#F3C9AE', blue: '#293941', blueText: '#C9E0E9',
  lilac: '#3D3342', lilacText: '#E7D7EF', danger: '#FFADA7',
};

interface ThemeContextValue {
  colors: typeof light;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => Promise<void>;
  error: string;
}

const Theme = createContext<ThemeContextValue>({
  colors: light,
  mode: 'system',
  setMode: async () => { throw new Error('Theme settings are not available yet.'); },
  error: '',
});

const themeKey = 'memora.theme.v1';
const validModes = new Set<ThemeMode>(['system', 'light', 'dark']);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(themeKey)
      .then(saved => {
        if (active && saved && validModes.has(saved as ThemeMode)) setModeState(saved as ThemeMode);
      })
      .catch(() => {
        if (active) setError('Your saved appearance preference could not be loaded.');
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => { active = false; };
  }, []);

  async function setMode(next: ThemeMode) {
    await AsyncStorage.setItem(themeKey, next);
    setModeState(next);
    setError('');
  }

  const effectiveMode = mode === 'system' ? systemScheme : mode;
  const colors = effectiveMode === 'dark' ? dark : light;
  const value = useMemo(() => ({ colors, mode, setMode, error }), [colors, mode, error]);

  if (!ready) return <LaunchLogoCanvas dark={systemScheme === 'dark'} />;
  return <Theme.Provider value={value}>{children}</Theme.Provider>;
}

export function useTheme() {
  const { colors, ...preferences } = useContext(Theme);
  return { ...colors, ...preferences };
}
