/**
 * Capa 4: CifradoManager (RNF-02).
 * Cifra información sensible con AES-256-GCM (@noble/ciphers) usando una llave maestra
 * custodiada en Android Keystore / iOS Keychain (expo-secure-store).
 * También cifra y descifra respaldos portables usando derivación PBKDF2-SHA256.
 */

import 'react-native-get-random-values';
import { gcm } from '@noble/ciphers/aes.js';
import { randomBytes, bytesToHex, hexToBytes } from '@noble/ciphers/utils.js';
import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import * as SecureStore from 'expo-secure-store';

const MASTER_KEY_ALIAS = 'ads_pediatrico_aes256_master_key_v1';
const PREFIX_ENC = 'enc:v1:';
const PBKDF2_ITERATIONS = 100_000;

export interface ICifradoManager {
  cifrarTexto(textoPlano: string): Promise<string>;
  descifrarTexto(valor: string): Promise<string>;
  cifrarConContrasena(contenidoJson: string, password: string): string;
  descifrarConContrasena(paqueteCifrado: string, password: string): string;
}

export class CifradoManager implements ICifradoManager {
  private llaveEnMemoria: Uint8Array | null = null;
  private llaveEnCurso: Promise<Uint8Array> | null = null;

  private async obtenerLlaveMaestra(): Promise<Uint8Array> {
    if (this.llaveEnMemoria) {
      return this.llaveEnMemoria;
    }
    if (this.llaveEnCurso) {
      return this.llaveEnCurso;
    }

    this.llaveEnCurso = (async () => {
      try {
        const existente = await SecureStore.getItemAsync(MASTER_KEY_ALIAS);
        if (existente) {
          const llaveExistente = hexToBytes(existente);
          if (llaveExistente.length !== 32) {
            throw new Error('La llave maestra almacenada tiene una longitud inválida.');
          }
          this.llaveEnMemoria = llaveExistente;
          return llaveExistente;
        }

        const nuevaLlave = randomBytes(32); // 256 bits
        await SecureStore.setItemAsync(MASTER_KEY_ALIAS, bytesToHex(nuevaLlave), {
          keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
        });
        this.llaveEnMemoria = nuevaLlave;
        return nuevaLlave;
      } finally {
        this.llaveEnCurso = null;
      }
    })();

    return this.llaveEnCurso;
  }

  public async cifrarTexto(textoPlano: string): Promise<string> {
    const llave = await this.obtenerLlaveMaestra();
    const nonce = randomBytes(12);
    const cipher = gcm(llave, nonce);
    const datos = new TextEncoder().encode(textoPlano);
    const cifrado = cipher.encrypt(datos);
    return `${PREFIX_ENC}${bytesToHex(nonce)}:${bytesToHex(cifrado)}`;
  }

  public async descifrarTexto(valor: string): Promise<string> {
    if (!valor.startsWith(PREFIX_ENC)) {
      return valor;
    }
    const cuerpo = valor.slice(PREFIX_ENC.length);
    const [nonceHex, cifradoHex] = cuerpo.split(':');
    if (!nonceHex || !cifradoHex) {
      throw new Error('Formato de dato cifrado inválido.');
    }
    const llave = await this.obtenerLlaveMaestra();
    const cipher = gcm(llave, hexToBytes(nonceHex));
    const plano = cipher.decrypt(hexToBytes(cifradoHex));
    return new TextDecoder().decode(plano);
  }

  public cifrarConContrasena(contenidoJson: string, password: string): string {
    const sal = randomBytes(16);
    const nonce = randomBytes(12);
    const llave = pbkdf2(sha256, new TextEncoder().encode(password), sal, {
      c: PBKDF2_ITERATIONS,
      dkLen: 32,
    });
    const cipher = gcm(llave, nonce);
    const cifrado = cipher.encrypt(new TextEncoder().encode(contenidoJson));
    return JSON.stringify({
      formato: 'ADS-PEDIATRICO-BACKUP',
      version: 1,
      algoritmo: 'AES-256-GCM-PBKDF2-SHA256',
      sal: bytesToHex(sal),
      nonce: bytesToHex(nonce),
      datos: bytesToHex(cifrado),
    });
  }

  public descifrarConContrasena(paqueteCifrado: string, password: string): string {
    let parsed: {
      formato?: string;
      version?: number;
      sal?: string;
      nonce?: string;
      datos?: string;
    };
    try {
      parsed = JSON.parse(paqueteCifrado);
    } catch {
      throw new Error('El archivo de respaldo está dañado o no tiene formato válido.');
    }

    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.formato !== 'ADS-PEDIATRICO-BACKUP' ||
      typeof parsed.sal !== 'string' ||
      !parsed.sal ||
      typeof parsed.nonce !== 'string' ||
      !parsed.nonce ||
      typeof parsed.datos !== 'string' ||
      !parsed.datos
    ) {
      throw new Error('El archivo no corresponde a un respaldo compatible.');
    }

    try {
      const sal = hexToBytes(parsed.sal);
      const nonce = hexToBytes(parsed.nonce);
      const datos = hexToBytes(parsed.datos);
      if (sal.length !== 16 || nonce.length !== 12 || datos.length === 0) {
        throw new Error('Metadatos criptográficos inválidos.');
      }

      const llave = pbkdf2(sha256, new TextEncoder().encode(password), sal, {
        c: PBKDF2_ITERATIONS,
        dkLen: 32,
      });
      if (llave.length !== 32) {
        throw new Error('Longitud de llave derivada inválida.');
      }

      const cipher = gcm(llave, nonce);
      const plano = cipher.decrypt(datos);
      return new TextDecoder().decode(plano);
    } catch {
      throw new Error('Contraseña incorrecta o archivo de respaldo alterado.');
    }
  }
}

export const cifradoManager = new CifradoManager();
