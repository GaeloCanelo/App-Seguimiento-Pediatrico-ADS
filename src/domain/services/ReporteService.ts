/**
 * Capa 3: Servicio de Dominio para el Módulo 4 — Reporte PDF (CU-06 / RF-05).
 * Recopila perfil del infante y cuidador, mediciones somatométricas, vacunas e hitos
 * aplicando el patrón Iterator (RegistrosPorRango), valida disponibilidad de datos (E06)
 * y coordina la generación en PDF estándar o paquete ligero cifrado (.adspdf).
 */

import { GeneradorPdfImpl } from '../../data/files/GeneradorPdfImpl';
import {
  formatearTamanoArchivo,
  gestorArchivos,
  GestorArchivos,
  sanitizarNombreArchivo,
} from '../../data/files/GestorArchivos';
import { DatabaseManager } from '../../data/database/DatabaseManager';
import { CuidadorRepository, cuidadorRepository } from '../../data/repositories/CuidadorRepository';
import { InfanteRepository, infanteRepository } from '../../data/repositories/InfanteRepository';
import { cifradoManager, ICifradoManager } from '../../data/security/CifradoManager';
import { RegistrosPorRango } from '../iterators/RegistrosPorRango';
import {
  calcularEdadActual,
  CategoriaHito,
  Cuidador,
  EstadoHito,
  EstadoVacuna,
  HitoDesarrollo,
  Infante,
  MedicionSomatometrica,
  RegistroHito,
  RegistroVacunacion,
  Vacuna,
} from '../models/types';
import { esFechaValidaIso, hoyIso, validacionService } from './ValidacionService';

export const LEYENDA_DESLINDE_MEDICO =
  'Aviso importante: Este reporte es exclusivamente informativo y de apoyo al seguimiento familiar. No sustituye la valoración clínica ni constituye un diagnóstico médico profesional.';

export const ADVERTENCIA_PDF_SIN_CONTRASENA =
  'Este reporte PDF contiene información médica sensible y no está cifrado. Verifica cuidadosamente con quién lo compartes.';

export const EXTENSION_REPORTE_CIFRADO = '.adspdf';

export type ModoRangoReporte = 'todo' | 'rango';

export interface RangoReporte {
  inicio: string;
  fin: string;
}

export interface VacunaReporteItem {
  vacuna: Vacuna;
  registro: RegistroVacunacion;
}

export interface HitoReporteItem {
  hito: HitoDesarrollo;
  registro: RegistroHito;
}

export interface DatosReporte {
  fechaGeneracionIso: string;
  fechaGeneracionEtiqueta: string;
  modoRango: ModoRangoReporte;
  rango: {
    inicio: string | null;
    fin: string | null;
  };
  rangoEtiqueta: string;
  infante: Infante;
  cuidador: Cuidador;
  edad: {
    mesesTotales: number;
    etiqueta: string;
  };
  mediciones: MedicionSomatometrica[];
  vacunas: VacunaReporteItem[];
  hitos: HitoReporteItem[];
  totales: {
    mediciones: number;
    vacunasAplicadas: number;
    vacunasTotales: number;
    hitosAlcanzados: number;
    hitosTotales: number;
  };
  leyendaDeslinde: string;
}

export interface ResultadoPdfCompilado {
  uri: string;
  html: string;
  base64?: string;
}

export interface GeneradorPdf {
  generar(datos: DatosReporte): Promise<ResultadoPdfCompilado>;
}

export interface ResumenContenidoReporte {
  tieneDatosSuficientes: boolean;
  mediciones: number;
  vacunasAplicadas: number;
  vacunasTotales: number;
  hitosAlcanzados: number;
  hitosTotales: number;
  rangoEtiqueta: string;
}

export interface OpcionesGenerarReporte {
  idInfante: number;
  modoRango: ModoRangoReporte;
  fechaInicio?: string;
  fechaFin?: string;
  protegerConContrasena: boolean;
  contrasena?: string;
  confirmacionContrasena?: string;
}

