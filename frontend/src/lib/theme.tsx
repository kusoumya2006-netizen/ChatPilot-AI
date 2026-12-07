import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type AccentColor = 'crimson' | 'emerald' | 'teal' | 'indigo' | 'blue' | 'amber' | 'slate';

interface AccentConfig {
  name: string;
  primary: string;
  hover: string;
  subtleLight: string;
  subtleDark: string;
  ring: string;
}

export const ACCENTS: Record<AccentColor, AccentConfig> = {
  crimson: {
    name: 'Crimson',
    primary: '#C51F3A',
    hover: '#D62845',
    subtleLight: 'rgba(197, 31, 58, 0.14)',
    subtleDark: 'rgba(197, 31, 58, 0.16)',
    ring: 'rgba(197, 31, 58, 0.5)',
  },
  emerald: {
    name: 'Sage',
    primary: '#6E9A74',
    hover: '#7FA985',
    subtleLight: 'rgba(110, 154, 116, 0.14)',
    subtleDark: 'rgba(110, 154, 116, 0.16)',
    ring: '#6E9A74',
  },
  teal: {
    name: 'Teal',
    primary: '#0D9488',
    hover: '#0F766E',
    subtleLight: 'rgba(13, 148, 136, 0.14)',
    subtleDark: 'rgba(13, 148, 136, 0.16)',
    ring: '#5EEAD4',
  },
  indigo: {
    name: 'Violet Indigo',
    primary: '#6366F1',
    hover: '#4F46E5',
    subtleLight: 'rgba(99, 102, 241, 0.14)',
    subtleDark: 'rgba(99, 102, 241, 0.16)',
    ring: '#A5B4FC',
  },
  blue: {
    name: 'Sapphire Blue',
    primary: '#0284C7',
    hover: '#0369A1',
    subtleLight: 'rgba(2, 132, 199, 0.14)',
    subtleDark: 'rgba(2, 132, 199, 0.16)',
    ring: '#7DD3FC',
  },
  amber: {
    name: 'Warm Amber',
    primary: '#D4983D',
    hover: '#DFAC5C',
    subtleLight: 'rgba(212, 152, 61, 0.14)',
    subtleDark: 'rgba(212, 152, 61, 0.16)',
    ring: '#DFAC5C',
  },
  slate: {
    name: 'Monochrome Slate',
    primary: '#96939A',
    hover: '#F4F0EB',
    subtleLight: 'rgba(150, 147, 154, 0.14)',
    subtleDark: 'rgba(150, 147, 154, 0.2)',
    ring: '#96939A',
  },
};

interface ThemeContextType {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  accent: AccentColor;
  setAccent: (accent: AccentColor) => void;
  isDark: boolean;
  accentConfig: AccentConfig;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setModeState] = useState<ThemeMode>(() => {
    return (localStorage.getItem('chatpilot_theme_mode') as ThemeMode) || 'dark';
  });

  const [accent, setAccentState] = useState<AccentColor>(() => {
    return (localStorage.getItem('chatpilot_accent_color') as AccentColor) || 'crimson';
  });

  const [isDark, setIsDark] = useState<boolean>(true);

  useEffect(() => {
    const updateDark = () => {
      const dark = mode !== 'light';
      setIsDark(dark);

      const root = document.documentElement;
      if (dark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }

      const acc = ACCENTS[accent] || ACCENTS.crimson;
      root.style.setProperty('--accent-primary', acc.primary);
      root.style.setProperty('--accent-hover', acc.hover);
      root.style.setProperty('--accent-subtle', dark ? acc.subtleDark : acc.subtleLight);
      root.style.setProperty('--accent-ring', acc.ring);
    };

    updateDark();
  }, [mode, accent]);

  const setMode = (newMode: ThemeMode) => {
    setModeState(newMode);
    localStorage.setItem('chatpilot_theme_mode', newMode);
  };

  const setAccent = (newAccent: AccentColor) => {
    setAccentState(newAccent);
    localStorage.setItem('chatpilot_accent_color', newAccent);
  };

  return (
    <ThemeContext.Provider
      value={{
        mode,
        setMode,
        accent,
        setAccent,
        isDark,
        accentConfig: ACCENTS[accent] || ACCENTS.crimson,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
