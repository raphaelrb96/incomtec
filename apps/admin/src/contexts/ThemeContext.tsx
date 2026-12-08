'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Toaster } from 'sonner';

export type ThemeMode = 'dark' | 'light';

interface ThemeContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
}

const STORAGE_KEY = 'incomtec_admin_theme_v2';

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('light');

  const applyThemeClass = useCallback((mode: ThemeMode) => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(mode);
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as ThemeMode | null;
      if (saved === 'light' || saved === 'dark') {
        setThemeState(saved);
        applyThemeClass(saved);
        return;
      }
    } catch {
      // ignore storage access issues
    }
    applyThemeClass('light');
  }, [applyThemeClass]);

  const setTheme = useCallback(
    (mode: ThemeMode) => {
      setThemeState(mode);
      applyThemeClass(mode);
      try {
        window.localStorage.setItem(STORAGE_KEY, mode);
      } catch {
        // ignore storage access issues
      }
    },
    [applyThemeClass]
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
      <Toaster
        theme={theme}
        position="bottom-right"
        richColors
        toastOptions={{
          className:
            theme === 'dark'
              ? 'bg-zinc-900 border border-zinc-800 text-zinc-100'
              : 'bg-white border border-zinc-200 text-zinc-900 shadow-lg',
        }}
      />
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme deve ser utilizado dentro de ThemeProvider');
  }
  return ctx;
}