export interface ResultadoGeneracionReporte {
  archivoUri: string;
  archivoNombre: string;
  tamanoBytes: number;
  tamanoLegible: string;
  mimeType: string;
  protegidoConContrasena: boolean;
  advertenciaSeguridad: string;
  htmlPreview: string;
  datos: DatosReporte;
}

export interface PaqueteReporteCifrado {
  tipo: 'ADS-REPORTE-PDF-CIFRADO';
  version: number;
  creadoEn: string;
  nombreArchivoPdf: string;
  infanteNombre: string;
  rangoEtiqueta: string;
  pdfBase64: string;
  htmlPreview: string;
}

interface VacunaJoinRow {
  idVacuna: number;
  nombreVacuna: string;
  numeroDosis: number;
  edadRecomendadaMeses: number;
  etapaEtiqueta: string;
  descripcion: string | null;
  idRegistroVacuna: number;
  idInfante: number;
  fechaAplicacion: string | null;
  estado: EstadoVacuna;
  lote: string | null;
  lugarAplicacion: string | null;
  observaciones: string | null;
}

interface HitoJoinRow {
  idHito: number;
  categoria: CategoriaHito;
  rangoEdadEtapa: string;
  descripcionHabilidad: string;
  idRegistroHito: number;
  idInfante: number;
  estado: EstadoHito;
  fechaConsecucion: string | null;
  observaciones: string | null;
}

function formatearFechaCorta(fechaIso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaIso)) {
    return fechaIso;
  }
  const [anio, mes, dia] = fechaIso.split('-');
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return `${Number(dia)} ${meses[Number(mes) - 1] ?? mes} ${anio}`;
}

async function descifrarOpcional(
  valor: string | null,
  cifrado: ICifradoManager
): Promise<string | null> {
  if (!valor) {
    return null;
  }
  return cifrado.descifrarTexto(valor);
}

export class ReporteService {
  constructor(
    private readonly generadorPdf: GeneradorPdf = new GeneradorPdfImpl(),
    private readonly archivos: GestorArchivos = gestorArchivos,
    private readonly cifrado: ICifradoManager = cifradoManager,
    private readonly infantes: InfanteRepository = infanteRepository,
    private readonly cuidadores: CuidadorRepository = cuidadorRepository
  ) {}

  public validarRangoFechas(
    modoRango: ModoRangoReporte,
    fechaInicio?: string,
    fechaFin?: string,
    fechaNacimientoInfante?: string
  ): string | null {
    if (modoRango === 'todo') {
      return null;
    }

    const inicio = (fechaInicio ?? '').trim();
    const fin = (fechaFin ?? '').trim();

    if (!inicio || !fin) {
      return 'Selecciona la fecha de inicio y la fecha de fin del período.';
    }
    if (!esFechaValidaIso(inicio) || !esFechaValidaIso(fin)) {
      return 'Las fechas del rango deben tener un formato válido (AAAA-MM-DD).';
    }
    const hoy = hoyIso();
    if (inicio > hoy || fin > hoy) {
      return 'El rango de fechas no puede superar la fecha actual.';
    }
    if (inicio > fin) {
      return 'La fecha de inicio debe ser menor o igual a la fecha de fin.';
    }
    const nacimiento = fechaNacimientoInfante?.trim() ?? '';
    if (nacimiento && esFechaValidaIso(nacimiento) && inicio < nacimiento) {
      return 'La fecha de inicio no puede ser anterior al nacimiento del infante.';
    }
    return null;
  }

