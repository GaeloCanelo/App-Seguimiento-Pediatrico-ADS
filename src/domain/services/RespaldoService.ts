/**
 * Capa 3: Servicio de Dominio para el Módulo 4 — Respaldo y Restauración Cifrado (CU-07 / RF-06).
 * Exporta las 7 tablas SQLite en un paquete JSON cifrado con AES-256-GCM + PBKDF2-SHA256 (.adsdb)
 * y restaura de forma atómica dentro de una única transacción ACID con rollback automático.
 */

import * as SQLite from 'expo-sqlite';
import { CatalogoSeeder } from '../../data/database/CatalogoSeeder';
import { DatabaseManager } from '../../data/database/DatabaseManager';
import {
  ArchivoSeleccionado,
  formatearTamanoArchivo,
  gestorArchivos,
  GestorArchivos,
} from '../../data/files/GestorArchivos';
import { cifradoManager, ICifradoManager } from '../../data/security/CifradoManager';
import {
  CategoriaHito,
  Cuidador,
  EstadoHito,
  EstadoVacuna,
  HitoDesarrollo,
  MedicionSomatometrica,
  Parentesco,
  RegistroHito,
  RegistroVacunacion,
  SexoInfante,
  Vacuna,
} from '../models/types';
import { esFechaValidaIso, validacionService } from './ValidacionService';

export const FORMATO_PAQUETE_RESPALDO = 'ADS-PEDIATRICO-RESPALDO-DATOS';
export const EXTENSION_RESPALDO = '.adsdb';
export const EXTENSIONES_RESPALDO_COMPATIBLES = ['.adsdb', '.db'];

export const TABLAS_RESPALDO = [
  'CUIDADOR',
  'INFANTE',
  'MEDICION_SOMATOMETRICA',
  'VACUNA',
  'REGISTRO_VACUNACION',
  'HITO_DESARROLLO',
  'REGISTRO_HITO',
] as const;

export type NombreTablaRespaldo = (typeof TABLAS_RESPALDO)[number];

export interface InfanteRespaldoRow {
  idInfante: number;
  idCuidador: number;
  nombreCompleto: string;
  fechaNacimiento: string;
  sexo: SexoInfante;
  alergias: string | null;
  antecedentesMedicos: string | null;
  activo: number;
}

export interface TablasRespaldoPayload {
  CUIDADOR: Cuidador[];
  INFANTE: InfanteRespaldoRow[];
  MEDICION_SOMATOMETRICA: MedicionSomatometrica[];
  VACUNA: Vacuna[];
  REGISTRO_VACUNACION: RegistroVacunacion[];
  HITO_DESARROLLO: HitoDesarrollo[];
  REGISTRO_HITO: RegistroHito[];
}

export interface ResumenRespaldo {
  cuidadores: number;
  infantes: number;
  mediciones: number;
  vacunas: number;
  registrosVacunacion: number;
  hitos: number;
  registrosHito: number;
}

export interface PaqueteDatosRespaldo {
  formato: typeof FORMATO_PAQUETE_RESPALDO;
  version: number;
  fechaExportacion: string;
  resumen: ResumenRespaldo;
  tablas: TablasRespaldoPayload;
}

export interface ResultadoExportacionRespaldo {
  uri: string;
  nombreArchivo: string;
  tamanoBytes: number;
  tamanoLegible: string;
  fechaExportacion: string;
  resumen: ResumenRespaldo;
}

export interface ResultadoRestauracionRespaldo {
  fechaExportacion: string;
  resumen: ResumenRespaldo;
}

const PARENTESCOS_VALIDOS = new Set<string>(['Madre', 'Padre', 'Tutor']);
const SEXOS_VALIDOS = new Set<string>(['Femenino', 'Masculino']);
const ESTADOS_VACUNA_VALIDOS = new Set<string>(['Aplicada', 'Pendiente']);
const ESTADOS_HITO_VALIDOS = new Set<string>(['Alcanzado', 'Pendiente']);
const CATEGORIAS_HITO_VALIDAS = new Set<string>([
  'Motor grueso',
  'Motor fino',
  'Lenguaje',
  'Social',
]);

