/**
 * Capa 1 / 2: Contexto reactivo global del infante activo y lista de perfiles.
 * Permite que toda la aplicación refleje cambios de perfil o avances en < 1 s.
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ActualizarCuidadorInput,
  CrearCuidadorInput,
} from '../../data/repositories/CuidadorRepository';
import {
  ActualizarInfanteInput,
  CrearInfanteInput,
} from '../../data/repositories/InfanteRepository';
import { Cuidador, Infante } from '../../domain/models/types';
import { PerfilInfanteResumen, perfilService } from '../../domain/services/PerfilService';

export interface ActiveInfantContextValue {
  resumenActivo: PerfilInfanteResumen | null;
  infanteActivo: Infante | null;
  cuidadorActivo: Cuidador | null;
  cuidadorPrincipal: Cuidador | null;
  perfiles: PerfilInfanteResumen[];
  cargando: boolean;
  error: string | null;
  recargar: () => Promise<void>;
  seleccionarInfante: (idInfante: number) => Promise<PerfilInfanteResumen | null>;
  crearPrimerPerfil: (
    cuidador: CrearCuidadorInput,
    infante: Omit<CrearInfanteInput, 'idCuidador' | 'activo'>
  ) => Promise<PerfilInfanteResumen>;
  agregarInfante: (
    infante: Omit<CrearInfanteInput, 'idCuidador' | 'activo'>,
    idCuidadorExistente?: number
  ) => Promise<PerfilInfanteResumen>;
  editarPerfil: (params: {
    idInfante: number;
    infante: ActualizarInfanteInput;
    idCuidador?: number;
    cuidador?: ActualizarCuidadorInput;
  }) => Promise<PerfilInfanteResumen>;
  eliminarInfante: (idInfante: number) => Promise<PerfilInfanteResumen | null>;
}

const ActiveInfantContext = createContext<ActiveInfantContextValue | null>(null);

export function ActiveInfantProvider({ children }: { children: React.ReactNode }) {
  const [perfiles, setPerfiles] = useState<PerfilInfanteResumen[]>([]);
  const [resumenActivo, setResumenActivo] = useState<PerfilInfanteResumen | null>(null);
  const [cuidadorPrincipal, setCuidadorPrincipal] = useState<Cuidador | null>(null);
  const [cargando, setCargando] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const sincronizarEstado = useCallback(async () => {
    const [lista, activo, principal] = await Promise.all([
      perfilService.listarPerfiles(),
      perfilService.obtenerResumenActivo(),
      perfilService.obtenerCuidadorPrincipal(),
    ]);
    setPerfiles(lista);
    setResumenActivo(activo ?? lista[0] ?? null);
    setCuidadorPrincipal(principal);
  }, []);

  const recargar = useCallback(async () => {
    try {
      setError(null);
      await sincronizarEstado();
    } catch (err) {
      const mensaje =
        err instanceof Error ? err.message : 'No se pudieron cargar los perfiles locales.';
      setError(mensaje);
    } finally {
      setCargando(false);
    }
  }, [sincronizarEstado]);

  useEffect(() => {
    let montado = true;
    (async () => {
      try {
        await perfilService.inicializar();
        if (montado) {
          await sincronizarEstado();
        }
      } catch (err) {
        if (montado) {
          setError(
            err instanceof Error
              ? err.message
              : 'Error al inicializar los catálogos y perfiles locales.'
          );
        }
      } finally {
        if (montado) {
          setCargando(false);
        }
      }
    })();

    return () => {
      montado = false;
    };
  }, [sincronizarEstado]);

  const seleccionarInfante = useCallback(
    async (idInfante: number) => {
      setError(null);
      const nuevoActivo = await perfilService.cambiarInfanteActivo(idInfante);
      await sincronizarEstado();
      return nuevoActivo;
    },
    [sincronizarEstado]
  );

  const crearPrimerPerfil = useCallback(
    async (
      cuidador: CrearCuidadorInput,
      infante: Omit<CrearInfanteInput, 'idCuidador' | 'activo'>
    ) => {
      setError(null);
      const creado = await perfilService.crearPrimerPerfil(cuidador, infante);
      await sincronizarEstado();
      return creado;
    },
    [sincronizarEstado]
  );

  const agregarInfante = useCallback(
    async (
      infante: Omit<CrearInfanteInput, 'idCuidador' | 'activo'>,
      idCuidadorExistente?: number
    ) => {
      setError(null);
      const creado = await perfilService.agregarInfanteACuidadorExistente(
        infante,
        idCuidadorExistente
      );
      await sincronizarEstado();
      return creado;
    },
    [sincronizarEstado]
  );

  const editarPerfil = useCallback(
    async (params: {
      idInfante: number;
      infante: ActualizarInfanteInput;
      idCuidador?: number;
      cuidador?: ActualizarCuidadorInput;
    }) => {
      setError(null);
      const actualizado = await perfilService.editarPerfil(params);
      await sincronizarEstado();
      return actualizado;
    },
    [sincronizarEstado]
  );

  const eliminarInfante = useCallback(
    async (idInfante: number) => {
      setError(null);
      const nuevoActivo = await perfilService.eliminarPerfilInfante(idInfante);
      await sincronizarEstado();
      return nuevoActivo;
    },
    [sincronizarEstado]
  );

  const value = useMemo<ActiveInfantContextValue>(
    () => ({
      resumenActivo,
      infanteActivo: resumenActivo?.infante ?? null,
      cuidadorActivo: resumenActivo?.cuidador ?? null,
      cuidadorPrincipal,
      perfiles,
      cargando,
      error,
      recargar,
      seleccionarInfante,
      crearPrimerPerfil,
      agregarInfante,
      editarPerfil,
      eliminarInfante,
    }),
    [
      resumenActivo,
      cuidadorPrincipal,
      perfiles,
      cargando,
      error,
      recargar,
      seleccionarInfante,
      crearPrimerPerfil,
      agregarInfante,
      editarPerfil,
      eliminarInfante,
    ]
  );

  return <ActiveInfantContext.Provider value={value}>{children}</ActiveInfantContext.Provider>;
}

export function useActiveInfant(): ActiveInfantContextValue {
  const ctx = useContext(ActiveInfantContext);
  if (!ctx) {
    throw new Error('useActiveInfant debe usarse dentro de ActiveInfantProvider.');
  }
  return ctx;
}
