import React, { createContext, useContext } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import {
  BottomTabScreenProps,
  createBottomTabNavigator,
} from '@react-navigation/bottom-tabs';
import { NavigatorScreenParams } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MedicionSomatometrica } from '../../domain/models/types';
import { HitoConRegistro } from '../../domain/services/HitoService';
import { ResultadoGeneracionReporte } from '../../domain/services/ReporteService';
import { VacunaConRegistro } from '../../domain/services/VacunacionService';
import { AdsIcon } from '../components/AdsIcon';
import { AdsIconName } from '../components/iconRegistry';
import { useActiveInfant } from '../context/ActiveInfantContext';
import { AparienciaScreen } from '../screens/AparienciaScreen';
import {
  CrecimientoScreen,
  CrecimientoTab,
  DetalleMedicionScreen,
  EditarMedicionScreen,
  NuevaMedicionScreen,
} from '../screens/crecimiento';
import {
  CrearRespaldoScreen,
  MasScreen,
  ReportePdfScreen,
  RespaldoScreen,
  RestaurarRespaldoScreen,
  VistaPreviaPdfScreen,
} from '../screens/herramientas';
import {
  CorregirHitoScreen,
  DetalleHitoScreen,
  HitosScreen,
  RegistrarHitoScreen,
} from '../screens/hitos';
import { ConsultarPerfilScreen } from '../screens/perfiles/ConsultarPerfilScreen';
import { CrearPerfilCuidadorScreen } from '../screens/perfiles/CrearPerfilCuidadorScreen';
import { CrearPerfilInfanteScreen } from '../screens/perfiles/CrearPerfilInfanteScreen';
import { EditarPerfilScreen } from '../screens/perfiles/EditarPerfilScreen';
import { ElegirInfanteScreen } from '../screens/perfiles/ElegirInfanteScreen';
import { ResumenScreen } from '../screens/perfiles/ResumenScreen';
import {
  CorregirVacunaScreen,
  DetalleVacunaScreen,
  RegistrarVacunaScreen,
  VacunacionScreen,
} from '../screens/vacunacion';
import { useAdsTheme } from '../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTypography } from '../theme/tokens';
import { CuidadorDraft } from '../viewmodels/PerfilViewModel';

export type InicioStackParamList = {
  Resumen: undefined;
  ConsultarPerfil: { idInfante?: number } | undefined;
  EditarPerfil: { idInfante?: number } | undefined;
};

export type CrecimientoStackParamList = {
  Crecimiento: { initialTab?: CrecimientoTab } | undefined;
  NuevaMedicion: { fechaInicial?: string } | undefined;
  DetalleMedicion: { idMedicion?: number; medicion?: MedicionSomatometrica } | undefined;
  EditarMedicion: { idMedicion?: number; medicion?: MedicionSomatometrica } | undefined;
};

export type VacunasStackParamList = {
  Vacunacion: undefined;
  RegistrarVacuna: { idRegistroVacuna: number; vacunaInicial?: VacunaConRegistro };
  DetalleVacuna: { idRegistroVacuna: number; vacunaInicial?: VacunaConRegistro };
  CorregirVacuna: { idRegistroVacuna: number; vacunaInicial?: VacunaConRegistro };
};

export type HitosStackParamList = {
  Hitos: undefined;
  RegistrarHito: { idRegistroHito: number; hitoInicial?: HitoConRegistro };
  DetalleHito: { idRegistroHito: number; hitoInicial?: HitoConRegistro };
  CorregirHito: { idRegistroHito: number; hitoInicial?: HitoConRegistro };
};

export type MasStackParamList = {
  Mas: undefined;
  ConsultarPerfil: { idInfante?: number } | undefined;
  EditarPerfil: { idInfante?: number } | undefined;
  ReportePdf: undefined;
  VistaPreviaPdf: { resultado: ResultadoGeneracionReporte };
  Respaldo: undefined;
  CrearRespaldo: undefined;
  RestaurarRespaldo: undefined;
  Apariencia: undefined;
};

