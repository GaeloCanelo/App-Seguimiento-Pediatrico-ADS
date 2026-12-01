const storeMemoria = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  isAvailableAsync: jest.fn(async () => true),
  getItemAsync: jest.fn(async (key: string) => storeMemoria.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    storeMemoria.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    storeMemoria.delete(key);
  }),
}));

import * as SecureStore from 'expo-secure-store';
import { CifradoManager } from '../data/security/CifradoManager';

describe('CifradoManager (AES-256-GCM + PBKDF2-SHA256)', () => {
  beforeEach(() => {
    storeMemoria.clear();
    jest.clearAllMocks();
  });

  describe('cifrado de campos con llave maestra en SecureStore', () => {
    it('genera llave maestra de 256 bits en SecureStore y cifra/descifra texto correctamente', async () => {
      const manager = new CifradoManager();
      const textoOriginal = 'Sofía Martínez López · Alergia: penicilina (ñáéíóú)';

      const cifrado1 = await manager.cifrarTexto(textoOriginal);
      const cifrado2 = await manager.cifrarTexto(textoOriginal);

      expect(cifrado1.startsWith('enc:v1:')).toBe(true);
      expect(cifrado2.startsWith('enc:v1:')).toBe(true);
      expect(cifrado1).not.toBe(cifrado2); // Nonce aleatorio distinto por operación

      expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);
      const llaveGuardada = storeMemoria.get('ads_pediatrico_aes256_master_key_v1');
      expect(llaveGuardada).toBeDefined();
      expect(llaveGuardada).toHaveLength(64); // 32 bytes hex

      await expect(manager.descifrarTexto(cifrado1)).resolves.toBe(textoOriginal);
      await expect(manager.descifrarTexto(cifrado2)).resolves.toBe(textoOriginal);

      // Una nueva instancia debe poder leer usando la misma llave persistida en SecureStore
      const otraInstancia = new CifradoManager();
      await expect(otraInstancia.descifrarTexto(cifrado1)).resolves.toBe(textoOriginal);
    });

    it('devuelve sin modificar cadenas en texto plano que no tienen prefijo enc:v1:', async () => {
      const manager = new CifradoManager();
      await expect(manager.descifrarTexto('Sin cifrado previo')).resolves.toBe(
        'Sin cifrado previo'
      );
    });

    it('lanza error ante un valor cifrado con formato inválido o alterado', async () => {
      const manager = new CifradoManager();
      await expect(manager.descifrarTexto('enc:v1:incompleto')).rejects.toThrow(
        'Formato de dato cifrado inválido.'
      );

      const valido = await manager.cifrarTexto('Dato clínico');
      const partes = valido.split(':');
      const alterado = `${partes[0]}:${partes[1]}:${partes[2]}:${'ff'.repeat(8)}`;
      await expect(manager.descifrarTexto(alterado)).rejects.toThrow();
    });
  });

  describe('cifrarConContrasena / descifrarConContrasena', () => {
    it('cifra y descifra correctamente un paquete JSON con la contraseña correcta', () => {
      const manager = new CifradoManager();
      const payload = JSON.stringify({
        infante: 'Mateo',
        peso: 11.2,
        notas: 'Control sano',
      });

      const paquete = manager.cifrarConContrasena(payload, 'ClaveSegura2026!');
      const parsed = JSON.parse(paquete);

      expect(parsed.formato).toBe('ADS-PEDIATRICO-BACKUP');
      expect(parsed.version).toBe(1);
      expect(parsed.algoritmo).toBe('AES-256-GCM-PBKDF2-SHA256');
      expect(parsed.datos).not.toContain('Mateo');

      const descifrado = manager.descifrarConContrasena(paquete, 'ClaveSegura2026!');
      expect(descifrado).toBe(payload);
    });

    it('rechaza descifrado con contraseña incorrecta', () => {
      const manager = new CifradoManager();
      const paquete = manager.cifrarConContrasena('{"ok":true}', 'MiPassword123');

      expect(() =>
        manager.descifrarConContrasena(paquete, 'PasswordEquivocada')
      ).toThrow('Contraseña incorrecta o archivo de respaldo alterado.');
    });

    it('rechaza archivo corrupto, JSON inválido, formato incompatible o ciphertext alterado', () => {
      const manager = new CifradoManager();

      expect(() => manager.descifrarConContrasena('no-es-json{{{', 'Clave1234')).toThrow(
        'El archivo de respaldo está dañado o no tiene formato válido.'
      );

      expect(() =>
        manager.descifrarConContrasena(
          JSON.stringify({ formato: 'OTRO', sal: '00', nonce: '00', datos: '00' }),
          'Clave1234'
        )
      ).toThrow('El archivo no corresponde a un respaldo compatible.');

      const paqueteValido = JSON.parse(
        manager.cifrarConContrasena('{"secreto":1}', 'Clave1234')
      );
      paqueteValido.datos =
        paqueteValido.datos.slice(0, -2) +
        (paqueteValido.datos.endsWith('aa') ? 'bb' : 'aa');

      expect(() =>
        manager.descifrarConContrasena(JSON.stringify(paqueteValido), 'Clave1234')
      ).toThrow('Contraseña incorrecta o archivo de respaldo alterado.');
    });
  });
});
