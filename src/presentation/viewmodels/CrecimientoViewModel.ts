/**
 * Capa 2: ViewModel del Módulo 2 (Crecimiento, Somatometría y Gráficas Descriptivas).
 * Conecta las vistas con CrecimientoService y ActiveInfantContext para reflejar
 * cambios en historial, gráfica y resumen global en < 1 s.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  calcularEdadActual,
  Infante,
  MedicionSomatometrica,
  MetricaCrecimiento,
} from '../../domain/models/types';
import {
  crecimientoService,
  EntradaMedicionTexto,
  MedicionDuplicadaError,
  PeriodoGrafica,
  ResultadoGuardadoMedicion,
  SerieGraficaCrecimiento,
} from '../../domain/services/CrecimientoService';
import {
  hoyIso,
  ResultadoValidacion,
} from '../../domain/services/ValidacionService';
import { useActiveInfant } from '../context/ActiveInfantContext';

export { MedicionDuplicadaError };
export type {
  EntradaMedicionTexto,
  PeriodoGrafica,
  PuntoGraficaCrecimiento,
  ResultadoGuardadoMedicion,
  SerieGraficaCrecimiento,
} from '../../domain/services/CrecimientoService';

export interface OpcionMetrica {
  key: MetricaCrecimiento;
  label: string;
  shortLabel: string;
  unit: 'kg' | 'cm';
}

export interface OpcionPeriodo {
  key: PeriodoGrafica;
  label: string;
}

export const OPCIONES_METRICA: readonly OpcionMetrica[] = [
  { key: 'peso', label: 'Peso', shortLabel: 'Peso', unit: 'kg' },
  { key: 'talla', label: 'Talla / Longitud', shortLabel: 'Talla', unit: 'cm' },
  { key: 'perimetro', label: 'Perímetro cefálico', shortLabel: 'P. cefálico', unit: 'cm' },
];

export const OPCIONES_PERIODO: readonly OpcionPeriodo[] = [
  { key: 'todo', label: 'Todo' },
  { key: '3m', label: '3 meses' },
  { key: '6m', label: '6 meses' },
  { key: 'personalizado', label: 'Rango' },
];

const MESES_LEGIBLES = [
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

export function formatearFechaMedicion(fechaIso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaIso)) {
    return fechaIso;
  }
  const [anio, mes, dia] = fechaIso.split('-');
  const nombreMes = MESES_LEGIBLES[Number(mes) - 1] ?? mes;
  return `${Number(dia)} ${nombreMes} ${anio}`;
}

export function formatearNumeroMedicion(valor: number, decimalesMax = 2): string {
  if (!Number.isFinite(valor)) {
    return '0';
  }
  const factor = Math.pow(10, decimalesMax);
  const redondeado = Math.round(valor * factor) / factor;
  return Number.isInteger(redondeado)
    ? String(redondeado)
    : redondeado.toFixed(decimalesMax).replace(/\.?0+$/, '');
}

export function formatearValorMetrica(
  valor: number,
  metrica: MetricaCrecimiento
): string {
  const unidad = metrica === 'peso' ? 'kg' : 'cm';
  return `${formatearNumeroMedicion(valor, 2)} ${unidad}`;
}

export function calcularEdadEnMedicion(
  fechaNacimientoIso: string,
  fechaMedicionIso: string
): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaMedicionIso)) {
    return '';
  }
  const ref = new Date(`${fechaMedicionIso}T00:00:00`);
  if (Number.isNaN(ref.getTime())) {
    return '';
  }
  return calcularEdadActual(fechaNacimientoIso, ref).etiqueta;
}

export interface DiferenciaMedicion {
  deltaPeso: number;
  deltaTalla: number;
  deltaPerimetro: number;
}

export function calcularDiferenciaMedicion(
  actual: MedicionSomatometrica,
  anterior: MedicionSomatometrica | null
): DiferenciaMedicion | null {
  if (!anterior) {
    return null;
  }
  return {
    deltaPeso: Number((actual.pesoKg - anterior.pesoKg).toFixed(2)),
    deltaTalla: Number((actual.tallaCm - anterior.tallaCm).toFixed(2)),
    deltaPerimetro: Number(
      (actual.perimetroCefalicoCm - anterior.perimetroCefalicoCm).toFixed(2)
    ),
  };
}

export function formatearDelta(valor: number, unidad: 'kg' | 'cm'): string {
  const signo = valor > 0 ? '+' : valor < 0 ? '-' : '';
  return `${signo}${formatearNumeroMedicion(Math.abs(valor), 2)} ${unidad}`;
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

export class CrecimientoViewModel {
  public validarFormulario(
    fechaNacimientoInfante: string,
    entrada: EntradaMedicionTexto
  ): ResultadoValidacion {
    return crecimientoService.validarEntradaMedicion({
      fechaNacimientoInfante,
      ...entrada,
    });
  }

  public resolverRangoFechas(
    periodo: PeriodoGrafica,
    fechaInicioPersonalizada?: string,
    fechaFinPersonalizada?: string
  ): { inicio?: string; fin?: string } {
    const hoy = hoyIso();
    if (periodo === '3m') {
      return { inicio: restarMesesIso(hoy, 3), fin: hoy };
    }
    if (periodo === '6m') {
      return { inicio: restarMesesIso(hoy, 6), fin: hoy };
    }
    if (periodo === 'personalizado') {
      return {
        inicio: fechaInicioPersonalizada?.trim() || undefined,
        fin: fechaFinPersonalizada?.trim() || undefined,
      };
    }
    return {};
  }
}

export const crecimientoViewModel = new CrecimientoViewModel();

const SERIE_VACIA: SerieGraficaCrecimiento = {
  metrica: 'peso',
  periodo: 'todo',
  etiquetaMetrica: 'Peso',
  unidad: 'kg',
  puntos: [],
  minValor: null,
  maxValor: null,
  ultimoPunto: null,
  fechaInicio: null,
  fechaFin: null,
};

export interface UseCrecimientoViewModelResult {
  infanteActivo: Infante | null;
  historial: MedicionSomatometrica[];
  historialCompleto: MedicionSomatometrica[];
  totalMediciones: number;
  ultimaMedicion: MedicionSomatometrica | null;
  serieGrafica: SerieGraficaCrecimiento;
  metrica: MetricaCrecimiento;
  periodo: PeriodoGrafica;
  fechaInicioFiltro: string;
  fechaFinFiltro: string;
  cargando: boolean;
  guardando: boolean;
  error: string | null;
  setMetrica: (metrica: MetricaCrecimiento) => void;
  setPeriodo: (periodo: PeriodoGrafica) => void;
  aplicarRangoPersonalizado: (inicio: string, fin: string) => void;
  limpiarFiltros: () => void;
  cargarDatos: () => Promise<void>;
  validarFormulario: (entrada: EntradaMedicionTexto) => ResultadoValidacion;
  verificarDuplicadoPorFecha: (
    fechaMedicion: string,
    excluirIdMedicion?: number
  ) => Promise<MedicionSomatometrica | null>;
  obtenerMedicion: (idMedicion: number) => Promise<MedicionSomatometrica | null>;
  registrarMedicion: (
    entrada: EntradaMedicionTexto
  ) => Promise<ResultadoGuardadoMedicion>;
  editarMedicion: (
    idMedicion: number,
    entrada: EntradaMedicionTexto
  ) => Promise<ResultadoGuardadoMedicion>;
  eliminarMedicion: (idMedicion: number) => Promise<void>;
}

export function useCrecimientoViewModel(): UseCrecimientoViewModelResult {
  const { infanteActivo, resumenActivo, recargar } = useActiveInfant();
  const idInfanteActivo = infanteActivo?.idInfante ?? null;

  const [historialCompleto, setHistorialCompleto] = useState<MedicionSomatometrica[]>([]);
  const [historial, setHistorial] = useState<MedicionSomatometrica[]>([]);
  const [serieGrafica, setSerieGrafica] = useState<SerieGraficaCrecimiento>(SERIE_VACIA);
  const [metrica, setMetrica] = useState<MetricaCrecimiento>('peso');
  const [periodo, setPeriodo] = useState<PeriodoGrafica>('todo');
  const [fechaInicioFiltro, setFechaInicioFiltro] = useState<string>('');
  const [fechaFinFiltro, setFechaFinFiltro] = useState<string>('');
  const [infanteCargadoId, setInfanteCargadoId] = useState<number | null>(null);
  const [cargando, setCargando] = useState<boolean>(true);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const requestSeqRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const cargarDatos = useCallback(async () => {
    const seq = ++requestSeqRef.current;

    if (!idInfanteActivo) {
      setHistorialCompleto([]);
      setHistorial([]);
      setSerieGrafica({
        ...SERIE_VACIA,
        metrica,
        periodo,
        etiquetaMetrica:
          OPCIONES_METRICA.find((m) => m.key === metrica)?.label ?? 'Peso',
        unidad: metrica === 'peso' ? 'kg' : 'cm',
      });
      setInfanteCargadoId(null);
      setError(null);
      setCargando(false);
      return;
    }

    setCargando(true);
    setError(null);

    try {
      const rango = crecimientoViewModel.resolverRangoFechas(
        periodo,
        fechaInicioFiltro,
        fechaFinFiltro
      );

      const [completo, filtrado, serie] = await Promise.all([
        crecimientoService.listarHistorial(idInfanteActivo),
        crecimientoService.listarHistorial(
          idInfanteActivo,
          rango.inicio,
          rango.fin
        ),
        crecimientoService.obtenerSerieGrafica(
          idInfanteActivo,
          metrica,
          periodo,
          fechaInicioFiltro,
          fechaFinFiltro
        ),
      ]);

      if (!mountedRef.current || seq !== requestSeqRef.current) {
        return;
      }

      setHistorialCompleto(completo);
      setHistorial(filtrado);
      setSerieGrafica(serie);
      setInfanteCargadoId(idInfanteActivo);
    } catch (err) {
      if (!mountedRef.current || seq !== requestSeqRef.current) {
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar el historial de crecimiento.'
      );
    } finally {
      if (mountedRef.current && seq === requestSeqRef.current) {
        setCargando(false);
      }
    }
  }, [
    idInfanteActivo,
    metrica,
    periodo,
    fechaInicioFiltro,
    fechaFinFiltro,
  ]);

  useEffect(() => {
    void cargarDatos();
  }, [cargarDatos]);

  const aplicarRangoPersonalizado = useCallback((inicio: string, fin: string) => {
    setFechaInicioFiltro(inicio);
    setFechaFinFiltro(fin);
    setPeriodo('personalizado');
  }, []);

  const limpiarFiltros = useCallback(() => {
    setFechaInicioFiltro('');
    setFechaFinFiltro('');
    setPeriodo('todo');
  }, []);

  const validarFormulario = useCallback(
    (entrada: EntradaMedicionTexto): ResultadoValidacion => {
      return crecimientoViewModel.validarFormulario(
        infanteActivo?.fechaNacimiento ?? '',
        entrada
      );
    },
    [infanteActivo?.fechaNacimiento]
  );

  const verificarDuplicadoPorFecha = useCallback(
    async (
      fechaMedicion: string,
      excluirIdMedicion?: number
    ): Promise<MedicionSomatometrica | null> => {
      if (!infanteActivo) {
        return null;
      }
      return crecimientoService.verificarDuplicadoPorFecha(
        infanteActivo.idInfante,
        fechaMedicion,
        excluirIdMedicion
      );
    },
    [infanteActivo]
  );

  const obtenerMedicion = useCallback(async (idMedicion: number) => {
    return crecimientoService.obtenerMedicion(idMedicion);
  }, []);

  const registrarMedicion = useCallback(
    async (entrada: EntradaMedicionTexto): Promise<ResultadoGuardadoMedicion> => {
      if (!infanteActivo) {
        throw new Error('Selecciona un perfil de infante antes de registrar mediciones.');
      }
      setGuardando(true);
      setError(null);
      try {
        const resultado = await crecimientoService.registrarMedicion({
          idInfante: infanteActivo.idInfante,
          fechaNacimientoInfante: infanteActivo.fechaNacimiento,
          ...entrada,
        });
        await Promise.all([cargarDatos(), recargar()]);
        return resultado;
      } catch (err) {
        if (!(err instanceof MedicionDuplicadaError)) {
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudo guardar la medición.'
          );
        }
        throw err;
      } finally {
        setGuardando(false);
      }
    },
    [infanteActivo, cargarDatos, recargar]
  );

  const editarMedicion = useCallback(
    async (
      idMedicion: number,
      entrada: EntradaMedicionTexto
    ): Promise<ResultadoGuardadoMedicion> => {
      if (!infanteActivo) {
        throw new Error('Selecciona un perfil de infante antes de editar mediciones.');
      }
      setGuardando(true);
      setError(null);
      try {
        const resultado = await crecimientoService.editarMedicion({
          idMedicion,
          fechaNacimientoInfante: infanteActivo.fechaNacimiento,
          ...entrada,
        });
        await Promise.all([cargarDatos(), recargar()]);
        return resultado;
      } catch (err) {
        if (!(err instanceof MedicionDuplicadaError)) {
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudo actualizar la medición.'
          );
        }
        throw err;
      } finally {
        setGuardando(false);
      }
    },
    [infanteActivo, cargarDatos, recargar]
  );

  const eliminarMedicion = useCallback(
    async (idMedicion: number): Promise<void> => {
      setGuardando(true);
      setError(null);
      try {
        await crecimientoService.eliminarMedicion(idMedicion);
        setHistorialCompleto((prev) => prev.filter((item) => item.idMedicion !== idMedicion));
        setHistorial((prev) => prev.filter((item) => item.idMedicion !== idMedicion));
        if (idInfanteActivo) {
          setInfanteCargadoId(idInfanteActivo);
        }
        await Promise.all([cargarDatos(), recargar()]);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudo eliminar la medición.'
        );
        throw err;
      } finally {
        setGuardando(false);
      }
    },
    [cargarDatos, idInfanteActivo, recargar]
  );

  const ultimaMedicion = useMemo(() => {
    if (!idInfanteActivo) {
      return null;
    }
    if (infanteCargadoId === idInfanteActivo) {
      return historialCompleto[0] ?? null;
    }
    return historialCompleto[0] ?? resumenActivo?.ultimaMedicion ?? null;
  }, [idInfanteActivo, infanteCargadoId, historialCompleto, resumenActivo?.ultimaMedicion]);

  return {
    infanteActivo,
    historial,
    historialCompleto,
    totalMediciones: historialCompleto.length,
    ultimaMedicion,
    serieGrafica,
    metrica,
    periodo,
    fechaInicioFiltro,
    fechaFinFiltro,
    cargando,
    guardando,
    error,
    setMetrica,
    setPeriodo,
    aplicarRangoPersonalizado,
    limpiarFiltros,
    cargarDatos,
    validarFormulario,
    verificarDuplicadoPorFecha,
    obtenerMedicion,
    registrarMedicion,
    editarMedicion,
    eliminarMedicion,
  };
}
