import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { AdsColorPalette, AdsColors, ResolvedTheme, ThemeMode } from './tokens';

const THEME_STORAGE_KEY = 'ads_pediatrico_theme_mode_v1';

interface ThemeContextValue {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  colors: AdsColorPalette;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isValidThemeMode(value: string | null | undefined): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

async function leerPreferenciaTema(): Promise<ThemeMode | null> {
  try {
    const disponible = await SecureStore.isAvailableAsync();
    if (disponible) {
      const guardado = await SecureStore.getItemAsync(THEME_STORAGE_KEY);
      return isValidThemeMode(guardado) ? guardado : null;
    }
  } catch {
    // Fallback seguro cuando SecureStore o el keystore no está disponible
  }

  try {
    const storage = (globalThis as { localStorage?: { getItem?: (k: string) => string | null } })
      .localStorage;
    const guardado = storage?.getItem?.(THEME_STORAGE_KEY);
    return isValidThemeMode(guardado) ? guardado : null;
  } catch {
    return null;
  }
}

async function guardarPreferenciaTema(mode: ThemeMode): Promise<void> {
  try {
    const disponible = await SecureStore.isAvailableAsync();
    if (disponible) {
      await SecureStore.setItemAsync(THEME_STORAGE_KEY, mode);
      return;
    }
  } catch {
    // Fallback seguro para web o entornos sin keystore
  }

  try {
    const storage = (
      globalThis as { localStorage?: { setItem?: (k: string, v: string) => void } }
    ).localStorage;
    storage?.setItem?.(THEME_STORAGE_KEY, mode);
  } catch {
    // Mantener estado en memoria si el entorno no permite persistencia
  }
}

export function AdsThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');
  const userChangedBeforeHydrationRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    leerPreferenciaTema().then((guardado) => {
      if (mounted && guardado && !userChangedBeforeHydrationRef.current) {
        setModeState(guardado);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const setMode = useCallback((nextMode: ThemeMode) => {
    userChangedBeforeHydrationRef.current = true;
    setModeState(nextMode);
    void guardarPreferenciaTema(nextMode);
  }, []);

  const resolvedTheme: ResolvedTheme = useMemo(() => {
    if (mode === 'system') {
      return systemScheme === 'dark' ? 'dark' : 'light';
    }
    return mode;
  }, [mode, systemScheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      resolvedTheme,
      colors: AdsColors[resolvedTheme],
      setMode,
    }),
    [mode, resolvedTheme, setMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAdsTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useAdsTheme debe usarse dentro de AdsThemeProvider.');
  }
  return ctx;
}
