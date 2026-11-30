import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdsIcon } from '../components/AdsIcon';
import { AdsIconName } from '../components/iconRegistry';
import { ModulePlaceholderScreen } from '../screens/ModulePlaceholderScreen';
import { useAdsTheme } from '../theme/ThemeContext';
import { AdsRadius, AdsTypography } from '../theme/tokens';

export type MainTabParamList = {
  Inicio: undefined;
  Crecimiento: undefined;
  Vacunas: undefined;
  Hitos: undefined;
  Mas: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();

const TAB_ICONS: Record<keyof MainTabParamList, AdsIconName> = {
  Inicio: 'home',
  Crecimiento: 'chart',
  Vacunas: 'syringe',
  Hitos: 'star',
  Mas: 'menu',
};

export function AppNavigator() {
  const { colors } = useAdsTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: AdsTypography.nav,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 66 + insets.bottom,
          paddingBottom: Math.max(insets.bottom, 8),
          paddingTop: 8,
          borderTopLeftRadius: AdsRadius.lg,
          borderTopRightRadius: AdsRadius.lg,
        },
        tabBarIcon: ({ color }) => (
          <AdsIcon name={TAB_ICONS[route.name]} size={22} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Inicio" options={{ title: 'Inicio' }}>
        {() => (
          <ModulePlaceholderScreen
            title="¿A quién acompañamos hoy?"
            subtitle="Seguimiento infantil · información en tu dispositivo"
            description="CU-01: Gestión de perfiles del cuidador e infante y resumen del expediente activo."
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Crecimiento" options={{ title: 'Crecim.' }}>
        {() => (
          <ModulePlaceholderScreen
            title="Crecimiento"
            subtitle="Historial y gráfica descriptiva"
            description="CU-02 y CU-03: Registro de peso, talla/longitud y perímetro cefálico con gráfica propia."
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Vacunas" options={{ title: 'Vacunas' }}>
        {() => (
          <ModulePlaceholderScreen
            title="Vacunación"
            subtitle="Esquema y dosis registradas"
            description="CU-04: Catálogo precargado de vacunas, aplicación de dosis y control de duplicados."
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Hitos" options={{ title: 'Hitos' }}>
        {() => (
          <ModulePlaceholderScreen
            title="Hitos del desarrollo"
            subtitle="Desarrollo Infantil Temprano (DIT)"
            description="CU-05: Seguimiento por categoría (Motor grueso, Motor fino, Lenguaje y Social)."
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Mas" options={{ title: 'Más' }}>
        {() => (
          <ModulePlaceholderScreen
            title="Más herramientas"
            subtitle="Perfil, Reporte PDF, Respaldo y Apariencia"
            description="CU-01, CU-06 (PDF con contraseña opcional), CU-07 (respaldo .db cifrado) y tema Claro/Oscuro."
          />
        )}
      </Tab.Screen>
    </Tab.Navigator>
  );
}
