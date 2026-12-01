/**
 * Capa 2: ViewModel del Módulo de Hitos del Desarrollo DIT (CU-05 / RF-04).
 * Conecta las pantallas de hitos EDI con HitoService y ActiveInfantContext
 * para reflejar cambios en el seguimiento y resumen global en < 1 s.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CategoriaHito, Infante } from '../../domain/models/types';
import {
  AvanceHitoGrupo,
  AvanceHitos,
  CATEGORIAS_HITO,
  ETAPAS_HITOS_EDI,
  EtapaHitoEdi,
  HitoConRegistro,
  hitoService,
  sugerirEtapaEdiPorEdad,
} from '../../domain/services/HitoService';
import { validacionService } from '../../domain/services/ValidacionService';
import { useActiveInfant } from '../context/ActiveInfantContext';

export type FiltroCategoriaHitoUI = 'Todas' | CategoriaHito;
export type FiltroEtapaHitoUI = 'Todas' | EtapaHitoEdi;

export const OPCIONES_CATEGORIA_HITO: readonly FiltroCategoriaHitoUI[] = [
  'Todas',
  ...CATEGORIAS_HITO,
];

export const OPCIONES_ETAPA_HITO: readonly FiltroEtapaHitoUI[] = [
  'Todas',
  ...ETAPAS_HITOS_EDI,
];

export const AVISO_CATALOGO_EDI =
  'Catálogo de referencia (Prueba EDI); no es una evaluación médica.';

export class HitosViewModel {
  public validarFormularioHito(params: {
    fechaConsecucion: string;
    fechaNacimientoInfante: string;
  }): { valido: boolean; errores: Record<string, string> } {
    const errores: Record<string, string> = {};
    const errorFecha = validacionService.validarFechaEvento(
      params.fechaConsecucion.trim(),
      params.fechaNacimientoInfante
    );
    if (errorFecha) {
      errores.fechaConsecucion = errorFecha;
    }
    return {
      valido: Object.keys(errores).length === 0,
      errores,
    };
  }
}

export const hitosViewModel = new HitosViewModel();

export interface GuardarHitoInput {
  idRegistroHito: number;
  fechaConsecucion: string;
  observaciones?: string | null;
}

export interface UseHitosViewModelResult {
  infanteActivo: Infante | null;
  etapaSugerida: EtapaHitoEdi | null;
  hitosCompletos: HitoConRegistro[];
  hitosFiltrados: HitoConRegistro[];
  avance: AvanceHitos;
  avanceGlobal: AvanceHitos;
  etapaSeleccionada: FiltroEtapaHitoUI;
  categoriaSeleccionada: FiltroCategoriaHitoUI;
  setEtapaSeleccionada: (etapa: FiltroEtapaHitoUI) => void;
  setCategoriaSeleccionada: (categoria: FiltroCategoriaHitoUI) => void;
  limpiarFiltros: () => void;
  cargando: boolean;
  guardando: boolean;
  error: string | null;
  recargar: () => Promise<void>;
  obtenerDetalle: (idRegistroHito: number) => Promise<HitoConRegistro | null>;
  marcarCumplimiento: (input: GuardarHitoInput) => Promise<HitoConRegistro>;
  corregirHito: (input: GuardarHitoInput) => Promise<HitoConRegistro>;
  desmarcarHito: (idRegistroHito: number) => Promise<HitoConRegistro>;
}

const AVANCE_VACIO: AvanceHitos = {
  completados: 0,
  pendientes: 0,
  total: 0,
  porcentaje: 0,
  porCategoria: {
    'Motor grueso': { completados: 0, total: 0, porcentaje: 0 },
    'Motor fino': { completados: 0, total: 0, porcentaje: 0 },
    Lenguaje: { completados: 0, total: 0, porcentaje: 0 },
    Social: { completados: 0, total: 0, porcentaje: 0 },
  },
};

function calcularAvanceHitosDesdeLista(lista: HitoConRegistro[]): AvanceHitos {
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

export function useHitosViewModel(): UseHitosViewModelResult {
  const { infanteActivo, resumenActivo, recargar: recargarResumenGlobal } = useActiveInfant();

  const etapaSugerida = useMemo(() => {
    if (!resumenActivo) {
      return null;
    }
    return sugerirEtapaEdiPorEdad(resumenActivo.edad.mesesTotales);
  }, [resumenActivo?.edad.mesesTotales]);

  const [hitosCompletos, setHitosCompletos] = useState<HitoConRegistro[]>([]);
  const [avanceGlobal, setAvanceGlobal] = useState<AvanceHitos>(AVANCE_VACIO);
  const [etapaSeleccionada, setEtapaSeleccionadaState] = useState<FiltroEtapaHitoUI>(
    () => etapaSugerida ?? 'Todas'
  );
  const [categoriaSeleccionada, setCategoriaSeleccionada] =
    useState<FiltroCategoriaHitoUI>('Todas');
  const [cargando, setCargando] = useState<boolean>(false);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const requestSeqRef = useRef<number>(0);
  const mountedRef = useRef<boolean>(true);
  const ultimoInfanteInicializadoRef = useRef<number | null>(
    infanteActivo?.idInfante ?? null
  );
  const usuarioCambioEtapaRef = useRef<boolean>(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!infanteActivo) {
      ultimoInfanteInicializadoRef.current = null;
      usuarioCambioEtapaRef.current = false;
      setEtapaSeleccionadaState('Todas');
      setCategoriaSeleccionada('Todas');
      return;
    }

    const idActual = infanteActivo.idInfante;
    if (ultimoInfanteInicializadoRef.current !== idActual) {
      ultimoInfanteInicializadoRef.current = idActual;
      usuarioCambioEtapaRef.current = false;
      setEtapaSeleccionadaState(etapaSugerida ?? 'Todas');
      setCategoriaSeleccionada('Todas');
      return;
    }

    if (!usuarioCambioEtapaRef.current && etapaSugerida) {
      setEtapaSeleccionadaState(etapaSugerida);
    }
  }, [infanteActivo?.idInfante, etapaSugerida]);

  const setEtapaSeleccionada = useCallback((etapa: FiltroEtapaHitoUI) => {
    usuarioCambioEtapaRef.current = true;
    setEtapaSeleccionadaState(etapa);
  }, []);

  const limpiarFiltros = useCallback(() => {
    usuarioCambioEtapaRef.current = true;
    setEtapaSeleccionadaState('Todas');
    setCategoriaSeleccionada('Todas');
  }, []);

  const cargarHitos = useCallback(async () => {
    const seq = ++requestSeqRef.current;

    if (!infanteActivo) {
      setHitosCompletos([]);
      setAvanceGlobal(AVANCE_VACIO);
      setError(null);
      setCargando(false);
      return;
    }

    setCargando(true);
    setError(null);
    try {
      const lista = await hitoService.listarHitos(infanteActivo.idInfante);
      if (!mountedRef.current || seq !== requestSeqRef.current) {
        return;
      }
      setHitosCompletos(lista);
      setAvanceGlobal(calcularAvanceHitosDesdeLista(lista));
    } catch (err) {
      if (!mountedRef.current || seq !== requestSeqRef.current) {
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'No fue posible cargar los hitos del desarrollo.'
      );
    } finally {
      if (mountedRef.current && seq === requestSeqRef.current) {
        setCargando(false);
      }
    }
  }, [infanteActivo?.idInfante]);

  useEffect(() => {
    void cargarHitos();
  }, [cargarHitos]);

  const hitosPorEtapa = useMemo(() => {
    if (etapaSeleccionada === 'Todas') {
      return hitosCompletos;
    }
    return hitosCompletos.filter((item) => item.rangoEdadEtapa === etapaSeleccionada);
  }, [hitosCompletos, etapaSeleccionada]);

  const avance = useMemo<AvanceHitos>(() => {
    if (etapaSeleccionada === 'Todas') {
      return avanceGlobal;
    }
    const total = hitosPorEtapa.length;
    const completados = hitosPorEtapa.filter((item) => item.estado === 'Alcanzado').length;
    const porCategoria = {} as AvanceHitos['porCategoria'];
    for (const categoria of CATEGORIAS_HITO) {
      const itemsCat = hitosPorEtapa.filter((item) => item.categoria === categoria);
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
      pendientes: total - completados,
      total,
      porcentaje: total > 0 ? Math.round((completados / total) * 100) : 0,
      porCategoria,
    };
  }, [avanceGlobal, etapaSeleccionada, hitosPorEtapa]);

  const hitosFiltrados = useMemo(() => {
    if (categoriaSeleccionada === 'Todas') {
      return hitosPorEtapa;
    }
    return hitosPorEtapa.filter((item) => item.categoria === categoriaSeleccionada);
  }, [hitosPorEtapa, categoriaSeleccionada]);

  const obtenerDetalle = useCallback(async (idRegistroHito: number) => {
    return hitoService.obtenerDetalle(idRegistroHito);
  }, []);

  const sincronizarDespuesDeCambio = useCallback(async () => {
    await Promise.all([cargarHitos(), recargarResumenGlobal()]);
  }, [cargarHitos, recargarResumenGlobal]);

  const marcarCumplimiento = useCallback(
    async (input: GuardarHitoInput) => {
      setGuardando(true);
      setError(null);
      try {
        const actualizado = await hitoService.marcarCumplimiento({
          ...input,
          fechaNacimientoInfante: infanteActivo?.fechaNacimiento,
        });
        await sincronizarDespuesDeCambio();
        return actualizado;
      } catch (err) {
        const mensaje =
          err instanceof Error ? err.message : 'No se pudo marcar el cumplimiento del hito.';
        setError(mensaje);
        throw err;
      } finally {
        setGuardando(false);
      }
    },
    [infanteActivo?.fechaNacimiento, sincronizarDespuesDeCambio]
  );

  const corregirHito = useCallback(
    async (input: GuardarHitoInput) => {
      setGuardando(true);
      setError(null);
      try {
        const actualizado = await hitoService.corregirHito({
          ...input,
          fechaNacimientoInfante: infanteActivo?.fechaNacimiento,
        });
        await sincronizarDespuesDeCambio();
        return actualizado;
      } catch (err) {
        const mensaje =
          err instanceof Error ? err.message : 'No se pudo actualizar el registro del hito.';
        setError(mensaje);
        throw err;
      } finally {
        setGuardando(false);
      }
    },
    [infanteActivo?.fechaNacimiento, sincronizarDespuesDeCambio]
  );

  const desmarcarHito = useCallback(
    async (idRegistroHito: number) => {
      setGuardando(true);
      setError(null);
      try {
        const revertido = await hitoService.desmarcarHito(idRegistroHito);
        await sincronizarDespuesDeCambio();
        return revertido;
      } catch (err) {
        const mensaje =
          err instanceof Error ? err.message : 'No se pudo revertir el hito a pendiente.';
        setError(mensaje);
        throw err;
      } finally {
        setGuardando(false);
      }
    },
    [sincronizarDespuesDeCambio]
  );

  return {
    infanteActivo,
    etapaSugerida,
    hitosCompletos,
    hitosFiltrados,
    avance,
    avanceGlobal,
    etapaSeleccionada,
    categoriaSeleccionada,
    setEtapaSeleccionada,
    setCategoriaSeleccionada,
    limpiarFiltros,
    cargando,
    guardando,
    error,
    recargar: cargarHitos,
    obtenerDetalle,
    marcarCumplimiento,
    corregirHito,
    desmarcarHito,
  };
}
