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

    it('en llamadas concurrentes en frío genera y almacena una única llave maestra de 32 bytes sin race condition', async () => {
      const getImpl = SecureStore.getItemAsync as jest.Mock;
      const setImpl = SecureStore.setItemAsync as jest.Mock;

      getImpl.mockImplementationOnce(async (key: string) => {
        await new Promise((resolve) => setTimeout(resolve, 15));
        return storeMemoria.get(key) ?? null;
      });
      setImpl.mockImplementationOnce(async (key: string, value: string) => {
        await new Promise((resolve) => setTimeout(resolve, 10));
        storeMemoria.set(key, value);
      });

      const manager = new CifradoManager();
      const [c1, c2, c3] = await Promise.all([
        manager.cifrarTexto('Dato concurrente 1'),
        manager.cifrarTexto('Dato concurrente 2'),
        manager.cifrarTexto('Dato concurrente 3'),
      ]);

      expect(SecureStore.getItemAsync).toHaveBeenCalledTimes(1);
      expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);

      const llaveGuardada = storeMemoria.get('ads_pediatrico_aes256_master_key_v1');
      expect(llaveGuardada).toBeDefined();
      expect(llaveGuardada).toHaveLength(64);

      const instanciaNueva = new CifradoManager();
      await expect(instanciaNueva.descifrarTexto(c1)).resolves.toBe('Dato concurrente 1');
      await expect(instanciaNueva.descifrarTexto(c2)).resolves.toBe('Dato concurrente 2');
      await expect(instanciaNueva.descifrarTexto(c3)).resolves.toBe('Dato concurrente 3');
    });

    it('rechaza una llave maestra persistida con longitud distinta a 32 bytes y permite reintentar luego', async () => {
      storeMemoria.set('ads_pediatrico_aes256_master_key_v1', 'aabbcc');
      const manager = new CifradoManager();

      await expect(manager.cifrarTexto('Dato')).rejects.toThrow(
        'La llave maestra almacenada tiene una longitud inválida.'
      );

      // Al corregirse el almacenamiento, llaveEnCurso no queda bloqueada y permite continuar
      storeMemoria.delete('ads_pediatrico_aes256_master_key_v1');
      const cifrado = await manager.cifrarTexto('Recuperado');
      await expect(manager.descifrarTexto(cifrado)).resolves.toBe('Recuperado');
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

    it('lanza error amigable E07 ante sal hex corrupta, nonce != 12 bytes o ciphertext malformado', () => {
      const manager = new CifradoManager();
      const paqueteBase = JSON.parse(
        manager.cifrarConContrasena('{"secreto":1}', 'ClaveSegura2026!')
      );
      const mensajeEsperado = 'Contraseña incorrecta o archivo de respaldo alterado.';

      // Sal con caracteres hex inválidos
      expect(() =>
        manager.descifrarConContrasena(
          JSON.stringify({ ...paqueteBase, sal: 'zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz' }),
          'ClaveSegura2026!'
        )
      ).toThrow(mensajeEsperado);

      // Sal con longitud != 16 bytes
      expect(() =>
        manager.descifrarConContrasena(
          JSON.stringify({ ...paqueteBase, sal: '00112233' }),
          'ClaveSegura2026!'
        )
      ).toThrow(mensajeEsperado);

      // Nonce con longitud != 12 bytes (8 bytes y 16 bytes)
      expect(() =>
        manager.descifrarConContrasena(
          JSON.stringify({ ...paqueteBase, nonce: '0011223344556677' }),
          'ClaveSegura2026!'
        )
      ).toThrow(mensajeEsperado);
      expect(() =>
        manager.descifrarConContrasena(
          JSON.stringify({ ...paqueteBase, nonce: '00'.repeat(16) }),
          'ClaveSegura2026!'
        )
      ).toThrow(mensajeEsperado);

      // Ciphertext no hexadecimal o truncado
      expect(() =>
        manager.descifrarConContrasena(
          JSON.stringify({ ...paqueteBase, datos: 'no-hex-!!' }),
          'ClaveSegura2026!'
        )
      ).toThrow(mensajeEsperado);
      expect(() =>
        manager.descifrarConContrasena(
          JSON.stringify({ ...paqueteBase, datos: '0011' }),
          'ClaveSegura2026!'
        )
      ).toThrow(mensajeEsperado);
    });
  });
});