  public async recopilarDatosReporte(params: {
    idInfante: number;
    modoRango: ModoRangoReporte;
    fechaInicio?: string;
    fechaFin?: string;
  }): Promise<DatosReporte> {
    const errorRango = this.validarRangoFechas(
      params.modoRango,
      params.fechaInicio,
      params.fechaFin
    );
    if (errorRango) {
      throw new Error(errorRango);
    }

    const db = await DatabaseManager.obtenerInstancia().abrir();
    const infante = await this.infantes.obtenerPorId(params.idInfante, db);
    if (!infante) {
      throw new Error('No se encontró el perfil del infante seleccionado.');
    }

    const errorRangoNacimiento = this.validarRangoFechas(
      params.modoRango,
      params.fechaInicio,
      params.fechaFin,
      infante.fechaNacimiento
    );
    if (errorRangoNacimiento) {
      throw new Error(errorRangoNacimiento);
    }

    const cuidador = await this.cuidadores.obtenerPorId(infante.idCuidador, db);
    if (!cuidador) {
      throw new Error('No se encontró el cuidador asociado al perfil activo.');
    }

    const medicionesDb = await db.getAllAsync<MedicionSomatometrica>(
      `SELECT idMedicion, idInfante, fechaMedicion, pesoKg, tallaCm, perimetroCefalicoCm
       FROM MEDICION_SOMATOMETRICA
       WHERE idInfante = ?
       ORDER BY fechaMedicion ASC, idMedicion ASC`,
      [infante.idInfante]
    );

    const vacunasRows = await db.getAllAsync<VacunaJoinRow>(
      `SELECT
         v.idVacuna, v.nombreVacuna, v.numeroDosis, v.edadRecomendadaMeses, v.etapaEtiqueta, v.descripcion,
         rv.idRegistroVacuna, rv.idInfante, rv.fechaAplicacion, rv.estado, rv.lote, rv.lugarAplicacion, rv.observaciones
       FROM REGISTRO_VACUNACION rv
       INNER JOIN VACUNA v ON v.idVacuna = rv.idVacuna
       WHERE rv.idInfante = ?
       ORDER BY v.edadRecomendadaMeses ASC, v.idVacuna ASC`,
      [infante.idInfante]
    );

    const vacunasDesencriptadas: VacunaReporteItem[] = await Promise.all(
      vacunasRows.map(async (row) => ({
        vacuna: {
          idVacuna: row.idVacuna,
          nombreVacuna: row.nombreVacuna,
          numeroDosis: row.numeroDosis,
          edadRecomendadaMeses: row.edadRecomendadaMeses,
          etapaEtiqueta: row.etapaEtiqueta,
          descripcion: row.descripcion,
        },
        registro: {
          idRegistroVacuna: row.idRegistroVacuna,
          idInfante: row.idInfante,
          idVacuna: row.idVacuna,
          fechaAplicacion: row.fechaAplicacion,
          estado: row.estado,
          lote: await descifrarOpcional(row.lote, this.cifrado),
          lugarAplicacion: await descifrarOpcional(row.lugarAplicacion, this.cifrado),
          observaciones: await descifrarOpcional(row.observaciones, this.cifrado),
        },
      }))
    );

    const hitosRows = await db.getAllAsync<HitoJoinRow>(
      `SELECT
         h.idHito, h.categoria, h.rangoEdadEtapa, h.descripcionHabilidad,
         rh.idRegistroHito, rh.idInfante, rh.estado, rh.fechaConsecucion, rh.observaciones
       FROM REGISTRO_HITO rh
       INNER JOIN HITO_DESARROLLO h ON h.idHito = rh.idHito
       WHERE rh.idInfante = ?
       ORDER BY h.idHito ASC`,
      [infante.idInfante]
    );

    const hitosDesencriptados: HitoReporteItem[] = await Promise.all(
      hitosRows.map(async (row) => ({
        hito: {
          idHito: row.idHito,
          categoria: row.categoria,
          rangoEdadEtapa: row.rangoEdadEtapa,
          descripcionHabilidad: row.descripcionHabilidad,
        },
        registro: {
          idRegistroHito: row.idRegistroHito,
          idInfante: row.idInfante,
          idHito: row.idHito,
          estado: row.estado,
          fechaConsecucion: row.fechaConsecucion,
          observaciones: await descifrarOpcional(row.observaciones, this.cifrado),
        },
      }))
    );

    const inicio = params.modoRango === 'rango' ? params.fechaInicio?.trim() : undefined;
    const fin = params.modoRango === 'rango' ? params.fechaFin?.trim() : undefined;

    const medicionesFiltradas = new RegistrosPorRango(
      medicionesDb,
      (m) => m.fechaMedicion,
      inicio,
      fin
    ).toArray();

    const vacunasFiltradas = new RegistrosPorRango(
      vacunasDesencriptadas,
      (item) => item.registro.fechaAplicacion,
      inicio,
      fin
    ).toArray();

    const hitosFiltrados = new RegistrosPorRango(
      hitosDesencriptados,
      (item) => item.registro.fechaConsecucion,
      inicio,
      fin
    ).toArray();

    const vacunasAplicadas = vacunasFiltradas.filter(
      (item) => item.registro.estado === 'Aplicada'
    ).length;
    const hitosAlcanzados = hitosFiltrados.filter(
      (item) => item.registro.estado === 'Alcanzado'
    ).length;

    const hoy = hoyIso();
    const rangoEtiqueta =
      params.modoRango === 'todo'
        ? 'Todo el historial'
        : `Del ${formatearFechaCorta(inicio!)} al ${formatearFechaCorta(fin!)}`;

    return {
      fechaGeneracionIso: hoy,
      fechaGeneracionEtiqueta: formatearFechaCorta(hoy),
      modoRango: params.modoRango,
      rango: {
        inicio: inicio ?? null,
        fin: fin ?? null,
      },
      rangoEtiqueta,
      infante,
      cuidador,
      edad: calcularEdadActual(infante.fechaNacimiento),
      mediciones: medicionesFiltradas,
      vacunas: vacunasFiltradas,
      hitos: hitosFiltrados,
      totales: {
        mediciones: medicionesFiltradas.length,
        vacunasAplicadas,
        vacunasTotales: vacunasDesencriptadas.length,
        hitosAlcanzados,
        hitosTotales: hitosDesencriptados.length,
      },
      leyendaDeslinde: LEYENDA_DESLINDE_MEDICO,
    };
  }

