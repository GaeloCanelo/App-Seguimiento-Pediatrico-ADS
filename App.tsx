import 'react-native-get-random-values';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  Theme,
} from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CatalogoSeeder } from './src/data/database/CatalogoSeeder';
import { DatabaseManager } from './src/data/database/DatabaseManager';
import { AdsButton, AdsNotice } from './src/presentation/components';
import { ActiveInfantProvider } from './src/presentation/context/ActiveInfantContext';
import { AppNavigator } from './src/presentation/navigation/AppNavigator';
import { AdsThemeProvider, useAdsTheme } from './src/presentation/theme/ThemeContext';
import { AdsSpacing, AdsTypography } from './src/presentation/theme/tokens';

function RootApp() {
  const { resolvedTheme, colors } = useAdsTheme();
  const [inicializado, setInicializado] = useState(false);
  const [errorInicio, setErrorInicio] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  const inicializarDatosLocales = useCallback(async () => {
    setErrorInicio(null);
    setInicializado(false);
    await DatabaseManager.obtenerInstancia().abrir();
    await CatalogoSeeder.asegurarCatalogosPrecargados();
  }, []);

  useEffect(() => {
    let montado = true;
    inicializarDatosLocales()
      .then(() => {
        if (montado) {
          setInicializado(true);
        }
      })
      .catch((error) => {
        console.error('Error al inicializar la base de datos y catálogos locales:', error);
        if (montado) {
          setErrorInicio(
            error instanceof Error
              ? error.message
              : 'No se pudo inicializar el almacenamiento local del dispositivo.'
          );
        }
      });

    return () => {
      montado = false;
    };
  }, [inicializarDatosLocales, intento]);

  const navigationTheme = useMemo<Theme>(() => {
    const baseTheme = resolvedTheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...baseTheme,
      dark: resolvedTheme === 'dark',
      colors: {
        ...baseTheme.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.surface,
        text: colors.ink,
        border: colors.border,
        notification: colors.danger,
      },
    };
  }, [resolvedTheme, colors]);

  if (!inicializado) {
    return (
      <View style={[styles.splashContainer, { backgroundColor: colors.background }]}>
        <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
        {errorInicio ? (
          <View style={styles.errorBox}>
            <AdsNotice
              variant="peach"
              icon="alert"
              title="No se pudo abrir la base local"
              body={errorInicio}
            />
            <AdsButton
              title="Reintentar"
              onPress={() => setIntento((prev) => prev + 1)}
            />
          </View>
        ) : (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[AdsTypography.section, { color: colors.ink, textAlign: 'center' }]}>
              Seguimiento Pediátrico
            </Text>
            <Text style={[AdsTypography.body, { color: colors.muted, textAlign: 'center' }]}>
              Preparando almacenamiento cifrado y catálogos clínicos...
            </Text>
          </View>
        )}
      </View>
    );
  }

  return (
    <ActiveInfantProvider>
      <NavigationContainer theme={navigationTheme}>
        <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
        <AppNavigator />
      </NavigationContainer>
    </ActiveInfantProvider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AdsThemeProvider>
        <RootApp />
      </AdsThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: AdsSpacing.xl,
  },
  loadingBox: {
    alignItems: 'center',
    gap: AdsSpacing.md,
    maxWidth: 320,
  },
  errorBox: {
    width: '100%',
    maxWidth: 380,
    gap: AdsSpacing.lg,
  },
});