export type MainTabParamList = {
  Inicio: NavigatorScreenParams<InicioStackParamList> | undefined;
  Crecimiento: NavigatorScreenParams<CrecimientoStackParamList> | undefined;
  Vacunas: NavigatorScreenParams<VacunasStackParamList> | undefined;
  Hitos: NavigatorScreenParams<HitosStackParamList> | undefined;
  Mas: NavigatorScreenParams<MasStackParamList> | undefined;
};

export type RootStackParamList = {
  ElegirInfante: undefined;
  CrearPerfilCuidador: { initialValues?: Partial<CuidadorDraft> } | undefined;
  CrearPerfilInfante:
    | { cuidadorDraft?: CuidadorDraft | null; idCuidadorExistente?: number }
    | undefined;
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
};

const RootStack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();
const InicioStack = createNativeStackNavigator<InicioStackParamList>();
const CrecimientoStack = createNativeStackNavigator<CrecimientoStackParamList>();
const VacunasStack = createNativeStackNavigator<VacunasStackParamList>();
const HitosStack = createNativeStackNavigator<HitosStackParamList>();
const MasStack = createNativeStackNavigator<MasStackParamList>();

const TAB_ICONS: Record<keyof MainTabParamList, AdsIconName> = {
  Inicio: 'home',
  Crecimiento: 'chart',
  Vacunas: 'syringe',
  Hitos: 'star',
  Mas: 'menu',
};

const RootNavigationContext = createContext<NativeStackNavigationProp<
  RootStackParamList,
  'MainTabs'
> | null>(null);

function useRootNavigation() {
  const nav = useContext(RootNavigationContext);
  if (!nav) {
    throw new Error('useRootNavigation debe usarse dentro de MainTabsNavigator.');
  }
  return nav;
}

function InicioStackNavigator({
  navigation: tabNavigation,
}: BottomTabScreenProps<MainTabParamList, 'Inicio'>) {
  const { colors } = useAdsTheme();
  const rootNavigation = useRootNavigation();
  const { resumenActivo } = useActiveInfant();

  return (
    <InicioStack.Navigator
      initialRouteName="Resumen"
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <InicioStack.Screen name="Resumen">
        {({ navigation }) => (
          <ResumenScreen
            onCambiarInfante={() => rootNavigation.navigate('ElegirInfante')}
            onVerPerfil={() =>
              navigation.navigate('ConsultarPerfil', {
                idInfante: resumenActivo?.infante.idInfante,
              })
            }
            onIrACrecimiento={() =>
              tabNavigation.navigate('Crecimiento', { screen: 'Crecimiento' })
            }
            onIrAVacunas={() =>
              tabNavigation.navigate('Vacunas', { screen: 'Vacunacion' })
            }
            onIrAHitos={() => tabNavigation.navigate('Hitos', { screen: 'Hitos' })}
            onIrAReportes={() =>
              tabNavigation.navigate('Mas', {
                screen: 'ReportePdf',
                initial: false,
              })
            }
          />
        )}
      </InicioStack.Screen>

      <InicioStack.Screen name="ConsultarPerfil">
        {({ navigation, route }) => (
          <ConsultarPerfilScreen
            idInfante={route.params?.idInfante}
            onBack={() => navigation.goBack()}
            onEditar={(idInfante) =>
              navigation.navigate('EditarPerfil', { idInfante })
            }
            onCambiarInfante={() => rootNavigation.navigate('ElegirInfante')}
          />
        )}
      </InicioStack.Screen>

      <InicioStack.Screen name="EditarPerfil">
        {({ navigation, route }) => (
          <EditarPerfilScreen
            idInfante={route.params?.idInfante}
            onBack={() => navigation.goBack()}
            onCancelar={() => navigation.goBack()}
            onGuardado={() => navigation.goBack()}
            onEliminado={(siguienteActivo) => {
              if (!siguienteActivo) {
                rootNavigation.reset({
                  index: 0,
                  routes: [{ name: 'ElegirInfante' }],
                });
                return;
              }
              navigation.popToTop();
            }}
          />
        )}
      </InicioStack.Screen>
    </InicioStack.Navigator>
  );
}