  public async obtenerResumenContenido(params: {
    idInfante: number;
    modoRango: ModoRangoReporte;
    fechaInicio?: string;
    fechaFin?: string;
  }): Promise<ResumenContenidoReporte> {
    const datos = await this.recopilarDatosReporte(params);
    const tieneDatosSuficientes =
      datos.totales.mediciones > 0 ||
      datos.totales.vacunasAplicadas > 0 ||
      datos.totales.hitosAlcanzados > 0;

    return {
      tieneDatosSuficientes,
      mediciones: datos.totales.mediciones,
      vacunasAplicadas: datos.totales.vacunasAplicadas,
      vacunasTotales: datos.totales.vacunasTotales,
      hitosAlcanzados: datos.totales.hitosAlcanzados,
      hitosTotales: datos.totales.hitosTotales,
      rangoEtiqueta: datos.rangoEtiqueta,
    };
  }

  private async persistirPdfEnDocumentos(
    compilado: ResultadoPdfCompilado,
    nombrePdf: string
  ) {
    try {
      return compilado.base64
        ? await this.archivos.guardarBase64EnDocumentos(nombrePdf, compilado.base64, 'reportes')
        : await this.archivos.copiarADocumentos(compilado.uri, nombrePdf, 'reportes');
    } finally {
      this.archivos.eliminarSiExiste(compilado.uri);
    }
  }

