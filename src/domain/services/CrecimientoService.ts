/**
 * Capa 3: Servicio de Dominio para el Módulo 2 (CU-02 y CU-03 / RF-02).
 * Gestiona el registro, edición, eliminación, detección de duplicados por fecha,
 * filtrado mediante el patrón Iterator RegistrosPorRango y generación de series
 * descriptivas propias (sin OMS, percentiles ni Z-score).
 */

import { DatabaseManager } from '../../data/database/DatabaseManager';
import { InfanteRepository, infanteRepository } from '../../data/repositories/InfanteRepository';
import {
  MedicionRepository,
  medicionRepository,
} from '../../data/repositories/MedicionRepository';
import { RegistrosPorRango } from '../iterators/RegistrosPorRango';
import { MedicionSomatometrica, MetricaCrecimiento } from '../models/types';
import {
  hoyIso,
  ResultadoValidacion,
  validacionService,
} from './ValidacionService';

export type PeriodoGrafica = '3m' | '6m' | 'todo' | 'personalizado';

export interface EntradaMedicionTexto {
  fechaMedicion: string;
  pesoTexto: string;
  tallaTexto: string;
  perimetroTexto: string;
}

export interface ResultadoGuardadoMedicion {
  medicion: MedicionSomatometrica;
  advertencias: string[];
}

export interface PuntoGraficaCrecimiento {
  idMedicion: number;
  fechaMedicion: string;
  valor: number;
  pesoKg: number;
  tallaCm: number;
  perimetroCefalicoCm: number;
  etiquetaFecha: string;
}

export interface SerieGraficaCrecimiento {
  metrica: MetricaCrecimiento;
  periodo: PeriodoGrafica;
  etiquetaMetrica: string;
  unidad: 'kg' | 'cm';
  puntos: PuntoGraficaCrecimiento[];
  minValor: number | null;
  maxValor: number | null;
  ultimoPunto: PuntoGraficaCrecimiento | null;
  fechaInicio: string | null;
  fechaFin: string | null;
}

export class MedicionDuplicadaError extends Error {
  public readonly medicionExistente: MedicionSomatometrica;

  constructor(medicionExistente: MedicionSomatometrica) {
    super(
      `Ya existe una medición registrada para la fecha ${medicionExistente.fechaMedicion}.`
    );
    this.name = 'MedicionDuplicadaError';
    this.medicionExistente = medicionExistente;
  }
}

const ETIQUETAS_METRICA: Record<MetricaCrecimiento, string> = {
  peso: 'Peso',
  talla: 'Talla / Longitud',
  perimetro: 'Perímetro cefálico',
};

const UNIDADES_METRICA: Record<MetricaCrecimiento, 'kg' | 'cm'> = {
  peso: 'kg',
  talla: 'cm',
  perimetro: 'cm',
};

const MESES_CORTOS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

function formatearEtiquetaCorta(fechaIso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaIso)) {
    return fechaIso;
  }
  const [anio, mes, dia] = fechaIso.split('-');
  const mesNombre = MESES_CORTOS[Number(mes) - 1] ?? mes;
  return `${Number(dia)} ${mesNombre} ${anio.slice(-2)}`;
}

function parsearNumeroDecimal(texto: string): number {
  return Number(texto.trim().replace(',', '.'));
}