function CrecimientoStackNavigator() {
  const { colors } = useAdsTheme();
  const rootNavigation = useRootNavigation();

  return (
    <CrecimientoStack.Navigator
      initialRouteName="Crecimiento"
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <CrecimientoStack.Screen name="Crecimiento">
        {({ navigation, route }) => (
          <CrecimientoScreen
            initialTab={route.params?.initialTab}
            onNuevaMedicion={() => navigation.navigate('NuevaMedicion')}
            onVerDetalle={(medicion) =>
              navigation.navigate('DetalleMedicion', {
                idMedicion: medicion.idMedicion,
                medicion,
              })
            }
            onEditarMedicion={(medicion) =>
              navigation.navigate('EditarMedicion', {
                idMedicion: medicion.idMedicion,
                medicion,
              })
            }
            onIrAPerfiles={() => rootNavigation.navigate('ElegirInfante')}
          />
        )}
      </CrecimientoStack.Screen>

      <CrecimientoStack.Screen name="NuevaMedicion">
        {({ navigation, route }) => (
          <NuevaMedicionScreen
            fechaInicial={route.params?.fechaInicial}
            onBack={() => navigation.goBack()}
            onCancelar={() => navigation.goBack()}
            onGuardado={() => navigation.goBack()}
            onIrAEditarExistente={(medicion) =>
              navigation.replace('EditarMedicion', {
                idMedicion: medicion.idMedicion,
                medicion,
              })
            }
          />
        )}
      </CrecimientoStack.Screen>

      <CrecimientoStack.Screen name="DetalleMedicion">
        {({ navigation, route }) => (
          <DetalleMedicionScreen
            idMedicion={route.params?.idMedicion}
            medicion={route.params?.medicion}
            onBack={() => navigation.goBack()}
            onEditar={(medicion) =>
              navigation.navigate('EditarMedicion', {
                idMedicion: medicion.idMedicion,
                medicion,
              })
            }
            onEliminado={() => navigation.goBack()}
          />
        )}
      </CrecimientoStack.Screen>

      <CrecimientoStack.Screen name="EditarMedicion">
        {({ navigation, route }) => (
          <EditarMedicionScreen
            idMedicion={route.params?.idMedicion}
            medicion={route.params?.medicion}
            onBack={() => navigation.goBack()}
            onCancelar={() => navigation.goBack()}
            onGuardado={() => navigation.goBack()}
            onEliminado={() => navigation.popToTop()}
            onIrAEditarOtra={(medicion) =>
              navigation.replace('EditarMedicion', {
                idMedicion: medicion.idMedicion,
                medicion,
              })
            }
          />
        )}
      </CrecimientoStack.Screen>
    </CrecimientoStack.Navigator>
  );
}

