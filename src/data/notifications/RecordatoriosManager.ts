/**
 * Gestor de notificaciones locales para recordatorios de vacunación (CU-04).
 * Utiliza exclusivamente programación local compatible con Expo Go (sin tokens push remotos).
 */

import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export type AnticipacionDias = 0 | 3 | 7;

export interface RecordatorioGuardadoInfante {
  habilitado: boolean;
  diasAntes: AnticipacionDias;
  notificationId: string | null;
  idRegistroVacuna: number | null;
  fechaProgramadaIso: string | null;
}

export interface ConfiguracionRecordatorios {
  porInfante: Record<string, RecordatorioGuardadoInfante>;
}

const STORAGE_KEY = 'ads_vacuna_recordatorios_v1';
const ANDROID_CHANNEL_ID = 'vacunas-recordatorios';

let handlerInicializado = false;

function asegurarHandler(): void {
  if (handlerInicializado) {
    return;
  }
  handlerInicializado = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // En entornos de prueba unitaria sin bridge nativo no bloqueamos el flujo.
  }
}

async function asegurarCanalAndroid(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  try {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: 'Recordatorios de vacunación',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: 'default',
    });
  } catch {
    // Ignorar en entornos sin soporte de canales.
  }
}

export const recordatoriosManager = {
  async solicitarPermisoLocal(): Promise<boolean> {
    asegurarHandler();
    const actual = await Notifications.getPermissionsAsync();
    if (actual.status === 'granted') {
      return true;
    }
    const solicitado = await Notifications.requestPermissionsAsync();
    return solicitado.status === 'granted';
  },

  async tienePermisoLocal(): Promise<boolean> {
    try {
      const actual = await Notifications.getPermissionsAsync();
      return actual.status === 'granted';
    } catch {
      return false;
    }
  },

  async programarRecordatorioFecha(params: {
    title: string;
    body: string;
    triggerDate: Date;
    data?: Record<string, unknown>;
  }): Promise<string> {
    asegurarHandler();
    await asegurarCanalAndroid();

    return Notifications.scheduleNotificationAsync({
      content: {
        title: params.title,
        body: params.body,
        sound: 'default',
        data: params.data ?? {},
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: params.triggerDate,
        ...(Platform.OS === 'android' ? { channelId: ANDROID_CHANNEL_ID } : {}),
      },
    });
  },

  async cancelarNotificacion(notificationId: string | null | undefined): Promise<void> {
    if (!notificationId) {
      return;
    }
    try {
      await Notifications.cancelScheduledNotificationAsync(notificationId);
    } catch {
      // La notificación pudo haber expirado o sido cancelada manualmente.
    }
  },

  async leerConfiguracion(): Promise<ConfiguracionRecordatorios> {
    try {
      const raw = await SecureStore.getItemAsync(STORAGE_KEY);
      if (!raw) {
        return { porInfante: {} };
      }
      const parsed = JSON.parse(raw) as Partial<ConfiguracionRecordatorios>;
      return {
        porInfante: parsed.porInfante && typeof parsed.porInfante === 'object' ? parsed.porInfante : {},
      };
    } catch {
      return { porInfante: {} };
    }
  },

  async guardarConfiguracion(config: ConfiguracionRecordatorios): Promise<void> {
    await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(config));
  },

  async obtenerPorInfante(idInfante: number): Promise<RecordatorioGuardadoInfante> {
    const config = await this.leerConfiguracion();
    const registro = config.porInfante[String(idInfante)];
    return (
      registro ?? {
        habilitado: false,
        diasAntes: 3,
        notificationId: null,
        idRegistroVacuna: null,
        fechaProgramadaIso: null,
      }
    );
  },

  async guardarPorInfante(
    idInfante: number,
    registro: RecordatorioGuardadoInfante
  ): Promise<void> {
    const config = await this.leerConfiguracion();
    config.porInfante[String(idInfante)] = registro;
    await this.guardarConfiguracion(config);
  },
};
