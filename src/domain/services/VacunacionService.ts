/**
 * Capa 3: Servicio de Dominio para el Módulo de Vacunación (CU-04 / RF-03).
 * Orquesta consultas del Esquema Nacional de Vacunación, validación clínica de fechas,
 * prevención de dosis duplicadas, corrección y reversión a estado Pendiente.
 */

import { DatabaseManager } from '../../data/database/DatabaseManager';
import { InfanteRepository, infanteRepository } from '../../data/repositories/InfanteRepository';
import {
  VacunaConRegistro,
  VacunaRepository,
  vacunaRepository,
} from '../../data/repositories/VacunaRepository';
import { EstadoVacuna } from '../models/types';
import { validacionService } from './ValidacionService';

export type { VacunaConRegistro } from '../../data/repositories/VacunaRepository';

export type EtapaVacunacion = '0–12 meses' | '12–24 meses' | '2–5 años';

export const ETAPAS_VACUNACION: readonly EtapaVacunacion[] = [
  '0–12 meses',
  '12–24 meses',
  '2–5 años',
];

export interface RegistrarAplicacionParams {
  idRegistroVacuna: number;
  fechaAplicacion: string;
  lote?: string | null;
  lugarAplicacion?: string | null;
  observaciones?: string | null;
  fechaNacimientoInfante?: string;
}

export interface AvanceEtapaVacuna {
  completados: number;
  total: number;
  porcentaje: number;
}

export interface AvanceVacunacion {
  completados: number;
  pendientes: number;
  total: number;
  porcentaje: number;
  porEtapa: Record<EtapaVacunacion, AvanceEtapaVacuna>;
}

export class VacunacionService {
  constructor(
    private readonly vacunas: VacunaRepository = vacunaRepository,
    private readonly infantes: InfanteRepository = infanteRepository
  ) {}

  public async listarEsquema(
    idInfante: number,
    etapa?: EtapaVacunacion | 'Todas',
    estado?: EstadoVacuna | 'Todas'
  ): Promise<VacunaConRegistro[]> {
    return this.vacunas.listarPorInfante(idInfante, {
      etapa: etapa && etapa !== 'Todas' ? etapa : undefined,
      estado: estado && estado !== 'Todas' ? estado : undefined,
    });
  }

  public async obtenerDetalle(idRegistroVacuna: number): Promise<VacunaConRegistro | null> {
    return this.vacunas.obtenerPorRegistroId(idRegistroVacuna);
  }

  public async registrarAplicacion(params: RegistrarAplicacionParams): Promise<VacunaConRegistro> {
    const fechaLimpia = params.fechaAplicacion.trim();

    return DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(async (db) => {
      const actual = await this.vacunas.obtenerPorRegistroId(params.idRegistroVacuna, db);
      if (!actual) {
        throw new Error('No se encontró la dosis de vacunación seleccionada.');
      }
      if (actual.estado === 'Aplicada') {
        throw new Error(
          'Esta dosis ya fue registrada como aplicada. Si necesitas cambiar un dato, utiliza "Corregir".'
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

      return this.vacunas.registrarAplicacion(
        params.idRegistroVacuna,
        {
          fechaAplicacion: fechaLimpia,
          lote: params.lote,
          lugarAplicacion: params.lugarAplicacion,
          observaciones: params.observaciones,
        },
        db
      );
    });
  }

  public async corregirAplicacion(params: RegistrarAplicacionParams): Promise<VacunaConRegistro> {
    const fechaLimpia = params.fechaAplicacion.trim();

    return DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(async (db) => {
      const actual = await this.vacunas.obtenerPorRegistroId(params.idRegistroVacuna, db);
      if (!actual) {
        throw new Error('No se encontró el registro de vacunación seleccionado.');
      }
      if (actual.estado !== 'Aplicada') {
        throw new Error('Solo se pueden corregir dosis que ya fueron aplicadas.');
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

      return this.vacunas.corregirAplicacion(
        params.idRegistroVacuna,
        {
          fechaAplicacion: fechaLimpia,
          lote: params.lote,
          lugarAplicacion: params.lugarAplicacion,
          observaciones: params.observaciones,
        },
        db
      );
    });
  }

  public async eliminarAplicacion(idRegistroVacuna: number): Promise<VacunaConRegistro> {
    return this.vacunas.eliminarAplicacion(idRegistroVacuna);
  }

  public async calcularAvance(idInfante: number): Promise<AvanceVacunacion> {
    const esquema = await this.vacunas.listarPorInfante(idInfante);
    const total = esquema.length;
    const completados = esquema.filter((item) => item.estado === 'Aplicada').length;
    const pendientes = total - completados;

    const porEtapa = {} as Record<EtapaVacunacion, AvanceEtapaVacuna>;
    for (const etapa of ETAPAS_VACUNACION) {
      const itemsEtapa = esquema.filter((item) => item.etapaEtiqueta === etapa);
      const totalEtapa = itemsEtapa.length;
      const compEtapa = itemsEtapa.filter((item) => item.estado === 'Aplicada').length;
      porEtapa[etapa] = {
        completados: compEtapa,
        total: totalEtapa,
        porcentaje: totalEtapa > 0 ? Math.round((compEtapa / totalEtapa) * 100) : 0,
      };
    }

    return {
      completados,
      pendientes,
      total,
      porcentaje: total > 0 ? Math.round((completados / total) * 100) : 0,
      porEtapa,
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
      throw new Error('No se encontró el perfil del infante asociado al registro.');
    }
    return infante.fechaNacimiento;
  }
}

export const vacunacionService = new VacunacionService();