function VacunasStackNavigator() {
  const { colors } = useAdsTheme();
  const rootNavigation = useRootNavigation();

  return (
    <VacunasStack.Navigator
      initialRouteName="Vacunacion"
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <VacunasStack.Screen name="Vacunacion">
        {({ navigation }) => (
          <VacunacionScreen
            onRegistrarVacuna={(vacuna) =>
              navigation.navigate('RegistrarVacuna', {
                idRegistroVacuna: vacuna.idRegistroVacuna,
                vacunaInicial: vacuna,
              })
            }
            onVerDetalle={(vacuna) =>
              navigation.navigate('DetalleVacuna', {
                idRegistroVacuna: vacuna.idRegistroVacuna,
                vacunaInicial: vacuna,
              })
            }
            onCambiarInfante={() => rootNavigation.navigate('ElegirInfante')}
          />
        )}
      </VacunasStack.Screen>

      <VacunasStack.Screen name="RegistrarVacuna">
        {({ navigation, route }) => (
          <RegistrarVacunaScreen
            idRegistroVacuna={route.params.idRegistroVacuna}
            vacunaInicial={route.params.vacunaInicial}
            onBack={() => navigation.goBack()}
            onCancelar={() => navigation.goBack()}
            onGuardado={() => navigation.goBack()}
          />
        )}
      </VacunasStack.Screen>

      <VacunasStack.Screen name="DetalleVacuna">
        {({ navigation, route }) => (
          <DetalleVacunaScreen
            idRegistroVacuna={route.params.idRegistroVacuna}
            vacunaInicial={route.params.vacunaInicial}
            onBack={() => navigation.goBack()}
            onRegistrar={(vacuna) =>
              navigation.navigate('RegistrarVacuna', {
                idRegistroVacuna: vacuna.idRegistroVacuna,
                vacunaInicial: vacuna,
              })
            }
            onCorregir={(vacuna) =>
              navigation.navigate('CorregirVacuna', {
                idRegistroVacuna: vacuna.idRegistroVacuna,
                vacunaInicial: vacuna,
              })
            }
          />
        )}
      </VacunasStack.Screen>

      <VacunasStack.Screen name="CorregirVacuna">
        {({ navigation, route }) => (
          <CorregirVacunaScreen
            idRegistroVacuna={route.params.idRegistroVacuna}
            vacunaInicial={route.params.vacunaInicial}
            onBack={() => navigation.goBack()}
            onCancelar={() => navigation.goBack()}
            onGuardado={() => navigation.goBack()}
            onEliminado={() => navigation.popToTop()}
          />
        )}
      </VacunasStack.Screen>
    </VacunasStack.Navigator>
  );
}

function HitosStackNavigator() {
  const { colors } = useAdsTheme();
  const rootNavigation = useRootNavigation();

  return (
    <HitosStack.Navigator
      initialRouteName="Hitos"
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <HitosStack.Screen name="Hitos">
        {({ navigation }) => (
          <HitosScreen
            onRegistrarHito={(hito) =>
              navigation.navigate('RegistrarHito', {
                idRegistroHito: hito.idRegistroHito,
                hitoInicial: hito,
              })
            }
            onVerDetalle={(hito) =>
              navigation.navigate('DetalleHito', {
                idRegistroHito: hito.idRegistroHito,
                hitoInicial: hito,
              })
            }
            onCambiarInfante={() => rootNavigation.navigate('ElegirInfante')}
          />
        )}
      </HitosStack.Screen>

      <HitosStack.Screen name="RegistrarHito">
        {({ navigation, route }) => (
          <RegistrarHitoScreen
            idRegistroHito={route.params.idRegistroHito}
            hitoInicial={route.params.hitoInicial}
            onBack={() => navigation.goBack()}
            onCancelar={() => navigation.goBack()}
            onGuardado={() => navigation.goBack()}
          />
        )}
      </HitosStack.Screen>

      <HitosStack.Screen name="DetalleHito">
        {({ navigation, route }) => (
          <DetalleHitoScreen
            idRegistroHito={route.params.idRegistroHito}
            hitoInicial={route.params.hitoInicial}
            onBack={() => navigation.goBack()}
            onRegistrar={(hito) =>
              navigation.navigate('RegistrarHito', {
                idRegistroHito: hito.idRegistroHito,
                hitoInicial: hito,
              })
            }
            onCorregir={(hito) =>
              navigation.navigate('CorregirHito', {
                idRegistroHito: hito.idRegistroHito,
                hitoInicial: hito,
              })
            }
          />
        )}
      </HitosStack.Screen>

      <HitosStack.Screen name="CorregirHito">
        {({ navigation, route }) => (
          <CorregirHitoScreen
            idRegistroHito={route.params.idRegistroHito}
            hitoInicial={route.params.hitoInicial}
            onBack={() => navigation.goBack()}
            onCancelar={() => navigation.goBack()}
            onGuardado={() => navigation.goBack()}
            onDesmarcado={() => navigation.popToTop()}
          />
        )}
      </HitosStack.Screen>
    </HitosStack.Navigator>
  );
}

