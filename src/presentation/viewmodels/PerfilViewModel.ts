/**
 * Capa 2: ViewModel del Módulo 1 (Perfiles, Inicio y Sesión Activa).
 * Encapsula la lógica de presentación, validaciones de formulario y formateo
 * para mantener las vistas limpias (MVVM).
 */

import { useCallback, useState } from 'react';
import {
  DatosCuidadorEntrada,
  DatosInfanteEntrada,
  FechaTopeRegistros,
  PerfilInfanteResumen,
  perfilService,
} from '../../domain/services/PerfilService';
import { Cuidador, Infante, Parentesco, SexoInfante } from '../../domain/models/types';
import { useActiveInfant } from '../context/ActiveInfantContext';

export interface CuidadorDraft {
  nombreCompleto: string;
  parentesco: Parentesco;
  telefonoContacto: string;
}

export const OPCIONES_PARENTESCO: readonly Parentesco[] = ['Madre', 'Padre', 'Tutor'];
export const OPCIONES_SEXO: readonly SexoInfante[] = ['Femenino', 'Masculino'];

export function obtenerIniciales(nombre: string): string {
  const partes = nombre
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (partes.length === 0) {
    return 'IN';
  }
  if (partes.length === 1) {
    return partes[0].slice(0, 2).toUpperCase();
  }
  return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
}

export function formatearFechaLegible(fechaIso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaIso)) {
    return fechaIso;
  }
  const [anio, mes, dia] = fechaIso.split('-');
  const meses = [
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
  const nombreMes = meses[Number(mes) - 1] ?? mes;
  return `${Number(dia)} ${nombreMes} ${anio}`;
}

export function construirSaludoCuidador(cuidador: Cuidador | null): string {
  if (!cuidador) {
    return 'Hola';
  }
  const primerNombre = cuidador.nombreCompleto.trim().split(/\s+/)[0] || cuidador.nombreCompleto;
  return `Hola, ${primerNombre}`;
}

export class PerfilViewModel {
  public validarPasoCuidador(datos: DatosCuidadorEntrada): {
    valido: boolean;
    errores: Record<string, string>;
  } {
    const res = perfilService.validarDatosCuidador(datos);
    return { valido: res.valido, errores: res.errores };
  }

  public validarPasoInfante(datos: DatosInfanteEntrada): {
    valido: boolean;
    errores: Record<string, string>;
  } {
    const res = perfilService.validarDatosInfante(datos);
    return { valido: res.valido, errores: res.errores };
  }

  public normalizarDraftCuidador(datos: DatosCuidadorEntrada): CuidadorDraft {
    return {
      nombreCompleto: datos.nombreCompleto.trim(),
      parentesco: (datos.parentesco || 'Madre') as Parentesco,
      telefonoContacto: datos.telefonoContacto.trim(),
    };
  }

  public normalizarDatosInfante(datos: DatosInfanteEntrada): {
    nombreCompleto: string;
    fechaNacimiento: string;
    sexo: SexoInfante;
    alergias: string | null;
    antecedentesMedicos: string | null;
  } {
    return {
      nombreCompleto: datos.nombreCompleto.trim(),
      fechaNacimiento: datos.fechaNacimiento.trim(),
      sexo: (datos.sexo || 'Femenino') as SexoInfante,
      alergias: datos.alergias.trim() || null,
      antecedentesMedicos: datos.antecedentesMedicos.trim() || null,
    };
  }
}

export const perfilViewModel = new PerfilViewModel();

export interface UsePerfilViewModelResult {
  resumenActivo: PerfilInfanteResumen | null;
  infanteActivo: Infante | null;
  cuidadorActivo: Cuidador | null;
  cuidadorPrincipal: Cuidador | null;
  perfiles: PerfilInfanteResumen[];
  cargando: boolean;
  guardando: boolean;
  errorGlobal: string | null;
  recargar: () => Promise<void>;
  seleccionarInfante: (idInfante: number) => Promise<PerfilInfanteResumen | null>;
  guardarNuevoPerfil: (params: {
    cuidador?: CuidadorDraft | null;
    idCuidadorExistente?: number;
    infante: DatosInfanteEntrada;
  }) => Promise<PerfilInfanteResumen>;
  actualizarPerfil: (params: {
    idInfante: number;
    idCuidador: number;
    cuidador: DatosCuidadorEntrada;
    infante: DatosInfanteEntrada;
  }) => Promise<PerfilInfanteResumen>;
  eliminarPerfil: (idInfante: number) => Promise<PerfilInfanteResumen | null>;
  obtenerFechaTopeEdicion: (idInfante: number) => Promise<FechaTopeRegistros | null>;
}

export function usePerfilViewModel(): UsePerfilViewModelResult {
  const ctx = useActiveInfant();
  const [guardando, setGuardando] = useState(false);

  const guardarNuevoPerfil = useCallback(
    async (params: {
      cuidador?: CuidadorDraft | null;
      idCuidadorExistente?: number;
      infante: DatosInfanteEntrada;
    }) => {
      setGuardando(true);
      try {
        const infanteNormalizado = perfilViewModel.normalizarDatosInfante(params.infante);

        if (params.cuidador) {
          return await ctx.crearPrimerPerfil(
            {
              nombreCompleto: params.cuidador.nombreCompleto.trim(),
              parentesco: params.cuidador.parentesco,
              telefonoContacto: params.cuidador.telefonoContacto.trim() || null,
            },
            infanteNormalizado
          );
        }

        return await ctx.agregarInfante(infanteNormalizado, params.idCuidadorExistente);
      } finally {
        setGuardando(false);
      }
    },
    [ctx]
  );

  const actualizarPerfil = useCallback(
    async (params: {
      idInfante: number;
      idCuidador: number;
      cuidador: DatosCuidadorEntrada;
      infante: DatosInfanteEntrada;
    }) => {
      setGuardando(true);
      try {
        const cuidadorNormalizado = perfilViewModel.normalizarDraftCuidador(params.cuidador);
        const infanteNormalizado = perfilViewModel.normalizarDatosInfante(params.infante);

        return await ctx.editarPerfil({
          idInfante: params.idInfante,
          idCuidador: params.idCuidador,
          cuidador: {
            nombreCompleto: cuidadorNormalizado.nombreCompleto,
            parentesco: cuidadorNormalizado.parentesco,
            telefonoContacto: cuidadorNormalizado.telefonoContacto || null,
          },
          infante: infanteNormalizado,
        });
      } finally {
        setGuardando(false);
      }
    },
    [ctx]
  );

  const eliminarPerfil = useCallback(
    async (idInfante: number) => {
      setGuardando(true);
      try {
        return await ctx.eliminarInfante(idInfante);
      } finally {
        setGuardando(false);
      }
    },
    [ctx]
  );

  const obtenerFechaTopeEdicion = useCallback(async (idInfante: number) => {
    return perfilService.obtenerFechaTopePorRegistros(idInfante);
  }, []);

  return {
    resumenActivo: ctx.resumenActivo,
    infanteActivo: ctx.infanteActivo,
    cuidadorActivo: ctx.cuidadorActivo,
    cuidadorPrincipal: ctx.cuidadorPrincipal,
    perfiles: ctx.perfiles,
    cargando: ctx.cargando,
    guardando,
    errorGlobal: ctx.error,
    recargar: ctx.recargar,
    seleccionarInfante: ctx.seleccionarInfante,
    guardarNuevoPerfil,
    actualizarPerfil,
    eliminarPerfil,
    obtenerFechaTopeEdicion,
  };
}
