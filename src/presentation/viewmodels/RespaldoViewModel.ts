/**
 * Capa 2: ViewModel del Módulo 4 — Respaldo y Restauración Cifrado (CU-07 / RF-06).
 * Coordina la exportación cifrada (.adsdb), validación previa de integridad (E07)
 * y restauración transaccional ACID con recarga inmediata del contexto global.
 */

import { useCallback, useState } from 'react';
import { ArchivoSeleccionado } from '../../data/files/GestorArchivos';
import {
  PaqueteDatosRespaldo,
  respaldoService,
  ResultadoExportacionRespaldo,
  ResultadoRestauracionRespaldo,
} from '../../domain/services/RespaldoService';
import { validacionService } from '../../domain/services/ValidacionService';
import { useActiveInfant } from '../context/ActiveInfantContext';

export interface UseRespaldoViewModelResult {
  // Crear respaldo
  contrasenaCrear: string;
  setContrasenaCrear: (valor: string) => void;
  confirmacionCrear: string;
  setConfirmacionCrear: (valor: string) => void;
  errorContrasenaCrear: string | null;
  errorConfirmacionCrear: string | null;
  errorExportacion: string | null;
  exportando: boolean;
  compartiendo: boolean;
  resultadoExportacion: ResultadoExportacionRespaldo | null;
  exportarRespaldo: () => Promise<ResultadoExportacionRespaldo | null>;
  compartirRespaldoExportado: () => Promise<void>;
  reiniciarCrear: () => void;

  // Restaurar respaldo
  archivoSeleccionado: ArchivoSeleccionado | null;
  contrasenaRestaurar: string;
  setContrasenaRestaurar: (valor: string) => void;
  errorArchivo: string | null;
  errorContrasenaRestaurar: string | null;
  errorRestauracion: string | null;
  validandoArchivo: boolean;
  restaurando: boolean;
  paqueteVerificado: PaqueteDatosRespaldo | null;
  resultadoRestauracion: ResultadoRestauracionRespaldo | null;
  elegirArchivo: () => Promise<ArchivoSeleccionado | null>;
  validarAntesDeConfirmar: () => Promise<PaqueteDatosRespaldo | null>;
  confirmarYRestaurar: () => Promise<ResultadoRestauracionRespaldo | null>;
  cancelarConfirmacion: () => void;
  reiniciarRestaurar: () => void;
}