function MasStackNavigator() {
  const { colors } = useAdsTheme();
  const rootNavigation = useRootNavigation();
  const { resumenActivo, perfiles } = useActiveInfant();

  return (
    <MasStack.Navigator
      initialRouteName="Mas"
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <MasStack.Screen name="Mas">
        {({ navigation }) => (
          <MasScreen
            onOpenPerfil={() => {
              if (resumenActivo) {
                navigation.navigate('ConsultarPerfil', {
                  idInfante: resumenActivo.infante.idInfante,
                });
              } else {
                rootNavigation.navigate('ElegirInfante');
              }
            }}
            onOpenReportePdf={() => navigation.navigate('ReportePdf')}
            onOpenRespaldo={() => navigation.navigate('Respaldo')}
            onOpenApariencia={() => navigation.navigate('Apariencia')}
          />
        )}
      </MasStack.Screen>

      <MasStack.Screen name="ConsultarPerfil">
        {({ navigation, route }) => (
          <ConsultarPerfilScreen
            idInfante={route.params?.idInfante}
            onBack={() => navigation.goBack()}
            onEditar={(idInfante) =>
              navigation.navigate('EditarPerfil', { idInfante })
            }
            onCambiarInfante={() => rootNavigation.navigate('ElegirInfante')}
          />
        )}
      </MasStack.Screen>

      <MasStack.Screen name="EditarPerfil">
        {({ navigation, route }) => (
          <EditarPerfilScreen
            idInfante={route.params?.idInfante}
            onBack={() => navigation.goBack()}
            onCancelar={() => navigation.goBack()}
            onGuardado={() => navigation.goBack()}
            onEliminado={(siguienteActivo) => {
              if (!siguienteActivo) {
                rootNavigation.reset({
                  index: 0,
                  routes: [{ name: 'ElegirInfante' }],
                });
                return;
              }
              navigation.popToTop();
            }}
          />
        )}
      </MasStack.Screen>

      <MasStack.Screen name="ReportePdf">
        {({ navigation }) => (
          <ReportePdfScreen
            onBack={() => navigation.goBack()}
            onGenerado={(resultado) =>
              navigation.navigate('VistaPreviaPdf', { resultado })
            }
          />
        )}
      </MasStack.Screen>

      <MasStack.Screen name="VistaPreviaPdf">
        {({ navigation, route }) => (
          <VistaPreviaPdfScreen
            resultado={route.params.resultado}
            onBack={() => navigation.goBack()}
            onNuevoReporte={() => navigation.goBack()}
          />
        )}
      </MasStack.Screen>

      <MasStack.Screen name="Respaldo">
        {({ navigation }) => (
          <RespaldoScreen
            onBack={() => navigation.goBack()}
            onCrearRespaldo={() => navigation.navigate('CrearRespaldo')}
            onRestaurarRespaldo={() => navigation.navigate('RestaurarRespaldo')}
          />
        )}
      </MasStack.Screen>

      <MasStack.Screen name="CrearRespaldo">
        {({ navigation }) => (
          <CrearRespaldoScreen
            onBack={() => navigation.goBack()}
            onFinalizado={() => navigation.goBack()}
          />
        )}
      </MasStack.Screen>

      <MasStack.Screen name="RestaurarRespaldo">
        {({ navigation }) => (
          <RestaurarRespaldoScreen
            onBack={() => navigation.goBack()}
            onRestaurado={() => {
              if (perfiles.length === 0) {
                rootNavigation.reset({
                  index: 0,
                  routes: [{ name: 'ElegirInfante' }],
                });
                return;
              }
              navigation.popToTop();
            }}
          />
        )}
      </MasStack.Screen>

      <MasStack.Screen name="Apariencia">
        {({ navigation }) => (
          <AparienciaScreen onBack={() => navigation.goBack()} />
        )}
      </MasStack.Screen>
    </MasStack.Navigator>
  );
}

