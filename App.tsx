import 'react-native-get-random-values';
import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DatabaseManager } from './src/data/database/DatabaseManager';
import { AppNavigator } from './src/presentation/navigation/AppNavigator';
import { AdsThemeProvider, useAdsTheme } from './src/presentation/theme/ThemeContext';

function RootApp() {
  const { resolvedTheme } = useAdsTheme();

  useEffect(() => {
    DatabaseManager.obtenerInstancia()
      .abrir()
      .catch((error) => {
        console.error('Error al inicializar la base de datos local:', error);
      });
  }, []);

  return (
    <NavigationContainer>
      <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
      <AppNavigator />
    </NavigationContainer>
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
