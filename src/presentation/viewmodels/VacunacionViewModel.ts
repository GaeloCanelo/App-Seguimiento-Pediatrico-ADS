/**
 * Capa 2: ViewModel del Módulo de Vacunación (CU-04 / RF-03).
 * Conecta las pantallas de vacunación con VacunacionService y ActiveInfantContext
 * para actualizar el esquema y el resumen global en < 1 s.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnticipacionDias } from '../../data/notifications/RecordatoriosManager';
import { calcularEdadActual, EstadoVacuna, Infante } from '../../domain/models/types';
import {
  EstadoRecordatorioVacuna,
  recordatorioVacunaService,
} from '../../domain/services/RecordatorioVacunaService';
import {
  AvanceEtapaVacuna,
  AvanceVacunacion,
  ETAPAS_VACUNACION,
  EtapaVacunacion,
  evaluarRestriccionesOrdenDosis,
  RestriccionesOrdenDosis,
  VacunaConRegistro,
  vacunacionService,
} from '../../domain/services/VacunacionService';
import { esFechaValidaIso, validacionService } from '../../domain/services/ValidacionService';
import { useActiveInfant } from '../context/ActiveInfantContext';

export type FiltroEstadoVacunaUI = 'Todas' | 'Pendientes' | 'Aplicadas';
export type FiltroEtapaVacunaUI = 'Todas' | EtapaVacunacion;

export const OPCIONES_ETAPA_VACUNA: readonly FiltroEtapaVacunaUI[] = [
  'Todas',
  ...ETAPAS_VACUNACION,
];

export const OPCIONES_ESTADO_VACUNA: readonly FiltroEstadoVacunaUI[] = [
  'Todas',
  'Pendientes',
  'Aplicadas',
];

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

export function formatearFechaClinica(fechaIso: string | null): string {
  if (!fechaIso) {
    return 'Sin fecha';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaIso)) {
    return fechaIso;
  }
  const [anio, mes, dia] = fechaIso.split('-');
  const nombreMes = MESES_CORTOS[Number(mes) - 1] ?? mes;
  return `${Number(dia)} ${nombreMes} ${anio}`;
}

export function formatearEdadRecomendada(meses: number): string {
  if (meses === 0) {
    return 'Al nacer';
  }
  if (meses < 24) {
    return meses === 1 ? '1 mes' : `${meses} meses`;
  }
  const anios = Math.floor(meses / 12);
  const resto = meses % 12;
  if (resto === 0) {
    return anios === 1 ? '1 año' : `${anios} años`;
  }
  return `${anios} años ${resto} m`;
}

export class VacunacionViewModel {
  public mapearEstadoFiltro(filtro: FiltroEstadoVacunaUI): EstadoVacuna | 'Todas' {
    if (filtro === 'Pendientes') return 'Pendiente';
    if (filtro === 'Aplicadas') return 'Aplicada';
    return 'Todas';
  }

  public validarFormularioAplicacion(params: {
    fechaAplicacion: string;
    fechaNacimientoInfante: string;
    fechaMinimaDosisPrevia?: string | null;
    fechaMaximaDosisSiguiente?: string | null;
  }): { valido: boolean; errores: Record<string, string> } {
    const errores: Record<string, string> = {};
    const fecha = params.fechaAplicacion.trim();
    const errorFecha = validacionService.validarFechaEvento(
      fecha,
      params.fechaNacimientoInfante
    );
    if (errorFecha) {
      errores.fechaAplicacion = errorFecha;
    } else if (
      params.fechaMinimaDosisPrevia &&
      fecha < params.fechaMinimaDosisPrevia.trim()
    ) {
      errores.fechaAplicacion = `No puede ser anterior a la dosis previa (${params.fechaMinimaDosisPrevia}).`;
    } else if (
      params.fechaMaximaDosisSiguiente &&
      fecha > params.fechaMaximaDosisSiguiente.trim()
    ) {
      errores.fechaAplicacion = `No puede ser posterior a la dosis siguiente (${params.fechaMaximaDosisSiguiente}).`;
    }
    return {
      valido: Object.keys(errores).length === 0,
      errores,
    };
  }

  public obtenerRestriccionesOrdenDosis(
    vacuna: VacunaConRegistro,
    esquema: VacunaConRegistro[]
  ): RestriccionesOrdenDosis {
    return evaluarRestriccionesOrdenDosis(vacuna, esquema);
  }

  public evaluarAdvertenciaEdadRecomendada(params: {
    fechaAplicacion: string;
    fechaNacimientoInfante: string;
    edadRecomendadaMeses: number;
  }): string | null {
    const fecha = params.fechaAplicacion.trim();
    const nac = params.fechaNacimientoInfante.trim();
    if (
      params.edadRecomendadaMeses <= 0 ||
      !esFechaValidaIso(fecha) ||
      !esFechaValidaIso(nac) ||
      fecha < nac
    ) {
      return null;
    }

    const edadEnAplicacion = calcularEdadActual(nac, new Date(`${fecha}T00:00:00`));
    if (edadEnAplicacion.mesesTotales >= params.edadRecomendadaMeses) {
      return null;
    }

    const edadRecomendadaTexto = formatearEdadRecomendada(params.edadRecomendadaMeses);
    return `Esta vacuna se recomienda a partir de ${edadRecomendadaTexto}. En la fecha elegida el infante tiene ${edadEnAplicacion.etiqueta}.`;
  }
}

export const vacunacionViewModel = new VacunacionViewModel();

export interface GuardarVacunaInput {
  idRegistroVacuna: number;
  fechaAplicacion: string;
  lote?: string | null;
  lugarAplicacion?: string | null;
  observaciones?: string | null;
}

export interface UseVacunacionViewModelResult {
  infanteActivo: Infante | null;
  esquemaCompleto: VacunaConRegistro[];
  dosisFiltradas: VacunaConRegistro[];
  avance: AvanceVacunacion;
  etapaSeleccionada: FiltroEtapaVacunaUI;
  estadoSeleccionado: FiltroEstadoVacunaUI;
  setEtapaSeleccionada: (etapa: FiltroEtapaVacunaUI) => void;
  setEstadoSeleccionado: (estado: FiltroEstadoVacunaUI) => void;
  limpiarFiltros: () => void;
  cargando: boolean;
  guardando: boolean;
  error: string | null;
  recargar: () => Promise<void>;
  obtenerDetalle: (idRegistroVacuna: number) => Promise<VacunaConRegistro | null>;
  registrarAplicacion: (input: GuardarVacunaInput) => Promise<VacunaConRegistro>;
  corregirAplicacion: (input: GuardarVacunaInput) => Promise<VacunaConRegistro>;
  eliminarAplicacion: (idRegistroVacuna: number) => Promise<VacunaConRegistro>;
  recordatorio: EstadoRecordatorioVacuna | null;
  recordatorioCargando: boolean;
  errorRecordatorio: string | null;
  alternarRecordatorio: (habilitado: boolean) => Promise<void>;
  cambiarAnticipacionRecordatorio: (dias: AnticipacionDias) => Promise<void>;
}

const AVANCE_VACIO: AvanceVacunacion = {
  completados: 0,
  pendientes: 0,
  total: 0,
  porcentaje: 0,
  porEtapa: {
    '0–12 meses': { completados: 0, total: 0, porcentaje: 0 },
    '12–24 meses': { completados: 0, total: 0, porcentaje: 0 },
    '2–5 años': { completados: 0, total: 0, porcentaje: 0 },
  },
};

function calcularAvanceVacunacionDesdeLista(esquema: VacunaConRegistro[]): AvanceVacunacion {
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

export function useVacunacionViewModel(): UseVacunacionViewModelResult {
  const { infanteActivo, recargar: recargarResumenGlobal } = useActiveInfant();
  const [esquemaCompleto, setEsquemaCompleto] = useState<VacunaConRegistro[]>([]);
  const [avance, setAvance] = useState<AvanceVacunacion>(AVANCE_VACIO);
  const [etapaSeleccionada, setEtapaSeleccionada] = useState<FiltroEtapaVacunaUI>('Todas');
  const [estadoSeleccionado, setEstadoSeleccionado] = useState<FiltroEstadoVacunaUI>('Todas');
  const [cargando, setCargando] = useState<boolean>(false);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [recordatorio, setRecordatorio] = useState<EstadoRecordatorioVacuna | null>(null);
  const [recordatorioCargando, setRecordatorioCargando] = useState<boolean>(false);
  const [errorRecordatorio, setErrorRecordatorio] = useState<string | null>(null);

  const requestSeqRef = useRef<number>(0);
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const cargarEsquema = useCallback(async () => {
    const seq = ++requestSeqRef.current;

    if (!infanteActivo) {
      setEsquemaCompleto([]);
      setAvance(AVANCE_VACIO);
      setRecordatorio(null);
      setErrorRecordatorio(null);
      setError(null);
      setCargando(false);
      return;
    }

    setCargando(true);
    setError(null);
    try {
      const lista = await vacunacionService.listarEsquema(infanteActivo.idInfante);
      if (!mountedRef.current || seq !== requestSeqRef.current) {
        return;
      }
      setEsquemaCompleto(lista);
      setAvance(calcularAvanceVacunacionDesdeLista(lista));

      try {
        const estadoRec = await recordatorioVacunaService.sincronizarSiActivo(
          infanteActivo,
          lista
        );
        if (mountedRef.current && seq === requestSeqRef.current) {
          setRecordatorio(estadoRec);
        }
      } catch {
        // Un fallo en notificaciones no bloquea el esquema clínico.
      }
    } catch (err) {
      if (!mountedRef.current || seq !== requestSeqRef.current) {
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'No fue posible cargar el esquema de vacunación.'
      );
    } finally {
      if (mountedRef.current && seq === requestSeqRef.current) {
        setCargando(false);
      }
    }
  }, [infanteActivo?.idInfante]);

  useEffect(() => {
    void cargarEsquema();
  }, [cargarEsquema]);

  const limpiarFiltros = useCallback(() => {
    setEtapaSeleccionada('Todas');
    setEstadoSeleccionado('Todas');
  }, []);

  const dosisFiltradas = useMemo(() => {
    const estadoDb = vacunacionViewModel.mapearEstadoFiltro(estadoSeleccionado);
    return esquemaCompleto.filter((item) => {
      if (etapaSeleccionada !== 'Todas' && item.etapaEtiqueta !== etapaSeleccionada) {
        return false;
      }
      if (estadoDb !== 'Todas' && item.estado !== estadoDb) {
        return false;
      }
      return true;
    });
  }, [esquemaCompleto, etapaSeleccionada, estadoSeleccionado]);

  const obtenerDetalle = useCallback(async (idRegistroVacuna: number) => {
    return vacunacionService.obtenerDetalle(idRegistroVacuna);
  }, []);

  const sincronizarDespuesDeCambio = useCallback(async () => {
    await Promise.all([cargarEsquema(), recargarResumenGlobal()]);
  }, [cargarEsquema, recargarResumenGlobal]);

  const registrarAplicacion = useCallback(
    async (input: GuardarVacunaInput) => {
      setGuardando(true);
      setError(null);
      try {
        const actualizado = await vacunacionService.registrarAplicacion({
          ...input,
          fechaNacimientoInfante: infanteActivo?.fechaNacimiento,
        });
        await sincronizarDespuesDeCambio();
        return actualizado;
      } catch (err) {
        const mensaje =
          err instanceof Error ? err.message : 'No se pudo registrar la aplicación.';
        setError(mensaje);
        throw err;
      } finally {
        setGuardando(false);
      }
    },
    [infanteActivo?.fechaNacimiento, sincronizarDespuesDeCambio]
  );

  const corregirAplicacion = useCallback(
    async (input: GuardarVacunaInput) => {
      setGuardando(true);
      setError(null);
      try {
        const actualizado = await vacunacionService.corregirAplicacion({
          ...input,
          fechaNacimientoInfante: infanteActivo?.fechaNacimiento,
        });
        await sincronizarDespuesDeCambio();
        return actualizado;
      } catch (err) {
        const mensaje =
          err instanceof Error ? err.message : 'No se pudo actualizar el registro.';
        setError(mensaje);
        throw err;
      } finally {
        setGuardando(false);
      }
    },
    [infanteActivo?.fechaNacimiento, sincronizarDespuesDeCambio]
  );

  const eliminarAplicacion = useCallback(
    async (idRegistroVacuna: number) => {
      setGuardando(true);
      setError(null);
      try {
        const revertido = await vacunacionService.eliminarAplicacion(idRegistroVacuna);
        await sincronizarDespuesDeCambio();
        return revertido;
      } catch (err) {
        const mensaje =
          err instanceof Error ? err.message : 'No se pudo eliminar la aplicación.';
        setError(mensaje);
        throw err;
      } finally {
        setGuardando(false);
      }
    },
    [sincronizarDespuesDeCambio]
  );

  const alternarRecordatorio = useCallback(
    async (habilitado: boolean) => {
      if (!infanteActivo) {
        return;
      }
      setRecordatorioCargando(true);
      setErrorRecordatorio(null);
      try {
        const estado = habilitado
          ? await recordatorioVacunaService.activarRecordatorio(
              infanteActivo,
              esquemaCompleto
            )
          : await recordatorioVacunaService.desactivarRecordatorio(
              infanteActivo,
              esquemaCompleto
            );
        if (mountedRef.current) {
          setRecordatorio(estado);
        }
      } catch (err) {
        if (mountedRef.current) {
          setErrorRecordatorio(
            err instanceof Error
              ? err.message
              : 'No se pudo actualizar el recordatorio local.'
          );
        }
      } finally {
        if (mountedRef.current) {
          setRecordatorioCargando(false);
        }
      }
    },
    [infanteActivo, esquemaCompleto]
  );

  const cambiarAnticipacionRecordatorio = useCallback(
    async (dias: AnticipacionDias) => {
      if (!infanteActivo) {
        return;
      }
      setRecordatorioCargando(true);
      setErrorRecordatorio(null);
      try {
        const estado = await recordatorioVacunaService.activarRecordatorio(
          infanteActivo,
          esquemaCompleto,
          dias
        );
        if (mountedRef.current) {
          setRecordatorio(estado);
        }
      } catch (err) {
        if (mountedRef.current) {
          setErrorRecordatorio(
            err instanceof Error
              ? err.message
              : 'No se pudo ajustar la anticipación del recordatorio.'
          );
        }
      } finally {
        if (mountedRef.current) {
          setRecordatorioCargando(false);
        }
      }
    },
    [infanteActivo, esquemaCompleto]
  );

  return {
    infanteActivo,
    esquemaCompleto,
    dosisFiltradas,
    avance,
    etapaSeleccionada,
    estadoSeleccionado,
    setEtapaSeleccionada,
    setEstadoSeleccionado,
    limpiarFiltros,
    cargando,
    guardando,
    error,
    recargar: cargarEsquema,
    obtenerDetalle,
    registrarAplicacion,
    corregirAplicacion,
    eliminarAplicacion,
    recordatorio,
    recordatorioCargando,
    errorRecordatorio,
    alternarRecordatorio,
    cambiarAnticipacionRecordatorio,
  };
}