function MainTabsNavigator({
  navigation: rootNavigation,
}: NativeStackScreenProps<RootStackParamList, 'MainTabs'>) {
  const { colors } = useAdsTheme();
  const insets = useSafeAreaInsets();

  return (
    <RootNavigationContext.Provider value={rootNavigation}>
      <Tab.Navigator
        initialRouteName="Inicio"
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
        <Tab.Screen
          name="Inicio"
          component={InicioStackNavigator}
          options={{ title: 'Inicio' }}
        />
        <Tab.Screen
          name="Crecimiento"
          component={CrecimientoStackNavigator}
          options={{ title: 'Crecim.' }}
        />
        <Tab.Screen
          name="Vacunas"
          component={VacunasStackNavigator}
          options={{ title: 'Vacunas' }}
        />
        <Tab.Screen
          name="Hitos"
          component={HitosStackNavigator}
          options={{ title: 'Hitos' }}
        />
        <Tab.Screen
          name="Mas"
          component={MasStackNavigator}
          options={{ title: 'Más' }}
        />
      </Tab.Navigator>
    </RootNavigationContext.Provider>
  );
}

export function AppNavigator() {
  const { colors } = useAdsTheme();
  const { cargando, perfiles, resumenActivo, cuidadorPrincipal } = useActiveInfant();

  if (cargando) {
    return (
      <View style={[styles.loadingRoot, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[AdsTypography.body, { color: colors.muted, textAlign: 'center' }]}>
          Cargando expedientes locales...
        </Text>
      </View>
    );
  }

  const tienePerfiles = perfiles.length > 0 && Boolean(resumenActivo);

  return (
    <RootStack.Navigator
      initialRouteName={tienePerfiles ? 'MainTabs' : 'ElegirInfante'}
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <RootStack.Screen name="ElegirInfante">
        {({ navigation }) => (
          <ElegirInfanteScreen
            onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
            onSeleccionarInfante={() =>
              navigation.reset({
                index: 0,
                routes: [{ name: 'MainTabs' }],
              })
            }
            onCrearPrimerPerfil={() => navigation.navigate('CrearPerfilCuidador')}
            onAgregarOtroInfante={() => {
              if (cuidadorPrincipal) {
                navigation.navigate('CrearPerfilInfante', {
                  idCuidadorExistente: cuidadorPrincipal.idCuidador,
                });
              } else {
                navigation.navigate('CrearPerfilCuidador');
              }
            }}
          />
        )}
      </RootStack.Screen>

      <RootStack.Screen name="CrearPerfilCuidador">
        {({ navigation, route }) => (
          <CrearPerfilCuidadorScreen
            initialValues={route.params?.initialValues}
            onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
            onCancelar={navigation.canGoBack() ? () => navigation.goBack() : undefined}
            onContinuar={(cuidadorDraft) =>
              navigation.navigate('CrearPerfilInfante', { cuidadorDraft })
            }
          />
        )}
      </RootStack.Screen>

      <RootStack.Screen name="CrearPerfilInfante">
        {({ navigation, route }) => (
          <CrearPerfilInfanteScreen
            cuidadorDraft={route.params?.cuidadorDraft}
            idCuidadorExistente={route.params?.idCuidadorExistente}
            onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
            onCancelar={navigation.canGoBack() ? () => navigation.goBack() : undefined}
            onGuardado={() =>
              navigation.reset({
                index: 0,
                routes: [{ name: 'MainTabs' }],
              })
            }
          />
        )}
      </RootStack.Screen>

      <RootStack.Screen name="MainTabs" component={MainTabsNavigator} />
    </RootStack.Navigator>
  );
}

const styles = StyleSheet.create({
  loadingRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: AdsSpacing.xl,
    gap: AdsSpacing.md,
  },
});
