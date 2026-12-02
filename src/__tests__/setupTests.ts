import { webcrypto } from 'node:crypto';

// Asegura crypto.getRandomValues en el entorno Node para @noble/ciphers y @noble/hashes
if (typeof globalThis.crypto === 'undefined' || typeof globalThis.crypto.getRandomValues !== 'function') {
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
  });
}

// Evita cargar NativeModules de react-native al importar react-native-get-random-values en Jest
jest.mock('react-native-get-random-values', () => ({}));

jest.mock('react-native', () => ({
  Platform: {
    OS: 'android',
    select: (obj: Record<string, unknown>) => obj.android ?? obj.default,
  },
}));

// Mock base de expo-notifications compatible con pruebas unitarias e integración
jest.mock('expo-notifications', () => {
  let nextNotifSeq = 1;
  return {
    SchedulableTriggerInputTypes: {
      DATE: 'date',
      CALENDAR: 'calendar',
      TIME_INTERVAL: 'timeInterval',
      DAILY: 'daily',
      WEEKLY: 'weekly',
      MONTHLY: 'monthly',
      YEARLY: 'yearly',
    },
    AndroidImportance: {
      DEFAULT: 3,
      HIGH: 4,
    },
    setNotificationHandler: jest.fn(),
    setNotificationChannelAsync: jest.fn(async () => null),
    getPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
    requestPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
    scheduleNotificationAsync: jest.fn(async () => `notif-${nextNotifSeq++}`),
    cancelScheduledNotificationAsync: jest.fn(async () => undefined),
    getAllScheduledNotificationsAsync: jest.fn(async () => []),
  };
});
