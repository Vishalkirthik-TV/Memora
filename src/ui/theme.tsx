import { createContext, useContext, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

const light = {
  dark: false, background: '#F6F4EE', surface: '#FFFDF8', text: '#202B25', muted: '#526259',
  accent: '#285746', onAccent: '#FFFFFF', line: '#D8DED5', sage: '#DFEADD', sageText: '#244A3A',
  sand: '#F2E5D4', sandText: '#624A30', blue: '#E1EAF0', blueText: '#344F61',
  lilac: '#EEE6F2', lilacText: '#594360', danger: '#973933',
};

const dark: typeof light = {
  dark: true, background: '#171D19', surface: '#222B24', text: '#F5F3E9', muted: '#B8C8BD',
  accent: '#B0D8BD', onAccent: '#172A20', line: '#46554B', sage: '#263E31', sageText: '#D0E8D4',
  sand: '#42372A', sandText: '#F0D7B9', blue: '#293B48', blueText: '#D5E6F2',
  lilac: '#3C3144', lilacText: '#EDD9F0', danger: '#FFADA7',
};

const Theme = createContext(light);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  return <Theme.Provider value={scheme === 'dark' ? dark : light}>{children}</Theme.Provider>;
}

export const useTheme = () => useContext(Theme);