function restarMesesIso(fechaBaseIso: string, meses: number): string {
  const [anio, mes, dia] = fechaBaseIso.split('-').map(Number);
  const fecha = new Date(anio, mes - 1 - meses, 1);
  const ultimoDiaDelMes = new Date(
    fecha.getFullYear(),
    fecha.getMonth() + 1,
    0
  ).getDate();
  const diaAjustado = Math.min(dia, ultimoDiaDelMes);
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(diaAjustado).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function extraerValorPorMetrica(
  medicion: MedicionSomatometrica,
  metrica: MetricaCrecimiento
): number {
  switch (metrica) {
    case 'peso':
      return medicion.pesoKg;
    case 'talla':
      return medicion.tallaCm;
    case 'perimetro':
      return medicion.perimetroCefalicoCm;
  }
}

export class CrecimientoService {
  constructor(
    private readonly mediciones: MedicionRepository = medicionRepository,
    private readonly infantes: InfanteRepository = infanteRepository
  ) {}

  public validarEntradaMedicion(
    params: { fechaNacimientoInfante: string } & EntradaMedicionTexto
  ): ResultadoValidacion {
    return validacionService.validarMedicion({
      fechaMedicion: params.fechaMedicion.trim(),
      fechaNacimientoInfante: params.fechaNacimientoInfante,
      pesoTexto: params.pesoTexto,
      tallaTexto: params.tallaTexto,
      perimetroTexto: params.perimetroTexto,
    });
  }

  public async verificarDuplicadoPorFecha(
    idInfante: number,
    fechaMedicion: string,
    excluirIdMedicion?: number
  ): Promise<MedicionSomatometrica | null> {
    const existente = await this.mediciones.buscarPorInfanteYFecha(
      idInfante,
      fechaMedicion.trim()
    );
    if (!existente) {
      return null;
    }
    if (
      excluirIdMedicion !== undefined &&
      existente.idMedicion === excluirIdMedicion
    ) {
      return null;
    }
    return existente;
  }

  public async registrarMedicion(
    params: {
      idInfante: number;
      fechaNacimientoInfante: string;
    } & EntradaMedicionTexto
  ): Promise<ResultadoGuardadoMedicion> {
    const validacion = this.validarEntradaMedicion(params);
    if (!validacion.valido) {
      const primerError = Object.values(validacion.errores)[0];
      throw new Error(
        primerError || 'Revisa los valores capturados antes de guardar la medición.'
      );
    }

    const fechaLimpia = params.fechaMedicion.trim();
    const pesoKg = parsearNumeroDecimal(params.pesoTexto);
    const tallaCm = parsearNumeroDecimal(params.tallaTexto);
    const perimetroCefalicoCm = parsearNumeroDecimal(params.perimetroTexto);

    const medicion =
      await DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(async (db) => {
        const duplicado = await this.mediciones.buscarPorInfanteYFecha(
          params.idInfante,
          fechaLimpia,
          db
        );
        if (duplicado) {
          throw new MedicionDuplicadaError(duplicado);
        }

        return this.mediciones.crear(
          {
            idInfante: params.idInfante,
            fechaMedicion: fechaLimpia,
            pesoKg,
            tallaCm,
            perimetroCefalicoCm,
          },
          db
        );
      });

    return {
      medicion,
      advertencias: validacion.advertencias,
    };
  }

  public async editarMedicion(
    params: {
      idMedicion: number;
      idInfante?: number;
      fechaNacimientoInfante: string;
    } & EntradaMedicionTexto
  ): Promise<ResultadoGuardadoMedicion> {
    const validacion = this.validarEntradaMedicion(params);
    if (!validacion.valido) {
      const primerError = Object.values(validacion.errores)[0];
      throw new Error(
        primerError || 'Revisa los valores capturados antes de actualizar la medición.'
      );
    }

    const fechaLimpia = params.fechaMedicion.trim();
    const pesoKg = parsearNumeroDecimal(params.pesoTexto);
    const tallaCm = parsearNumeroDecimal(params.tallaTexto);
    const perimetroCefalicoCm = parsearNumeroDecimal(params.perimetroTexto);

    const medicion =
      await DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(async (db) => {
        const actual = await this.mediciones.obtenerPorId(params.idMedicion, db);
        if (!actual) {
          throw new Error(
            `No se encontró la medición somatométrica con id ${params.idMedicion}.`
          );
        }
        if (params.idInfante !== undefined && actual.idInfante !== params.idInfante) {
          throw new Error(
            'La medición seleccionada pertenece a otro perfil de infante.'
          );
        }

        const infanteReal = await this.infantes.obtenerPorId(actual.idInfante, db);
        if (infanteReal) {
          const errorFechaReal = validacionService.validarFechaEvento(
            fechaLimpia,
            infanteReal.fechaNacimiento
          );
          if (errorFechaReal) {
            throw new Error(errorFechaReal);
          }
        }

        const duplicado = await this.mediciones.buscarPorInfanteYFecha(
          actual.idInfante,
          fechaLimpia,
          db
        );
        if (duplicado && duplicado.idMedicion !== params.idMedicion) {
          throw new MedicionDuplicadaError(duplicado);
        }

        return this.mediciones.actualizar(
          params.idMedicion,
          {
            fechaMedicion: fechaLimpia,
            pesoKg,
            tallaCm,
            perimetroCefalicoCm,
          },
          db
        );
      });

    return {
      medicion,
      advertencias: validacion.advertencias,
    };
  }

  public async eliminarMedicion(idMedicion: number, idInfante?: number): Promise<void> {
    if (idInfante === undefined) {
      await this.mediciones.eliminar(idMedicion);
      return;
    }

    await DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(async (db) => {
      const actual = await this.mediciones.obtenerPorId(idMedicion, db);
      if (!actual) {
        throw new Error(`No se encontró la medición somatométrica con id ${idMedicion} para eliminar.`);
      }
      if (actual.idInfante !== idInfante) {
        throw new Error('La medición seleccionada pertenece a otro perfil de infante.');
      }
      await this.mediciones.eliminar(idMedicion, db);
    });
  }

  public async obtenerMedicion(
    idMedicion: number
  ): Promise<MedicionSomatometrica | null> {
    return this.mediciones.obtenerPorId(idMedicion);
  }

  public async obtenerUltimaMedicion(
    idInfante: number
  ): Promise<MedicionSomatometrica | null> {
    return this.mediciones.obtenerUltima(idInfante);
  }

  /**
   * Lista el historial descendente de mediciones del infante, opcionalmente
   * filtrado por rango [inicio, fin] mediante el patrón Iterator RegistrosPorRango.
   */
  public async listarHistorial(
    idInfante: number,
    inicio?: string,
    fin?: string
  ): Promise<MedicionSomatometrica[]> {
    const todas = await this.mediciones.listarPorInfante(idInfante);
    const inicioLimpio = inicio?.trim() || undefined;
    const finLimpio = fin?.trim() || undefined;
    return new RegistrosPorRango(
      todas,
      (item) => item.fechaMedicion,
      inicioLimpio,
      finLimpio
    ).toArray();
  }

  /**
   * Construye la serie cronológica ascendente para la gráfica descriptiva propia
   * filtrando mediante RegistrosPorRango según el periodo elegido ('3m', '6m', 'todo' o 'personalizado').
   */
  public async obtenerSerieGrafica(
    idInfante: number,
    metrica: MetricaCrecimiento,
    periodo: PeriodoGrafica,
    inicioPersonalizado?: string,
    finPersonalizado?: string
  ): Promise<SerieGraficaCrecimiento> {
    const hoy = hoyIso();
    let fechaInicio: string | undefined;
    let fechaFin: string | undefined;

    if (periodo === '3m') {
      fechaInicio = restarMesesIso(hoy, 3);
      fechaFin = hoy;
    } else if (periodo === '6m') {
      fechaInicio = restarMesesIso(hoy, 6);
      fechaFin = hoy;
    } else if (periodo === 'personalizado') {
      fechaInicio = inicioPersonalizado?.trim() || undefined;
      fechaFin = finPersonalizado?.trim() || undefined;
    }

    const todas = await this.mediciones.listarPorInfante(idInfante);
    const filtradas = new RegistrosPorRango(
      todas,
      (item) => item.fechaMedicion,
      fechaInicio,
      fechaFin
    ).toArray();

    // Orden cronológico ascendente para trazar de izquierda a derecha en la gráfica.
    const ordenadasAsc = [...filtradas].sort((a, b) => {
      const cmp = a.fechaMedicion.localeCompare(b.fechaMedicion);
      return cmp !== 0 ? cmp : a.idMedicion - b.idMedicion;
    });

    const puntos: PuntoGraficaCrecimiento[] = ordenadasAsc.map((item) => ({
      idMedicion: item.idMedicion,
      fechaMedicion: item.fechaMedicion,
      valor: extraerValorPorMetrica(item, metrica),
      pesoKg: item.pesoKg,
      tallaCm: item.tallaCm,
      perimetroCefalicoCm: item.perimetroCefalicoCm,
      etiquetaFecha: formatearEtiquetaCorta(item.fechaMedicion),
    }));

    const valores = puntos.map((p) => p.valor);
    const minValor = valores.length > 0 ? Math.min(...valores) : null;
    const maxValor = valores.length > 0 ? Math.max(...valores) : null;
    const ultimoPunto = puntos.length > 0 ? puntos[puntos.length - 1] : null;

    return {
      metrica,
      periodo,
      etiquetaMetrica: ETIQUETAS_METRICA[metrica],
      unidad: UNIDADES_METRICA[metrica],
      puntos,
      minValor,
      maxValor,
      ultimoPunto,
      fechaInicio: fechaInicio ?? null,
      fechaFin: fechaFin ?? null,
    };
  }
}

export const crecimientoService = new CrecimientoService();