export function useRespaldoViewModel(): UseRespaldoViewModelResult {
  const { recargar } = useActiveInfant();

  // Estado Crear respaldo
  const [contrasenaCrear, setContrasenaCrearState] = useState('');
  const [confirmacionCrear, setConfirmacionCrearState] = useState('');
  const [errorContrasenaCrear, setErrorContrasenaCrear] = useState<string | null>(null);
  const [errorConfirmacionCrear, setErrorConfirmacionCrear] = useState<string | null>(null);
  const [errorExportacion, setErrorExportacion] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);
  const [compartiendo, setCompartiendo] = useState(false);
  const [resultadoExportacion, setResultadoExportacion] =
    useState<ResultadoExportacionRespaldo | null>(null);

  // Estado Restaurar respaldo
  const [archivoSeleccionado, setArchivoSeleccionado] = useState<ArchivoSeleccionado | null>(null);
  const [contrasenaRestaurar, setContrasenaRestaurarState] = useState('');
  const [errorArchivo, setErrorArchivo] = useState<string | null>(null);
  const [errorContrasenaRestaurar, setErrorContrasenaRestaurar] = useState<string | null>(null);
  const [errorRestauracion, setErrorRestauracion] = useState<string | null>(null);
  const [validandoArchivo, setValidandoArchivo] = useState(false);
  const [restaurando, setRestaurando] = useState(false);
  const [paqueteVerificado, setPaqueteVerificado] = useState<PaqueteDatosRespaldo | null>(null);
  const [resultadoRestauracion, setResultadoRestauracion] =
    useState<ResultadoRestauracionRespaldo | null>(null);

  const setContrasenaCrear = useCallback((valor: string) => {
    setContrasenaCrearState(valor);
    setErrorContrasenaCrear(null);
    setErrorExportacion(null);
  }, []);

  const setConfirmacionCrear = useCallback((valor: string) => {
    setConfirmacionCrearState(valor);
    setErrorConfirmacionCrear(null);
    setErrorExportacion(null);
  }, []);

  const exportarRespaldo = useCallback(async (): Promise<ResultadoExportacionRespaldo | null> => {
    const errPass = validacionService.validarContrasenaRespaldo(contrasenaCrear);
    if (errPass) {
      setErrorContrasenaCrear(errPass);
      return null;
    }
    if (contrasenaCrear !== confirmacionCrear) {
      setErrorConfirmacionCrear('Las contraseñas no coinciden.');
      return null;
    }

    setExportando(true);
    setErrorExportacion(null);
    try {
      const resultado = await respaldoService.exportarRespaldo({
        contrasena: contrasenaCrear,
        confirmacionContrasena: confirmacionCrear,
      });
      setResultadoExportacion(resultado);
      return resultado;
    } catch (err) {
      setErrorExportacion(
        err instanceof Error ? err.message : 'No fue posible generar el respaldo cifrado.'
      );
      return null;
    } finally {
      setExportando(false);
    }
  }, [contrasenaCrear, confirmacionCrear]);

  const compartirRespaldoExportado = useCallback(async () => {
    if (!resultadoExportacion) {
      return;
    }
    setCompartiendo(true);
    setErrorExportacion(null);
    try {
      await respaldoService.compartirRespaldo(resultadoExportacion.uri);
    } catch (err) {
      setErrorExportacion(
        err instanceof Error ? err.message : 'No se pudo compartir el archivo de respaldo.'
      );
    } finally {
      setCompartiendo(false);
    }
  }, [resultadoExportacion]);

  const reiniciarCrear = useCallback(() => {
    setContrasenaCrearState('');
    setConfirmacionCrearState('');
    setErrorContrasenaCrear(null);
    setErrorConfirmacionCrear(null);
    setErrorExportacion(null);
    setResultadoExportacion(null);
  }, []);

  const setContrasenaRestaurar = useCallback((valor: string) => {
    setContrasenaRestaurarState(valor);
    setErrorContrasenaRestaurar(null);
    setErrorRestauracion(null);
    setPaqueteVerificado(null);
  }, []);

  const elegirArchivo = useCallback(async (): Promise<ArchivoSeleccionado | null> => {
    setErrorArchivo(null);
    setErrorRestauracion(null);
    setPaqueteVerificado(null);
    setResultadoRestauracion(null);
    try {
      const archivo = await respaldoService.seleccionarArchivoRespaldo();
      if (archivo) {
        setArchivoSeleccionado(archivo);
      }
      return archivo;
    } catch (err) {
      setErrorArchivo(
        err instanceof Error
          ? err.message
          : 'El archivo seleccionado no es compatible (.adsdb / .db).'
      );
      return null;
    }
  }, []);

  const validarAntesDeConfirmar = useCallback(async (): Promise<PaqueteDatosRespaldo | null> => {
    if (!archivoSeleccionado) {
      setErrorArchivo('Selecciona primero el archivo de respaldo (.adsdb o .db).');
      return null;
    }
    if (!contrasenaRestaurar.trim()) {
      setErrorContrasenaRestaurar('Ingresa la contraseña con la que se cifró el respaldo.');
      return null;
    }

    setValidandoArchivo(true);
    setErrorArchivo(null);
    setErrorContrasenaRestaurar(null);
    setErrorRestauracion(null);

    try {
      const paquete = await respaldoService.validarYDescifrarRespaldo(
        archivoSeleccionado.uri,
        contrasenaRestaurar
      );
      setPaqueteVerificado(paquete);
      return paquete;
    } catch (err) {
      setErrorRestauracion(
        err instanceof Error
          ? err.message
          : 'No se pudo descifrar o validar el archivo de respaldo (E07).'
      );
      setPaqueteVerificado(null);
      return null;
    } finally {
      setValidandoArchivo(false);
    }
  }, [archivoSeleccionado, contrasenaRestaurar]);

  const confirmarYRestaurar = useCallback(async (): Promise<ResultadoRestauracionRespaldo | null> => {
    if (!archivoSeleccionado) {
      setErrorArchivo('Selecciona un archivo de respaldo.');
      return null;
    }

    setRestaurando(true);
    setErrorRestauracion(null);
    try {
      const resultado = await respaldoService.restaurarRespaldo({
        uri: archivoSeleccionado.uri,
        contrasena: contrasenaRestaurar,
      });
      await recargar();
      setPaqueteVerificado(null);
      setResultadoRestauracion(resultado);
      return resultado;
    } catch (err) {
      setErrorRestauracion(
        err instanceof Error
          ? err.message
          : 'Ocurrió un error al restaurar. Tus datos actuales se conservaron intactos.'
      );
      setPaqueteVerificado(null);
      return null;
    } finally {
      setRestaurando(false);
    }
  }, [archivoSeleccionado, contrasenaRestaurar, recargar]);

  const cancelarConfirmacion = useCallback(() => {
    setPaqueteVerificado(null);
  }, []);

  const reiniciarRestaurar = useCallback(() => {
    setArchivoSeleccionado(null);
    setContrasenaRestaurarState('');
    setErrorArchivo(null);
    setErrorContrasenaRestaurar(null);
    setErrorRestauracion(null);
    setPaqueteVerificado(null);
    setResultadoRestauracion(null);
  }, []);

  return {
    contrasenaCrear,
    setContrasenaCrear,
    confirmacionCrear,
    setConfirmacionCrear,
    errorContrasenaCrear,
    errorConfirmacionCrear,
    errorExportacion,
    exportando,
    compartiendo,
    resultadoExportacion,
    exportarRespaldo,
    compartirRespaldoExportado,
    reiniciarCrear,

    archivoSeleccionado,
    contrasenaRestaurar,
    setContrasenaRestaurar,
    errorArchivo,
    errorContrasenaRestaurar,
    errorRestauracion,
    validandoArchivo,
    restaurando,
    paqueteVerificado,
    resultadoRestauracion,
    elegirArchivo,
    validarAntesDeConfirmar,
    confirmarYRestaurar,
    cancelarConfirmacion,
    reiniciarRestaurar,
  };
}