function generarMarcaTiempoArchivo(): string {
  const ahora = new Date();
  const y = ahora.getFullYear();
  const m = String(ahora.getMonth() + 1).padStart(2, '0');
  const d = String(ahora.getDate()).padStart(2, '0');
  const hh = String(ahora.getHours()).padStart(2, '0');
  const mm = String(ahora.getMinutes()).padStart(2, '0');
  const ss = String(ahora.getSeconds()).padStart(2, '0');
  return `${y}${m}${d}_${hh}${mm}${ss}`;
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function esEnteroPositivo(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor > 0;
}

function esTextoNoVacio(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.trim().length > 0;
}

function esTextoONulo(valor: unknown): valor is string | null {
  return valor === null || typeof valor === 'string';
}

function validarEstructuraPaquete(raw: unknown): PaqueteDatosRespaldo {
  if (!esObjeto(raw)) {
    throw new Error('El archivo de respaldo está dañado o no tiene la estructura esperada.');
  }
  if (raw.formato !== FORMATO_PAQUETE_RESPALDO || raw.version !== 1) {
    throw new Error('El archivo no corresponde a una versión compatible de respaldo.');
  }
  if (!esObjeto(raw.tablas)) {
    throw new Error('El respaldo no contiene la colección de tablas esperada.');
  }

  const tablasRaw = raw.tablas;
  const keys = Object.keys(tablasRaw);
  const faltantes = TABLAS_RESPALDO.filter(
    (t) => !Object.prototype.hasOwnProperty.call(tablasRaw, t)
  );
  const extras = keys.filter((k) => !(TABLAS_RESPALDO as readonly string[]).includes(k));
  if (faltantes.length > 0 || extras.length > 0 || keys.length !== TABLAS_RESPALDO.length) {
    throw new Error(
      'El archivo de respaldo está incompleto o contiene una estructura de tablas inválida.'
    );
  }

  for (const tabla of TABLAS_RESPALDO) {
    if (!Array.isArray(tablasRaw[tabla])) {
      throw new Error(`La tabla ${tabla} del respaldo está dañada.`);
    }
  }

  const tablas = tablasRaw as unknown as TablasRespaldoPayload;

  const cuidadorIds = new Set<number>();
  for (const c of tablas.CUIDADOR) {
    if (
      !esObjeto(c) ||
      !esEnteroPositivo(c.idCuidador) ||
      cuidadorIds.has(c.idCuidador) ||
      !esTextoNoVacio(c.nombreCompleto) ||
      typeof c.parentesco !== 'string' ||
      !PARENTESCOS_VALIDOS.has(c.parentesco) ||
      !esTextoONulo(c.telefonoContacto === undefined ? null : c.telefonoContacto)
    ) {
      throw new Error('Los datos de cuidadores en el respaldo son inválidos.');
    }
    cuidadorIds.add(c.idCuidador);
  }

  const infanteIds = new Set<number>();
  let infantesActivos = 0;
  for (const inf of tablas.INFANTE) {
    if (
      !esObjeto(inf) ||
      !esEnteroPositivo(inf.idInfante) ||
      infanteIds.has(inf.idInfante) ||
      !esEnteroPositivo(inf.idCuidador) ||
      !cuidadorIds.has(inf.idCuidador) ||
      !esTextoNoVacio(inf.nombreCompleto) ||
      !esTextoNoVacio(inf.fechaNacimiento) ||
      !esFechaValidaIso(inf.fechaNacimiento.trim()) ||
      typeof inf.sexo !== 'string' ||
      !SEXOS_VALIDOS.has(inf.sexo) ||
      !esTextoONulo(inf.alergias === undefined ? null : inf.alergias) ||
      !esTextoONulo(inf.antecedentesMedicos === undefined ? null : inf.antecedentesMedicos) ||
      (inf.activo !== 0 && inf.activo !== 1)
    ) {
      throw new Error('Los datos de infantes en el respaldo son inválidos o inconsistentes.');
    }
    if (inf.activo === 1) {
      infantesActivos++;
    }
    infanteIds.add(inf.idInfante);
  }

  if (infantesActivos > 1) {
    throw new Error('Los datos de infantes en el respaldo contienen más de un perfil activo.');
  }
  if (tablas.INFANTE.length > 0 && infantesActivos === 0) {
    tablas.INFANTE[0].activo = 1;
  }

  const medicionIds = new Set<number>();
  const medicionFechasPorInfante = new Set<string>();
  for (const m of tablas.MEDICION_SOMATOMETRICA) {
    if (
      !esObjeto(m) ||
      !esEnteroPositivo(m.idMedicion) ||
      medicionIds.has(m.idMedicion) ||
      !esEnteroPositivo(m.idInfante) ||
      !infanteIds.has(m.idInfante) ||
      !esTextoNoVacio(m.fechaMedicion) ||
      !esFechaValidaIso(m.fechaMedicion.trim()) ||
      typeof m.pesoKg !== 'number' ||
      !Number.isFinite(m.pesoKg) ||
      m.pesoKg <= 0 ||
      typeof m.tallaCm !== 'number' ||
      !Number.isFinite(m.tallaCm) ||
      m.tallaCm <= 0 ||
      typeof m.perimetroCefalicoCm !== 'number' ||
      !Number.isFinite(m.perimetroCefalicoCm) ||
      m.perimetroCefalicoCm <= 0
    ) {
      throw new Error('Los registros somatométricos del respaldo presentan datos dañados.');
    }
    const claveMedicion = `${m.idInfante}::${m.fechaMedicion.trim()}`;
    if (medicionFechasPorInfante.has(claveMedicion)) {
      throw new Error('Los registros somatométricos del respaldo contienen fechas duplicadas.');
    }
    medicionIds.add(m.idMedicion);
    medicionFechasPorInfante.add(claveMedicion);
  }

  const vacunaIds = new Set<number>();
  for (const v of tablas.VACUNA) {
    if (
      !esObjeto(v) ||
      !esEnteroPositivo(v.idVacuna) ||
      vacunaIds.has(v.idVacuna) ||
      !esTextoNoVacio(v.nombreVacuna) ||
      !esEnteroPositivo(v.numeroDosis) ||
      typeof v.edadRecomendadaMeses !== 'number' ||
      !Number.isInteger(v.edadRecomendadaMeses) ||
      v.edadRecomendadaMeses < 0 ||
      !esTextoNoVacio(v.etapaEtiqueta) ||
      !esTextoONulo(v.descripcion === undefined ? null : v.descripcion)
    ) {
      throw new Error('El catálogo de vacunas del respaldo está dañado.');
    }
    vacunaIds.add(v.idVacuna);
  }

  const registroVacunaIds = new Set<number>();
  const registroVacunaClaves = new Set<string>();
  for (const rv of tablas.REGISTRO_VACUNACION) {
    if (
      !esObjeto(rv) ||
      !esEnteroPositivo(rv.idRegistroVacuna) ||
      registroVacunaIds.has(rv.idRegistroVacuna) ||
      !esEnteroPositivo(rv.idInfante) ||
      !infanteIds.has(rv.idInfante) ||
      !esEnteroPositivo(rv.idVacuna) ||
      !vacunaIds.has(rv.idVacuna) ||
      typeof rv.estado !== 'string' ||
      !ESTADOS_VACUNA_VALIDOS.has(rv.estado) ||
      !esTextoONulo(rv.fechaAplicacion === undefined ? null : rv.fechaAplicacion) ||
      !esTextoONulo(rv.lote === undefined ? null : rv.lote) ||
      !esTextoONulo(rv.lugarAplicacion === undefined ? null : rv.lugarAplicacion) ||
      !esTextoONulo(rv.observaciones === undefined ? null : rv.observaciones) ||
      (rv.estado === 'Pendiente' && rv.fechaAplicacion !== null) ||
      (rv.estado === 'Aplicada' &&
        (!esTextoNoVacio(rv.fechaAplicacion) || !esFechaValidaIso(rv.fechaAplicacion.trim())))
    ) {
      throw new Error('Los registros de vacunación del respaldo son inválidos.');
    }
    const claveRv = `${rv.idInfante}::${rv.idVacuna}`;
    if (registroVacunaClaves.has(claveRv)) {
      throw new Error('Los registros de vacunación del respaldo contienen dosis duplicadas.');
    }
    registroVacunaIds.add(rv.idRegistroVacuna);
    registroVacunaClaves.add(claveRv);
  }

  const hitoIds = new Set<number>();
  for (const h of tablas.HITO_DESARROLLO) {
    if (
      !esObjeto(h) ||
      !esEnteroPositivo(h.idHito) ||
      hitoIds.has(h.idHito) ||
      typeof h.categoria !== 'string' ||
      !CATEGORIAS_HITO_VALIDAS.has(h.categoria) ||
      !esTextoNoVacio(h.rangoEdadEtapa) ||
      !esTextoNoVacio(h.descripcionHabilidad)
    ) {
      throw new Error('El catálogo de hitos del respaldo está dañado.');
    }
    hitoIds.add(h.idHito);
  }

  const registroHitoIds = new Set<number>();
  const registroHitoClaves = new Set<string>();
  for (const rh of tablas.REGISTRO_HITO) {
    if (
      !esObjeto(rh) ||
      !esEnteroPositivo(rh.idRegistroHito) ||
      registroHitoIds.has(rh.idRegistroHito) ||
      !esEnteroPositivo(rh.idInfante) ||
      !infanteIds.has(rh.idInfante) ||
      !esEnteroPositivo(rh.idHito) ||
      !hitoIds.has(rh.idHito) ||
      typeof rh.estado !== 'string' ||
      !ESTADOS_HITO_VALIDOS.has(rh.estado) ||
      !esTextoONulo(rh.fechaConsecucion === undefined ? null : rh.fechaConsecucion) ||
      !esTextoONulo(rh.observaciones === undefined ? null : rh.observaciones) ||
      (rh.estado === 'Pendiente' && rh.fechaConsecucion !== null) ||
      (rh.estado === 'Alcanzado' &&
        (!esTextoNoVacio(rh.fechaConsecucion) || !esFechaValidaIso(rh.fechaConsecucion.trim())))
    ) {
      throw new Error('Los registros de hitos del respaldo son inválidos.');
    }
    const claveRh = `${rh.idInfante}::${rh.idHito}`;
    if (registroHitoClaves.has(claveRh)) {
      throw new Error('Los registros de hitos del respaldo contienen registros duplicados.');
    }
    registroHitoIds.add(rh.idRegistroHito);
    registroHitoClaves.add(claveRh);
  }

  return {
    formato: FORMATO_PAQUETE_RESPALDO,
    version: 1,
    fechaExportacion:
      typeof raw.fechaExportacion === 'string' && raw.fechaExportacion
        ? raw.fechaExportacion
        : new Date().toISOString(),
    resumen: {
      cuidadores: tablas.CUIDADOR.length,
      infantes: tablas.INFANTE.length,
      mediciones: tablas.MEDICION_SOMATOMETRICA.length,
      vacunas: tablas.VACUNA.length,
      registrosVacunacion: tablas.REGISTRO_VACUNACION.length,
      hitos: tablas.HITO_DESARROLLO.length,
      registrosHito: tablas.REGISTRO_HITO.length,
    },
    tablas,
  };
}

export class RespaldoService {
  constructor(
    private readonly archivos: GestorArchivos = gestorArchivos,
    private readonly cifrado: ICifradoManager = cifradoManager
  ) {}

  private async descifrarCampo(valor: string | null): Promise<string | null> {
    if (!valor) {
      return null;
    }
    return this.cifrado.descifrarTexto(valor);
  }

  private async cifrarCampo(valor: string | null): Promise<string | null> {
    const limpio = valor?.trim() ?? '';
    if (!limpio) {
      return null;
    }
    return this.cifrado.cifrarTexto(limpio);
  }

  public async exportarRespaldo(params: {
    contrasena: string;
    confirmacionContrasena: string;
  }): Promise<ResultadoExportacionRespaldo> {
    const errorPassword = validacionService.validarContrasenaRespaldo(
      params.contrasena,
      params.confirmacionContrasena
    );
    if (errorPassword) {
      throw new Error(errorPassword);
    }

    const db = await DatabaseManager.obtenerInstancia().abrir();

    const [
      cuidadoresRaw,
      infantesRaw,
      mediciones,
      vacunas,
      registrosVacRaw,
      hitos,
      registrosHitoRaw,
    ] = await Promise.all([
      db.getAllAsync<Cuidador>(
        'SELECT idCuidador, nombreCompleto, parentesco, telefonoContacto FROM CUIDADOR ORDER BY idCuidador ASC'
      ),
      db.getAllAsync<InfanteRespaldoRow>(
        'SELECT idInfante, idCuidador, nombreCompleto, fechaNacimiento, sexo, alergias, antecedentesMedicos, activo FROM INFANTE WHERE idCuidador IN (SELECT idCuidador FROM CUIDADOR) ORDER BY idInfante ASC'
      ),
      db.getAllAsync<MedicionSomatometrica>(
        'SELECT idMedicion, idInfante, fechaMedicion, pesoKg, tallaCm, perimetroCefalicoCm FROM MEDICION_SOMATOMETRICA WHERE idInfante IN (SELECT idInfante FROM INFANTE) ORDER BY idMedicion ASC'
      ),
      db.getAllAsync<Vacuna>(
        'SELECT idVacuna, nombreVacuna, numeroDosis, edadRecomendadaMeses, etapaEtiqueta, descripcion FROM VACUNA ORDER BY idVacuna ASC'
      ),
      db.getAllAsync<RegistroVacunacion>(
        'SELECT idRegistroVacuna, idInfante, idVacuna, fechaAplicacion, estado, lote, lugarAplicacion, observaciones FROM REGISTRO_VACUNACION WHERE idInfante IN (SELECT idInfante FROM INFANTE) ORDER BY idRegistroVacuna ASC'
      ),
      db.getAllAsync<HitoDesarrollo>(
        'SELECT idHito, categoria, rangoEdadEtapa, descripcionHabilidad FROM HITO_DESARROLLO ORDER BY idHito ASC'
      ),
      db.getAllAsync<RegistroHito>(
        'SELECT idRegistroHito, idInfante, idHito, estado, fechaConsecucion, observaciones FROM REGISTRO_HITO WHERE idInfante IN (SELECT idInfante FROM INFANTE) ORDER BY idRegistroHito ASC'
      ),
    ]);

    const cuidadores: Cuidador[] = await Promise.all(
      cuidadoresRaw.map(async (c) => ({
        idCuidador: c.idCuidador,
        nombreCompleto: await this.cifrado.descifrarTexto(c.nombreCompleto),
        parentesco: c.parentesco as Parentesco,
        telefonoContacto: await this.descifrarCampo(c.telefonoContacto),
      }))
    );

    const infantes: InfanteRespaldoRow[] = await Promise.all(
      infantesRaw.map(async (inf) => ({
        idInfante: inf.idInfante,
        idCuidador: inf.idCuidador,
        nombreCompleto: await this.cifrado.descifrarTexto(inf.nombreCompleto),
        fechaNacimiento: inf.fechaNacimiento,
        sexo: inf.sexo as SexoInfante,
        alergias: await this.descifrarCampo(inf.alergias),
        antecedentesMedicos: await this.descifrarCampo(inf.antecedentesMedicos),
        activo: inf.activo,
      }))
    );

    const registrosVacunacion: RegistroVacunacion[] = await Promise.all(
      registrosVacRaw.map(async (rv) => ({
        ...rv,
        lote: await this.descifrarCampo(rv.lote),
        lugarAplicacion: await this.descifrarCampo(rv.lugarAplicacion),
        observaciones: await this.descifrarCampo(rv.observaciones),
      }))
    );

    const registrosHito: RegistroHito[] = await Promise.all(
      registrosHitoRaw.map(async (rh) => ({
        ...rh,
        observaciones: await this.descifrarCampo(rh.observaciones),
      }))
    );

    const fechaExportacion = new Date().toISOString();
    const resumen: ResumenRespaldo = {
      cuidadores: cuidadores.length,
      infantes: infantes.length,
      mediciones: mediciones.length,
      vacunas: vacunas.length,
      registrosVacunacion: registrosVacunacion.length,
      hitos: hitos.length,
      registrosHito: registrosHito.length,
    };

    const paquete: PaqueteDatosRespaldo = {
      formato: FORMATO_PAQUETE_RESPALDO,
      version: 1,
      fechaExportacion,
      resumen,
      tablas: {
        CUIDADOR: cuidadores,
        INFANTE: infantes,
        MEDICION_SOMATOMETRICA: mediciones,
        VACUNA: vacunas,
        REGISTRO_VACUNACION: registrosVacunacion,
        HITO_DESARROLLO: hitos.map((h) => ({
          ...h,
          categoria: h.categoria as CategoriaHito,
        })),
        REGISTRO_HITO: registrosHito,
      },
    };

    const contenidoCifrado = this.cifrado.cifrarConContrasena(
      JSON.stringify(paquete),
      params.contrasena
    );

    const nombreArchivo = `Respaldo_Pediatrico_${generarMarcaTiempoArchivo()}${EXTENSION_RESPALDO}`;
    const guardado = await this.archivos.guardarTextoEnDocumentos(
      nombreArchivo,
      contenidoCifrado,
      'respaldos'
    );

    return {
      uri: guardado.uri,
      nombreArchivo: guardado.nombre,
      tamanoBytes: guardado.tamanoBytes,
      tamanoLegible: formatearTamanoArchivo(guardado.tamanoBytes),
      fechaExportacion,
      resumen,
    };
  }

  public async seleccionarArchivoRespaldo(): Promise<ArchivoSeleccionado | null> {
    return this.archivos.seleccionarArchivo({
      extensionesPermitidas: EXTENSIONES_RESPALDO_COMPATIBLES,
      mimeTypes: ['*/*'],
    });
  }

  public async compartirRespaldo(uri: string): Promise<void> {
    await this.archivos.compartirArchivo(uri, {
      mimeType: 'application/octet-stream',
      dialogTitle: 'Compartir respaldo cifrado (.adsdb)',
    });
  }

  public async validarYDescifrarRespaldo(
    uri: string,
    contrasena: string
  ): Promise<PaqueteDatosRespaldo> {
    if (!contrasena) {
      throw new Error('Ingresa la contraseña del respaldo.');
    }

    const contenidoArchivo = await this.archivos.leerTexto(uri);
    const jsonPlano = this.cifrado.descifrarConContrasena(contenidoArchivo, contrasena);

    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonPlano);
    } catch {
      throw new Error('El contenido descifrado del respaldo está dañado.');
    }

    return validarEstructuraPaquete(parsed);
  }

  public async restaurarRespaldo(params: {
    uri: string;
    contrasena: string;
  }): Promise<ResultadoRestauracionRespaldo> {
    const paquete = await this.validarYDescifrarRespaldo(params.uri, params.contrasena);
    const { tablas } = paquete;

    // Pre-cifrar campos sensibles con la llave maestra local antes de abrir la transacción exclusiva
    const cuidadoresCifrados = await Promise.all(
      tablas.CUIDADOR.map(async (c) => ({
        ...c,
        nombreCompleto: await this.cifrado.cifrarTexto(c.nombreCompleto.trim()),
        telefonoContacto: await this.cifrarCampo(c.telefonoContacto ?? null),
      }))
    );

    const infantesCifrados = await Promise.all(
      tablas.INFANTE.map(async (inf) => ({
        ...inf,
        nombreCompleto: await this.cifrado.cifrarTexto(inf.nombreCompleto.trim()),
        alergias: await this.cifrarCampo(inf.alergias ?? null),
        antecedentesMedicos: await this.cifrarCampo(inf.antecedentesMedicos ?? null),
      }))
    );

    const registrosVacunacionCifrados = await Promise.all(
      tablas.REGISTRO_VACUNACION.map(async (rv) => ({
        ...rv,
        lote: rv.lote?.trim() || null,
        lugarAplicacion: await this.cifrarCampo(rv.lugarAplicacion ?? null),
        observaciones: await this.cifrarCampo(rv.observaciones ?? null),
      }))
    );

    const registrosHitoCifrados = await Promise.all(
      tablas.REGISTRO_HITO.map(async (rh) => ({
        ...rh,
        observaciones: await this.cifrarCampo(rh.observaciones ?? null),
      }))
    );

    const hayInfanteActivo = infantesCifrados.some((inf) => inf.activo === 1);
    if (infantesCifrados.length > 0 && !hayInfanteActivo) {
      infantesCifrados[0].activo = 1;
    }

    await DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(
      async (db: SQLite.SQLiteDatabase) => {
        await db.execAsync('PRAGMA foreign_keys = ON;');

        // Borrado en orden inverso de dependencias foráneas
        await db.runAsync('DELETE FROM REGISTRO_HITO');
        await db.runAsync('DELETE FROM REGISTRO_VACUNACION');
        await db.runAsync('DELETE FROM MEDICION_SOMATOMETRICA');
        await db.runAsync('DELETE FROM INFANTE');
        await db.runAsync('DELETE FROM CUIDADOR');
        await db.runAsync('DELETE FROM HITO_DESARROLLO');
        await db.runAsync('DELETE FROM VACUNA');

        for (const c of cuidadoresCifrados) {
          await db.runAsync(
            `INSERT INTO CUIDADOR (idCuidador, nombreCompleto, parentesco, telefonoContacto)
             VALUES (?, ?, ?, ?)`,
            [c.idCuidador, c.nombreCompleto, c.parentesco, c.telefonoContacto]
          );
        }

        for (const inf of infantesCifrados) {
          await db.runAsync(
            `INSERT INTO INFANTE (
               idInfante, idCuidador, nombreCompleto, fechaNacimiento, sexo, alergias, antecedentesMedicos, activo
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              inf.idInfante,
              inf.idCuidador,
              inf.nombreCompleto,
              inf.fechaNacimiento,
              inf.sexo,
              inf.alergias,
              inf.antecedentesMedicos,
              inf.activo,
            ]
          );
        }

        for (const m of tablas.MEDICION_SOMATOMETRICA) {
          await db.runAsync(
            `INSERT INTO MEDICION_SOMATOMETRICA (
               idMedicion, idInfante, fechaMedicion, pesoKg, tallaCm, perimetroCefalicoCm
             ) VALUES (?, ?, ?, ?, ?, ?)`,
            [
              m.idMedicion,
              m.idInfante,
              m.fechaMedicion,
              m.pesoKg,
              m.tallaCm,
              m.perimetroCefalicoCm,
            ]
          );
        }

        for (const v of tablas.VACUNA) {
          await db.runAsync(
            `INSERT INTO VACUNA (
               idVacuna, nombreVacuna, numeroDosis, edadRecomendadaMeses, etapaEtiqueta, descripcion
             ) VALUES (?, ?, ?, ?, ?, ?)`,
            [
              v.idVacuna,
              v.nombreVacuna,
              v.numeroDosis,
              v.edadRecomendadaMeses,
              v.etapaEtiqueta,
              v.descripcion ?? null,
            ]
          );
        }

        for (const rv of registrosVacunacionCifrados) {
          await db.runAsync(
            `INSERT INTO REGISTRO_VACUNACION (
               idRegistroVacuna, idInfante, idVacuna, fechaAplicacion, estado, lote, lugarAplicacion, observaciones
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              rv.idRegistroVacuna,
              rv.idInfante,
              rv.idVacuna,
              rv.fechaAplicacion ?? null,
              rv.estado,
              rv.lote,
              rv.lugarAplicacion,
              rv.observaciones,
            ]
          );
        }

        for (const h of tablas.HITO_DESARROLLO) {
          await db.runAsync(
            `INSERT INTO HITO_DESARROLLO (
               idHito, categoria, rangoEdadEtapa, descripcionHabilidad
             ) VALUES (?, ?, ?, ?)`,
            [h.idHito, h.categoria, h.rangoEdadEtapa, h.descripcionHabilidad]
          );
        }

        for (const rh of registrosHitoCifrados) {
          await db.runAsync(
            `INSERT INTO REGISTRO_HITO (
               idRegistroHito, idInfante, idHito, estado, fechaConsecucion, observaciones
             ) VALUES (?, ?, ?, ?, ?, ?)`,
            [
              rh.idRegistroHito,
              rh.idInfante,
              rh.idHito,
              rh.estado,
              rh.fechaConsecucion ?? null,
              rh.observaciones,
            ]
          );
        }

        // Asegura que catálogos normativos estén completos y existan registros pendientes para respaldos antiguos/parciales
        await CatalogoSeeder.asegurarCatalogosPrecargados(db);
        await CatalogoSeeder.asegurarRegistrosPendientesParaInfantes(db);
      }
    );

    return {
      fechaExportacion: paquete.fechaExportacion,
      resumen: paquete.resumen,
    };
  }
}

export const respaldoService = new RespaldoService();
