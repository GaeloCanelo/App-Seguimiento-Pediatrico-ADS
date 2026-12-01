/**
 * Capa 3: Servicio de Dominio para el Módulo de Hitos del Desarrollo DIT (CU-05 / RF-04).
 * Catálogo de referencia basado en el Manual de la Prueba EDI (no diagnóstico).
 */

import { DatabaseManager } from '../../data/database/DatabaseManager';
import { InfanteRepository, infanteRepository } from '../../data/repositories/InfanteRepository';
import {
  HitoConRegistro,
  HitoRepository,
  hitoRepository,
} from '../../data/repositories/HitoRepository';
import { CategoriaHito, EstadoHito } from '../models/types';
import { validacionService } from './ValidacionService';

export type { HitoConRegistro } from '../../data/repositories/HitoRepository';

export const CATEGORIAS_HITO: readonly CategoriaHito[] = [
  'Motor grueso',
  'Motor fino',
  'Lenguaje',
  'Social',
];

export type EtapaHitoEdi =
  | '0–3 meses'
  | '4–6 meses'
  | '7–9 meses'
  | '10–12 meses'
  | '13–18 meses'
  | '19–24 meses'
  | '25–36 meses'
  | '37–48 meses'
  | '49–60 meses';

export const ETAPAS_HITOS_EDI: readonly EtapaHitoEdi[] = [
  '0–3 meses',
  '4–6 meses',
  '7–9 meses',
  '10–12 meses',
  '13–18 meses',
  '19–24 meses',
  '25–36 meses',
  '37–48 meses',
  '49–60 meses',
];

export interface MarcarHitoParams {
  idRegistroHito: number;
  fechaConsecucion: string;
  observaciones?: string | null;
  fechaNacimientoInfante?: string;
}

export interface AvanceHitoGrupo {
  completados: number;
  total: number;
  porcentaje: number;
}

export interface AvanceHitos {
  completados: number;
  pendientes: number;
  total: number;
  porcentaje: number;
  porCategoria: Record<CategoriaHito, AvanceHitoGrupo>;
}

export function sugerirEtapaEdiPorEdad(mesesTotales: number): EtapaHitoEdi {
  if (mesesTotales <= 3) return '0–3 meses';
  if (mesesTotales <= 6) return '4–6 meses';
  if (mesesTotales <= 9) return '7–9 meses';
  if (mesesTotales <= 12) return '10–12 meses';
  if (mesesTotales <= 18) return '13–18 meses';
  if (mesesTotales <= 24) return '19–24 meses';
  if (mesesTotales <= 36) return '25–36 meses';
  if (mesesTotales <= 48) return '37–48 meses';
  return '49–60 meses';
}

export class HitoService {
  constructor(
    private readonly hitos: HitoRepository = hitoRepository,
    private readonly infantes: InfanteRepository = infanteRepository
  ) {}

  public async listarHitos(
    idInfante: number,
    categoria?: CategoriaHito | 'Todas',
    etapa?: EtapaHitoEdi | 'Todas',
    estado?: EstadoHito | 'Todas'
  ): Promise<HitoConRegistro[]> {
    return this.hitos.listarPorInfante(idInfante, {
      categoria: categoria && categoria !== 'Todas' ? categoria : undefined,
      etapa: etapa && etapa !== 'Todas' ? etapa : undefined,
      estado: estado && estado !== 'Todas' ? estado : undefined,
    });
  }

  public async obtenerDetalle(idRegistroHito: number): Promise<HitoConRegistro | null> {
    return this.hitos.obtenerPorRegistroId(idRegistroHito);
  }

  public async marcarCumplimiento(params: MarcarHitoParams): Promise<HitoConRegistro> {
    const fechaLimpia = params.fechaConsecucion.trim();

    return DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(async (db) => {
      const actual = await this.hitos.obtenerPorRegistroId(params.idRegistroHito, db);
      if (!actual) {
        throw new Error('No se encontró el hito del desarrollo seleccionado.');
      }
      if (actual.estado === 'Alcanzado') {
        throw new Error(
          'Este hito ya está marcado como alcanzado. Utiliza "Corregir" si deseas modificar la fecha o la nota.'
        );
      }

      const fechaNac = await this.resolverFechaNacimiento(
        actual.idInfante,
        params.fechaNacimientoInfante,
        db
      );
      const errorFecha = validacionService.validarFechaEvento(fechaLimpia, fechaNac);
      if (errorFecha) {
        throw new Error(errorFecha);
      }

      return this.hitos.marcarCumplimiento(
        params.idRegistroHito,
        {
          fechaConsecucion: fechaLimpia,
          observaciones: params.observaciones,
        },
        db
      );
    });
  }

  public async corregirHito(params: MarcarHitoParams): Promise<HitoConRegistro> {
    const fechaLimpia = params.fechaConsecucion.trim();

    return DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(async (db) => {
      const actual = await this.hitos.obtenerPorRegistroId(params.idRegistroHito, db);
      if (!actual) {
        throw new Error('No se encontró el hito del desarrollo seleccionado.');
      }
      if (actual.estado !== 'Alcanzado') {
        throw new Error('Solo se pueden corregir hitos que ya fueron marcados como alcanzados.');
      }

      const fechaNac = await this.resolverFechaNacimiento(
        actual.idInfante,
        params.fechaNacimientoInfante,
        db
      );
      const errorFecha = validacionService.validarFechaEvento(fechaLimpia, fechaNac);
      if (errorFecha) {
        throw new Error(errorFecha);
      }

      return this.hitos.corregirHito(
        params.idRegistroHito,
        {
          fechaConsecucion: fechaLimpia,
          observaciones: params.observaciones,
        },
        db
      );
    });
  }

  public async desmarcarHito(idRegistroHito: number): Promise<HitoConRegistro> {
    return this.hitos.desmarcarHito(idRegistroHito);
  }

  public async calcularAvance(
    idInfante: number,
    etapa?: EtapaHitoEdi | 'Todas'
  ): Promise<AvanceHitos> {
    const lista = await this.hitos.listarPorInfante(idInfante, {
      etapa: etapa && etapa !== 'Todas' ? etapa : undefined,
    });
    const total = lista.length;
    const completados = lista.filter((item) => item.estado === 'Alcanzado').length;
    const pendientes = total - completados;

    const porCategoria = {} as Record<CategoriaHito, AvanceHitoGrupo>;
    for (const categoria of CATEGORIAS_HITO) {
      const itemsCat = lista.filter((item) => item.categoria === categoria);
      const totalCat = itemsCat.length;
      const compCat = itemsCat.filter((item) => item.estado === 'Alcanzado').length;
      porCategoria[categoria] = {
        completados: compCat,
        total: totalCat,
        porcentaje: totalCat > 0 ? Math.round((compCat / totalCat) * 100) : 0,
      };
    }

    return {
      completados,
      pendientes,
      total,
      porcentaje: total > 0 ? Math.round((completados / total) * 100) : 0,
      porCategoria,
    };
  }

  private async resolverFechaNacimiento(
    idInfante: number,
    fechaNacimientoExplicita: string | undefined,
    db: Awaited<ReturnType<DatabaseManager['abrir']>>
  ): Promise<string> {
    if (fechaNacimientoExplicita) {
      return fechaNacimientoExplicita;
    }
    const infante = await this.infantes.obtenerPorId(idInfante, db);
    if (!infante) {
      throw new Error('No se encontró el perfil del infante asociado al hito.');
    }
    return infante.fechaNacimiento;
  }
}

export const hitoService = new HitoService();
