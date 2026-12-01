/**
 * Capa 4: GestorArchivos.
 * Centraliza operaciones de lectura, escritura, vista previa del sistema,
 * selección de archivos y hoja para compartir mediante expo-file-system,
 * expo-sharing y expo-document-picker.
 */

import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export interface ArchivoLocalInfo {
  uri: string;
  nombre: string;
  tamanoBytes: number;
}

export interface ArchivoSeleccionado {
  uri: string;
  nombre: string;
  tamanoBytes: number | null;
  mimeType: string | null;
}

export interface OpcionesCompartirArchivo {
  mimeType?: string;
  dialogTitle?: string;
  uti?: string;
}

export interface OpcionesSeleccionarArchivo {
  extensionesPermitidas?: string[];
  mimeTypes?: string[];
}

export function formatearTamanoArchivo(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function sanitizarNombreArchivo(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
}

export class GestorArchivos {
  private asegurarDirectorio(base: Directory, subdirectorio?: string): Directory {
    const dir = subdirectorio ? new Directory(base, subdirectorio) : base;
    if (!dir.exists) {
      dir.create({ intermediates: true, idempotent: true });
    }
    return dir;
  }

  public async guardarTextoEnDocumentos(
    nombreArchivo: string,
    contenido: string,
    subdirectorio?: string
  ): Promise<ArchivoLocalInfo> {
    const dir = this.asegurarDirectorio(Paths.document, subdirectorio);
    const destino = new File(dir, nombreArchivo);
    destino.create({ intermediates: true, overwrite: true });
    await destino.write(contenido, { encoding: 'utf8' });

    return {
      uri: destino.uri,
      nombre: destino.name || nombreArchivo,
      tamanoBytes: destino.size ?? contenido.length,
    };
  }

  public async guardarTextoEnCache(
    nombreArchivo: string,
    contenido: string,
    subdirectorio?: string
  ): Promise<ArchivoLocalInfo> {
    const dir = this.asegurarDirectorio(Paths.cache, subdirectorio);
    const destino = new File(dir, nombreArchivo);
    destino.create({ intermediates: true, overwrite: true });
    await destino.write(contenido, { encoding: 'utf8' });

    return {
      uri: destino.uri,
      nombre: destino.name || nombreArchivo,
      tamanoBytes: destino.size ?? contenido.length,
    };
  }

  public async guardarBase64EnDocumentos(
    nombreArchivo: string,
    contenidoBase64: string,
    subdirectorio?: string
  ): Promise<ArchivoLocalInfo> {
    const dir = this.asegurarDirectorio(Paths.document, subdirectorio);
    const destino = new File(dir, nombreArchivo);
    destino.create({ intermediates: true, overwrite: true });
    await destino.write(contenidoBase64, { encoding: 'base64' });
    const estimado = Math.floor((contenidoBase64.replace(/=+$/, '').length * 3) / 4);

    return {
      uri: destino.uri,
      nombre: destino.name || nombreArchivo,
      tamanoBytes: destino.size && destino.size > 0 ? destino.size : estimado,
    };
  }

  public async guardarBase64EnCache(
    nombreArchivo: string,
    contenidoBase64: string,
    subdirectorio?: string
  ): Promise<ArchivoLocalInfo> {
    const dir = this.asegurarDirectorio(Paths.cache, subdirectorio);
    const destino = new File(dir, nombreArchivo);
    destino.create({ intermediates: true, overwrite: true });
    await destino.write(contenidoBase64, { encoding: 'base64' });
    const estimado = Math.floor((contenidoBase64.replace(/=+$/, '').length * 3) / 4);

    return {
      uri: destino.uri,
      nombre: destino.name || nombreArchivo,
      tamanoBytes: destino.size && destino.size > 0 ? destino.size : estimado,
    };
  }

  public async copiarADocumentos(
    uriOrigen: string,
    nombreDestino: string,
    subdirectorio?: string
  ): Promise<ArchivoLocalInfo> {
    const dir = this.asegurarDirectorio(Paths.document, subdirectorio);
    const origen = new File(uriOrigen);
    if (!origen.exists) {
      throw new Error('El archivo de origen no existe en el almacenamiento temporal.');
    }

    const destino = new File(dir, nombreDestino);
    await origen.copy(destino, { overwrite: true });

    return {
      uri: destino.uri,
      nombre: destino.name || nombreDestino,
      tamanoBytes: destino.size ?? 0,
    };
  }

  public async leerTexto(uri: string): Promise<string> {
    const archivo = new File(uri);
    if (!archivo.exists) {
      throw new Error('No se encontró el archivo seleccionado en el dispositivo.');
    }
    return archivo.text();
  }

  public async leerBase64(uri: string): Promise<string> {
    const archivo = new File(uri);
    if (!archivo.exists) {
      throw new Error('No se encontró el archivo especificado.');
    }
    return archivo.base64();
  }

  public eliminarSiExiste(uri: string): void {
    try {
      const archivo = new File(uri);
      if (archivo.exists) {
        archivo.delete();
      }
    } catch {
      // Ignorar errores al limpiar temporales en caché
    }
  }

  public limpiarDirectorioCache(subdirectorio: string): void {
    try {
      const dir = new Directory(Paths.cache, subdirectorio);
      if (!dir.exists || typeof dir.list !== 'function') {
        return;
      }
      for (const entrada of dir.list()) {
        try {
          if (entrada instanceof File && entrada.exists) {
            entrada.delete();
          }
        } catch {
          // Ignorar errores individuales de limpieza en caché
        }
      }
    } catch {
      // Ignorar errores al limpiar directorio temporal de caché
    }
  }

  public obtenerInfoArchivo(uri: string): {
    existe: boolean;
    tamanoBytes: number;
    nombre: string;
  } {
    try {
      const archivo = new File(uri);
      return {
        existe: archivo.exists,
        tamanoBytes: archivo.exists ? archivo.size : 0,
        nombre: archivo.name,
      };
    } catch {
      return { existe: false, tamanoBytes: 0, nombre: '' };
    }
  }

  public async compartirArchivo(
    uri: string,
    opciones: OpcionesCompartirArchivo = {}
  ): Promise<void> {
    const disponible = await Sharing.isAvailableAsync();
    if (!disponible) {
      throw new Error('La función de compartir archivos no está disponible en este dispositivo.');
    }
    await Sharing.shareAsync(uri, {
      mimeType: opciones.mimeType,
      dialogTitle: opciones.dialogTitle,
      UTI: opciones.uti,
    });
  }

  public async abrirVistaPreviaSistema(
    uri: string,
    opciones: { title?: string; mimeType?: string } = {}
  ): Promise<boolean> {
    try {
      const archivo = new File(uri);
      if (!archivo.exists) {
        return false;
      }
      const puedePrevisualizar = await archivo.canPreview({
        mimeType: opciones.mimeType,
      });
      if (!puedePrevisualizar) {
        return false;
      }
      await archivo.preview({
        title: opciones.title,
        mimeType: opciones.mimeType,
      });
      return true;
    } catch {
      return false;
    }
  }

  public async seleccionarArchivo(
    opciones: OpcionesSeleccionarArchivo = {}
  ): Promise<ArchivoSeleccionado | null> {
    const resultado = await DocumentPicker.getDocumentAsync({
      type: opciones.mimeTypes ?? ['*/*'],
      copyToCacheDirectory: true,
      multiple: false,
    });

    if (resultado.canceled || !resultado.assets || resultado.assets.length === 0) {
      return null;
    }

    const asset = resultado.assets[0];
    const nombre = asset.name || 'archivo';

    if (opciones.extensionesPermitidas && opciones.extensionesPermitidas.length > 0) {
      const lower = nombre.toLowerCase();
      const coincide = opciones.extensionesPermitidas.some((ext) =>
        lower.endsWith(ext.toLowerCase())
      );
      if (!coincide) {
        const listaExt = opciones.extensionesPermitidas.join(', ');
        throw new Error(
          `El archivo "${nombre}" no tiene una extensión compatible (${listaExt}).`
        );
      }
    }

    return {
      uri: asset.uri,
      nombre,
      tamanoBytes: asset.size ?? null,
      mimeType: asset.mimeType ?? null,
    };
  }
}

export const gestorArchivos = new GestorArchivos();
