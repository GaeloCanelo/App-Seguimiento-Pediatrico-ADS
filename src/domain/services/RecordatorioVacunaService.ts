/**
 * Servicio de dominio para calcular la próxima vacuna aplicable y coordinar
 * recordatorios locales respetando el orden estricto de dosis (CU-04).
 */

import {
  AnticipacionDias,
  recordatoriosManager,
} from '../../data/notifications/RecordatoriosManager';
import { Infante } from '../models/types';
import {
  evaluarRestriccionesOrdenDosis,
  VacunaConRegistro,
} from './VacunacionService';
import { esFechaValidaIso, hoyIso } from './ValidacionService';

function parsearFechaIsoLocal(
  fechaIso: string
): { anio: number; mes: number; dia: number } | null {
  if (!esFechaValidaIso(fechaIso)) {
    return null;
  }
  const [anio, mes, dia] = fechaIso.split('-').map(Number);
  return { anio, mes, dia };
}

export interface ProximaVacunaPlan {
  vacuna: VacunaConRegistro;
  fechaObjetivoIso: string;
  yaVencida: boolean;
}

export interface EstadoRecordatorioVacuna {
  habilitado: boolean;
  diasAntes: AnticipacionDias;
  proximaVacuna: ProximaVacunaPlan | null;
  fechaProgramadaIso: string | null;
  notificationId: string | null;
}

function formatearIsoLocal(anio: number, mes: number, dia: number): string {
  const m = String(mes).padStart(2, '0');
  const d = String(dia).padStart(2, '0');
  return `${anio}-${m}-${d}`;
}

/**
 * Suma meses calendáricos sobre una fecha YYYY-MM-DD conservando el día
 * o ajustándolo al último día válido del mes destino.
 */
export function agregarMesesIso(fechaIso: string, meses: number): string {
  const parsed = parsearFechaIsoLocal(fechaIso);
  if (!parsed) {
    return hoyIso();
  }
  const totalMeses = parsed.anio * 12 + (parsed.mes - 1) + meses;
  const anioDestino = Math.floor(totalMeses / 12);
  const mesDestino = (totalMeses % 12) + 1;
  const ultimoDiaMes = new Date(anioDestino, mesDestino, 0).getDate();
  const diaDestino = Math.min(parsed.dia, ultimoDiaMes);
  return formatearIsoLocal(anioDestino, mesDestino, diaDestino);
}

/**
 * Resta días calendáricos sobre una fecha YYYY-MM-DD sin desfases de zona horaria.
 */
