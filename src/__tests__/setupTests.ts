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