  public async generarReporte(
    opciones: OpcionesGenerarReporte
  ): Promise<ResultadoGeneracionReporte> {
    if (opciones.protegerConContrasena) {
      const errorPassword = validacionService.validarContrasenaRespaldo(
        opciones.contrasena ?? '',
        opciones.confirmacionContrasena
      );
      if (errorPassword) {
        throw new Error(errorPassword);
      }
    }

    const datos = await this.recopilarDatosReporte({
      idInfante: opciones.idInfante,
      modoRango: opciones.modoRango,
      fechaInicio: opciones.fechaInicio,
      fechaFin: opciones.fechaFin,
    });

    const tieneDatos =
      datos.totales.mediciones > 0 ||
      datos.totales.vacunasAplicadas > 0 ||
      datos.totales.hitosAlcanzados > 0;

    if (!tieneDatos) {
      throw new Error(
        'Aún no hay registros suficientes en el período seleccionado para generar el reporte.'
      );
    }

    const compilado = await this.generadorPdf.generar(datos);
    const baseNombre = sanitizarNombreArchivo(
      `Reporte_${datos.infante.nombreCompleto}_${datos.fechaGeneracionIso}`
    );

    if (!opciones.protegerConContrasena) {
      const nombrePdf = `${baseNombre}.pdf`;
      const guardado = await this.persistirPdfEnDocumentos(compilado, nombrePdf);

      return {
        archivoUri: guardado.uri,
        archivoNombre: guardado.nombre,
        tamanoBytes: guardado.tamanoBytes,
        tamanoLegible: formatearTamanoArchivo(guardado.tamanoBytes),
        mimeType: 'application/pdf',
        protegidoConContrasena: false,
        advertenciaSeguridad: ADVERTENCIA_PDF_SIN_CONTRASENA,
        htmlPreview: compilado.html,
        datos,
      };
    }

    let pdfBase64: string;
    try {
      pdfBase64 = compilado.base64 || (await this.archivos.leerBase64(compilado.uri));
    } finally {
      this.archivos.eliminarSiExiste(compilado.uri);
    }

    const paquete: PaqueteReporteCifrado = {
      tipo: 'ADS-REPORTE-PDF-CIFRADO',
      version: 1,
      creadoEn: new Date().toISOString(),
      nombreArchivoPdf: `${baseNombre}.pdf`,
      infanteNombre: datos.infante.nombreCompleto,
      rangoEtiqueta: datos.rangoEtiqueta,
      pdfBase64,
      htmlPreview: compilado.html,
    };

    const paqueteCifrado = this.cifrado.cifrarConContrasena(
      JSON.stringify(paquete),
      opciones.contrasena!
    );

    const nombreProtegido = `${baseNombre}${EXTENSION_REPORTE_CIFRADO}`;
    const guardado = await this.archivos.guardarTextoEnDocumentos(
      nombreProtegido,
      paqueteCifrado,
      'reportes'
    );

    return {
      archivoUri: guardado.uri,
      archivoNombre: guardado.nombre,
      tamanoBytes: guardado.tamanoBytes,
      tamanoLegible: formatearTamanoArchivo(guardado.tamanoBytes),
      mimeType: 'application/octet-stream',
      protegidoConContrasena: true,
      advertenciaSeguridad:
        'Reporte cifrado con AES-256-GCM. Quien lo abra necesitará la contraseña definida.',
      htmlPreview: compilado.html,
      datos,
    };
  }