export function restarDiasIso(fechaIso: string, dias: number): string {
  const parsed = parsearFechaIsoLocal(fechaIso);
  if (!parsed) {
    return hoyIso();
  }
  const date = new Date(parsed.anio, parsed.mes - 1, parsed.dia);
  date.setDate(date.getDate() - dias);
  return formatearIsoLocal(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

function crearFechaNueveAm(fechaIso: string): Date {
  const parsed = parsearFechaIsoLocal(fechaIso);
  if (!parsed) {
    const manana = new Date();
    manana.setDate(manana.getDate() + 1);
    manana.setHours(9, 0, 0, 0);
    return manana;
  }
  return new Date(parsed.anio, parsed.mes - 1, parsed.dia, 9, 0, 0, 0);
}

/**
 * Selecciona la siguiente dosis pendiente cuyo prerrequisito de dosis previas ya se cumplió.
 */
export function obtenerProximaVacunaAccionable(
  infante: Infante,
  esquema: VacunaConRegistro[]
): ProximaVacunaPlan | null {
  const hoy = hoyIso();
  const candidatas = esquema
    .filter((item) => item.estado === 'Pendiente')
    .filter(
      (item) =>
        !evaluarRestriccionesOrdenDosis(item, esquema).bloqueadoPorDosisPreviaPendiente
    )
    .map((vacuna) => {
      const fechaObjetivoIso = agregarMesesIso(
        infante.fechaNacimiento,
        vacuna.edadRecomendadaMeses
      );
      return {
        vacuna,
        fechaObjetivoIso,
        yaVencida: fechaObjetivoIso < hoy,
      };
    });

  if (candidatas.length === 0) {
    return null;
  }

  candidatas.sort((a, b) => {
    if (a.vacuna.edadRecomendadaMeses !== b.vacuna.edadRecomendadaMeses) {
      return a.vacuna.edadRecomendadaMeses - b.vacuna.edadRecomendadaMeses;
    }
    if (a.vacuna.numeroDosis !== b.vacuna.numeroDosis) {
      return a.vacuna.numeroDosis - b.vacuna.numeroDosis;
    }
    return a.vacuna.idVacuna - b.vacuna.idVacuna;
  });

  return candidatas[0];
}

/**
 * Calcula la fecha/hora exacta del recordatorio (09:00 h local).
 * Si la fecha ideal ya quedó atrás o ya pasaron las 09:00 h de hoy, ajusta a mañana 09:00 h.
 */
export function calcularFechaDisparoRecordatorio(
  fechaObjetivoIso: string,
  diasAntes: AnticipacionDias,
  ahora: Date = new Date()
): { fechaIso: string; fechaDisparo: Date; ajustadaAManana: boolean } {
  const idealIso = restarDiasIso(fechaObjetivoIso, diasAntes);
  const idealDate = crearFechaNueveAm(idealIso);

  if (idealDate.getTime() > ahora.getTime()) {
    return {
      fechaIso: idealIso,
      fechaDisparo: idealDate,
      ajustadaAManana: false,
    };
  }

  const manana = new Date(ahora);
  manana.setDate(manana.getDate() + 1);
  manana.setHours(9, 0, 0, 0);

  return {
    fechaIso: formatearIsoLocal(manana.getFullYear(), manana.getMonth() + 1, manana.getDate()),
    fechaDisparo: manana,
    ajustadaAManana: true,
  };
}

function construirContenidoNotificacion(
  infante: Infante,
  plan: ProximaVacunaPlan
): { title: string; body: string } {
  const prefijo = plan.yaVencida
    ? 'Vacuna pendiente de seguimiento'
    : 'Próxima vacuna recomendada';
  return {
    title: `${prefijo}: ${plan.vacuna.nombreVacuna}`,
    body: `${infante.nombreCompleto} · Dosis ${plan.vacuna.numeroDosis} (fecha sugerida: ${plan.fechaObjetivoIso}).`,
  };
}

export const recordatorioVacunaService = {
  async obtenerEstado(
    infante: Infante,
    esquema: VacunaConRegistro[]
  ): Promise<EstadoRecordatorioVacuna> {
    const guardado = await recordatoriosManager.obtenerPorInfante(infante.idInfante);
    const proximaVacuna = obtenerProximaVacunaAccionable(infante, esquema);

    return {
      habilitado: guardado.habilitado,
      diasAntes: guardado.diasAntes,
      proximaVacuna,
      fechaProgramadaIso: guardado.habilitado ? guardado.fechaProgramadaIso : null,
      notificationId: guardado.habilitado ? guardado.notificationId : null,
    };
  },

  async activarRecordatorio(
    infante: Infante,
    esquema: VacunaConRegistro[],
    diasAntes?: AnticipacionDias
  ): Promise<EstadoRecordatorioVacuna> {
    const permitido = await recordatoriosManager.solicitarPermisoLocal();
    if (!permitido) {
      throw new Error(
        'Activa el permiso de notificaciones en tu dispositivo para programar recordatorios locales.'
      );
    }

    const actual = await recordatoriosManager.obtenerPorInfante(infante.idInfante);
    const anticipacion = diasAntes ?? actual.diasAntes;
    const proximaVacuna = obtenerProximaVacunaAccionable(infante, esquema);

    await recordatoriosManager.cancelarNotificacion(actual.notificationId);

    if (!proximaVacuna) {
      await recordatoriosManager.guardarPorInfante(infante.idInfante, {
        habilitado: true,
        diasAntes: anticipacion,
        notificationId: null,
        idRegistroVacuna: null,
        fechaProgramadaIso: null,
      });
      return {
        habilitado: true,
        diasAntes: anticipacion,
        proximaVacuna: null,
        fechaProgramadaIso: null,
        notificationId: null,
      };
    }

    const disparo = calcularFechaDisparoRecordatorio(
      proximaVacuna.fechaObjetivoIso,
      anticipacion
    );
    const contenido = construirContenidoNotificacion(infante, proximaVacuna);

    const notificationId = await recordatoriosManager.programarRecordatorioFecha({
      title: contenido.title,
      body: contenido.body,
      triggerDate: disparo.fechaDisparo,
      data: {
        idInfante: infante.idInfante,
        idRegistroVacuna: proximaVacuna.vacuna.idRegistroVacuna,
      },
    });

    await recordatoriosManager.guardarPorInfante(infante.idInfante, {
      habilitado: true,
      diasAntes: anticipacion,
      notificationId,
      idRegistroVacuna: proximaVacuna.vacuna.idRegistroVacuna,
      fechaProgramadaIso: disparo.fechaIso,
    });

    return {
      habilitado: true,
      diasAntes: anticipacion,
      proximaVacuna,
      fechaProgramadaIso: disparo.fechaIso,
      notificationId,
    };
  },

  async desactivarRecordatorio(
    infante: Infante,
    esquema: VacunaConRegistro[]
  ): Promise<EstadoRecordatorioVacuna> {
    const actual = await recordatoriosManager.obtenerPorInfante(infante.idInfante);
    await recordatoriosManager.cancelarNotificacion(actual.notificationId);

    await recordatoriosManager.guardarPorInfante(infante.idInfante, {
      habilitado: false,
      diasAntes: actual.diasAntes,
      notificationId: null,
      idRegistroVacuna: null,
      fechaProgramadaIso: null,
    });

    return {
      habilitado: false,
      diasAntes: actual.diasAntes,
      proximaVacuna: obtenerProximaVacunaAccionable(infante, esquema),
      fechaProgramadaIso: null,
      notificationId: null,
    };
  },

  async sincronizarSiActivo(
    infante: Infante,
    esquema: VacunaConRegistro[]
  ): Promise<EstadoRecordatorioVacuna> {
    const actual = await recordatoriosManager.obtenerPorInfante(infante.idInfante);
    const proximaVacuna = obtenerProximaVacunaAccionable(infante, esquema);

    if (!actual.habilitado) {
      return {
        habilitado: false,
        diasAntes: actual.diasAntes,
        proximaVacuna,
        fechaProgramadaIso: null,
        notificationId: null,
      };
    }

    const tienePermiso = await recordatoriosManager.tienePermisoLocal();
    if (!tienePermiso) {
      return {
        habilitado: true,
        diasAntes: actual.diasAntes,
        proximaVacuna,
        fechaProgramadaIso: actual.fechaProgramadaIso,
        notificationId: actual.notificationId,
      };
    }

    const disparo = proximaVacuna
      ? calcularFechaDisparoRecordatorio(proximaVacuna.fechaObjetivoIso, actual.diasAntes)
      : null;

    // Evitamos reprogramar innecesariamente si ya apunta a la misma dosis y misma fecha.
    if (
      proximaVacuna &&
      disparo &&
      actual.notificationId &&
      actual.idRegistroVacuna === proximaVacuna.vacuna.idRegistroVacuna &&
      actual.fechaProgramadaIso === disparo.fechaIso
    ) {
      return {
        habilitado: true,
        diasAntes: actual.diasAntes,
        proximaVacuna,
        fechaProgramadaIso: actual.fechaProgramadaIso,
        notificationId: actual.notificationId,
      };
    }

    await recordatoriosManager.cancelarNotificacion(actual.notificationId);

    if (!proximaVacuna || !disparo) {
      await recordatoriosManager.guardarPorInfante(infante.idInfante, {
        habilitado: true,
        diasAntes: actual.diasAntes,
        notificationId: null,
        idRegistroVacuna: null,
        fechaProgramadaIso: null,
      });
      return {
        habilitado: true,
        diasAntes: actual.diasAntes,
        proximaVacuna: null,
        fechaProgramadaIso: null,
        notificationId: null,
      };
    }

    const contenido = construirContenidoNotificacion(infante, proximaVacuna);
    const notificationId = await recordatoriosManager.programarRecordatorioFecha({
      title: contenido.title,
      body: contenido.body,
      triggerDate: disparo.fechaDisparo,
      data: {
        idInfante: infante.idInfante,
        idRegistroVacuna: proximaVacuna.vacuna.idRegistroVacuna,
      },
    });

    await recordatoriosManager.guardarPorInfante(infante.idInfante, {
      habilitado: true,
      diasAntes: actual.diasAntes,
      notificationId,
      idRegistroVacuna: proximaVacuna.vacuna.idRegistroVacuna,
      fechaProgramadaIso: disparo.fechaIso,
    });

    return {
      habilitado: true,
      diasAntes: actual.diasAntes,
      proximaVacuna,
      fechaProgramadaIso: disparo.fechaIso,
      notificationId,
    };
  },
};
