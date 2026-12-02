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
import { LIMITES_TEXTO, validacionService } from './ValidacionService';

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

export interface RestriccionesOrdenDosis {
  bloqueadoPorDosisPreviaPendiente: boolean;
  dosisPreviaPendienteNumero: number | null;
  mensajeBloqueo: string | null;
  fechaMinimaAplicacion: string | null;
  fechaMaximaAplicacion: string | null;
}

export function evaluarRestriccionesOrdenDosis(
  vacunaActual: VacunaConRegistro,
  esquema: VacunaConRegistro[]
): RestriccionesOrdenDosis {
  const dosisMismaVacuna = esquema
    .filter((item) => item.nombreVacuna === vacunaActual.nombreVacuna)
    .sort((a, b) => a.numeroDosis - b.numeroDosis);

  const anteriores = dosisMismaVacuna.filter(
    (item) => item.numeroDosis < vacunaActual.numeroDosis
  );
  const prevInmediata = anteriores.length > 0 ? anteriores[anteriores.length - 1] : null;
  const primeraPendientePrevia = anteriores.find((item) => item.estado !== 'Aplicada') ?? null;

  const siguientesAplicadas = dosisMismaVacuna.filter(
    (item) =>
      item.numeroDosis > vacunaActual.numeroDosis &&
      item.estado === 'Aplicada' &&
      Boolean(item.fechaAplicacion)
  );
  const nextAplicada = siguientesAplicadas.length > 0 ? siguientesAplicadas[0] : null;

  const bloqueadoPorDosisPreviaPendiente =
    vacunaActual.estado !== 'Aplicada' && primeraPendientePrevia !== null;

  const mensajeBloqueo = bloqueadoPorDosisPreviaPendiente && primeraPendientePrevia
    ? `Primero debes registrar la dosis ${primeraPendientePrevia.numeroDosis} de ${vacunaActual.nombreVacuna} antes de registrar la dosis ${vacunaActual.numeroDosis}.`
    : null;

  const fechaMinimaAplicacion =
    prevInmediata && prevInmediata.estado === 'Aplicada' && prevInmediata.fechaAplicacion
      ? prevInmediata.fechaAplicacion
      : null;

  const fechaMaximaAplicacion = nextAplicada?.fechaAplicacion ?? null;

  return {
    bloqueadoPorDosisPreviaPendiente,
    dosisPreviaPendienteNumero: primeraPendientePrevia?.numeroDosis ?? null,
    mensajeBloqueo,
    fechaMinimaAplicacion,
    fechaMaximaAplicacion,
  };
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
    return this.aplicarActualizacion('registrar', params);
  }

  public async corregirAplicacion(params: RegistrarAplicacionParams): Promise<VacunaConRegistro> {
    return this.aplicarActualizacion('corregir', params);
  }

  private async aplicarActualizacion(
    modo: 'registrar' | 'corregir',
    params: RegistrarAplicacionParams
  ): Promise<VacunaConRegistro> {
    const fechaLimpia = params.fechaAplicacion.trim();
    this.validarTextosOpcionales(params);

    return DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(async (db) => {
      const actual = await this.vacunas.obtenerPorRegistroId(params.idRegistroVacuna, db);
      if (!actual) {
        throw new Error(
          modo === 'registrar'
            ? 'No se encontró la dosis de vacunación seleccionada.'
            : 'No se encontró el registro de vacunación seleccionado.'
        );
      }
      if (modo === 'registrar' && actual.estado === 'Aplicada') {
        throw new Error(
          'Esta dosis ya fue registrada como aplicada. Si necesitas cambiar un dato, utiliza "Corregir".'
        );
      }
      if (modo === 'corregir' && actual.estado !== 'Aplicada') {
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

      const esquemaInfante = await this.vacunas.listarPorInfante(
        actual.idInfante,
        undefined,
        db
      );
      const dosisMismaVacuna = esquemaInfante
        .filter((item) => item.nombreVacuna === actual.nombreVacuna)
        .sort((a, b) => a.numeroDosis - b.numeroDosis);

      const anteriores = dosisMismaVacuna.filter(
        (item) => item.numeroDosis < actual.numeroDosis
      );
      const pendientePrevia = anteriores.find((item) => item.estado !== 'Aplicada');
      if (pendientePrevia) {
        throw new Error(
          `Primero debes registrar la dosis ${pendientePrevia.numeroDosis} de ${actual.nombreVacuna} antes de registrar la dosis ${actual.numeroDosis}.`
        );
      }

      const prevInmediata =
        anteriores.length > 0 ? anteriores[anteriores.length - 1] : null;
      if (
        prevInmediata &&
        prevInmediata.estado === 'Aplicada' &&
        prevInmediata.fechaAplicacion &&
        fechaLimpia < prevInmediata.fechaAplicacion
      ) {
        throw new Error(
          `La fecha de la dosis ${actual.numeroDosis} de ${actual.nombreVacuna} (${fechaLimpia}) no puede ser anterior a la dosis ${prevInmediata.numeroDosis} (${prevInmediata.fechaAplicacion}).`
        );
      }

      const siguienteAplicada = dosisMismaVacuna.find(
        (item) =>
          item.numeroDosis > actual.numeroDosis &&
          item.estado === 'Aplicada' &&
          Boolean(item.fechaAplicacion)
      );
      if (
        siguienteAplicada?.fechaAplicacion &&
        fechaLimpia > siguienteAplicada.fechaAplicacion
      ) {
        throw new Error(
          `La fecha de la dosis ${actual.numeroDosis} de ${actual.nombreVacuna} (${fechaLimpia}) no puede ser posterior a la dosis ${siguienteAplicada.numeroDosis} (${siguienteAplicada.fechaAplicacion}).`
        );
      }

      const payload = {
        fechaAplicacion: fechaLimpia,
        lote: params.lote,
        lugarAplicacion: params.lugarAplicacion,
        observaciones: params.observaciones,
      };

      return modo === 'registrar'
        ? this.vacunas.registrarAplicacion(params.idRegistroVacuna, payload, db)
        : this.vacunas.corregirAplicacion(params.idRegistroVacuna, payload, db);
    });
  }

  private validarTextosOpcionales(params: RegistrarAplicacionParams): void {
    const errores = [
      params.lote
        ? validacionService.validarTextoOpcionalConLimite(
            params.lote,
            LIMITES_TEXTO.loteVacuna,
            'El lote'
          )
        : null,
      params.lugarAplicacion
        ? validacionService.validarTextoOpcionalConLimite(
            params.lugarAplicacion,
            LIMITES_TEXTO.lugarVacuna,
            'El lugar de aplicación'
          )
        : null,
      params.observaciones
        ? validacionService.validarTextoOpcionalConLimite(
            params.observaciones,
            LIMITES_TEXTO.observaciones,
            'Las observaciones'
          )
        : null,
    ].filter((err): err is string => Boolean(err));

    if (errores.length > 0) {
      throw new Error(errores[0]);
    }
  }

  public async eliminarAplicacion(idRegistroVacuna: number): Promise<VacunaConRegistro> {
    return DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(async (db) => {
      const actual = await this.vacunas.obtenerPorRegistroId(idRegistroVacuna, db);
      if (!actual) {
        throw new Error('No se encontró el registro de vacunación a revertir.');
      }

      const esquemaInfante = await this.vacunas.listarPorInfante(
        actual.idInfante,
        undefined,
        db
      );
      const siguienteAplicada = esquemaInfante
        .filter(
          (item) =>
            item.nombreVacuna === actual.nombreVacuna &&
            item.numeroDosis > actual.numeroDosis &&
            item.estado === 'Aplicada'
        )
        .sort((a, b) => a.numeroDosis - b.numeroDosis)[0];

      if (siguienteAplicada) {
        throw new Error(
          `No puedes revertir la dosis ${actual.numeroDosis} de ${actual.nombreVacuna} mientras la dosis ${siguienteAplicada.numeroDosis} siga marcada como Aplicada.`
        );
      }

      return this.vacunas.eliminarAplicacion(idRegistroVacuna, db);
    });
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
    const explicita = fechaNacimientoExplicita?.trim();
    if (explicita) {
      return explicita;
    }
    const infante = await this.infantes.obtenerPorId(idInfante, db);
    if (!infante) {
      throw new Error('No se encontró el perfil del infante asociado al registro.');
    }
    return infante.fechaNacimiento;
  }
}

export const vacunacionService = new VacunacionService();