  public async guardarCopiaEnDocumentos(
    resultado: ResultadoGeneracionReporte
  ): Promise<ResultadoGeneracionReporte> {
    const info = this.archivos.obtenerInfoArchivo(resultado.archivoUri);
    if (info.existe) {
      if (!resultado.archivoUri.includes('/reportes/')) {
        const guardado = resultado.protegidoConContrasena
          ? await this.archivos.guardarTextoEnDocumentos(
              resultado.archivoNombre,
              await this.archivos.leerTexto(resultado.archivoUri),
              'reportes'
            )
          : await this.archivos.copiarADocumentos(
              resultado.archivoUri,
              resultado.archivoNombre,
              'reportes'
            );
        return {
          ...resultado,
          archivoUri: guardado.uri,
          tamanoBytes: guardado.tamanoBytes,
          tamanoLegible: formatearTamanoArchivo(guardado.tamanoBytes),
        };
      }
      return {
        ...resultado,
        tamanoBytes: info.tamanoBytes,
        tamanoLegible: formatearTamanoArchivo(info.tamanoBytes),
      };
    }

    if (resultado.protegidoConContrasena) {
      throw new Error(
        'El archivo protegido (.adspdf) no se encuentra en el dispositivo. Genera un nuevo reporte.'
      );
    }

    const compilado = await this.generadorPdf.generar(resultado.datos);
    const guardado = await this.persistirPdfEnDocumentos(compilado, resultado.archivoNombre);
    return {
      ...resultado,
      archivoUri: guardado.uri,
      tamanoBytes: guardado.tamanoBytes,
      tamanoLegible: formatearTamanoArchivo(guardado.tamanoBytes),
      htmlPreview: compilado.html,
    };
  }

  public async compartirReporte(resultado: ResultadoGeneracionReporte): Promise<void> {
    await this.archivos.compartirArchivo(resultado.archivoUri, {
      mimeType: resultado.mimeType,
      dialogTitle: resultado.protegidoConContrasena
        ? 'Compartir reporte protegido (.adspdf)'
        : 'Compartir reporte pediátrico (PDF)',
      uti: resultado.protegidoConContrasena ? undefined : 'com.adobe.pdf',
    });
  }

  public async abrirReporteEnDispositivo(
    resultado: ResultadoGeneracionReporte,
    contrasena?: string
  ): Promise<boolean> {
    if (!resultado.protegidoConContrasena) {
      return this.archivos.abrirVistaPreviaSistema(resultado.archivoUri, {
        title: resultado.archivoNombre,
        mimeType: 'application/pdf',
      });
    }

    if (!contrasena) {
      throw new Error('Ingresa la contraseña del reporte para desbloquear el PDF.');
    }

    const paquete = await this.descifrarPaqueteReporte(resultado.archivoUri, contrasena);
    const pdfTemporal = await this.archivos.guardarBase64EnCache(
      paquete.nombreArchivoPdf,
      paquete.pdfBase64,
      'reportes_temp'
    );

    try {
      const abierto = await this.archivos.abrirVistaPreviaSistema(pdfTemporal.uri, {
        title: paquete.nombreArchivoPdf,
        mimeType: 'application/pdf',
      });
      if (abierto) {
        return true;
      }

      await this.archivos.compartirArchivo(pdfTemporal.uri, {
        mimeType: 'application/pdf',
        dialogTitle: paquete.nombreArchivoPdf || 'Abrir reporte pediátrico (PDF)',
        uti: 'com.adobe.pdf',
      });
      return true;
    } finally {
      this.archivos.eliminarSiExiste(pdfTemporal.uri);
      this.archivos.limpiarDirectorioCache('reportes_temp');
    }
  }

  public async descifrarPaqueteReporte(
    uriArchivoAdspdf: string,
    contrasena: string
  ): Promise<PaqueteReporteCifrado> {
    const texto = await this.archivos.leerTexto(uriArchivoAdspdf);
    const plano = this.cifrado.descifrarConContrasena(texto, contrasena);
    let parsed: PaqueteReporteCifrado;
    try {
      parsed = JSON.parse(plano) as PaqueteReporteCifrado;
    } catch {
      throw new Error('El contenido del reporte cifrado no es válido.');
    }
    if (
      parsed.tipo !== 'ADS-REPORTE-PDF-CIFRADO' ||
      typeof parsed.pdfBase64 !== 'string' ||
      !parsed.pdfBase64
    ) {
      throw new Error('El archivo no corresponde a un reporte .adspdf válido.');
    }
    return parsed;
  }
}

export const reporteService = new ReporteService();
