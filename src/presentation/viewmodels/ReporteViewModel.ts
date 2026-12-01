/**
 * Capa 2: ViewModel del Módulo 4 — Reporte PDF (CU-06 / RF-05).
 * Gestiona la configuración de rango de fechas, protección opcional con contraseña,
 * validación de contenido vacío (E06) y acciones de guardar/compartir/previsualizar.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { gestorArchivos } from '../../data/files/GestorArchivos';
import {
  ModoRangoReporte,
  reporteService,
  ResultadoGeneracionReporte,
  ResumenContenidoReporte,
} from '../../domain/services/ReporteService';
import { hoyIso, validacionService } from '../../domain/services/ValidacionService';
import { useActiveInfant } from '../context/ActiveInfantContext';

export interface UseReporteViewModelResult {
  infanteActivoNombre: string;
  hayInfanteActivo: boolean;
  fechaNacimientoInfante: string | undefined;
  modoRango: ModoRangoReporte;
  setModoRango: (modo: ModoRangoReporte) => void;
  fechaInicio: string;
  setFechaInicio: (fecha: string) => void;
  fechaFin: string;
  setFechaFin: (fecha: string) => void;
  protegerConContrasena: boolean;
  setProtegerConContrasena: (proteger: boolean) => void;
  contrasena: string;
  setContrasena: (valor: string) => void;
  confirmacionContrasena: string;
  setConfirmacionContrasena: (valor: string) => void;
  resumen: ResumenContenidoReporte | null;
  cargandoResumen: boolean;
  generando: boolean;
  cargandoAccionArchivo: boolean;
  errorRango: string | null;
  errorContrasena: string | null;
  errorConfirmacion: string | null;
  errorGlobal: string | null;
  mensajeAccion: string | null;
  resultado: ResultadoGeneracionReporte | null;
  refrescarResumen: () => Promise<void>;
  generarReporte: () => Promise<ResultadoGeneracionReporte | null>;
  guardarEnDispositivo: (res?: ResultadoGeneracionReporte) => Promise<void>;
  compartir: (res?: ResultadoGeneracionReporte) => Promise<void>;
  abrirEnDispositivo: (
    res?: ResultadoGeneracionReporte,
    contrasenaUnlock?: string
  ) => Promise<boolean>;
  limpiarResultado: () => void;
  reiniciarFormulario: () => void;
}

export function useReporteViewModel(): UseReporteViewModelResult {
  const { infanteActivo } = useActiveInfant();

  const [modoRango, setModoRangoState] = useState<ModoRangoReporte>('todo');
  const [fechaInicio, setFechaInicioState] = useState<string>(
    () => infanteActivo?.fechaNacimiento ?? hoyIso()
  );
  const [fechaFin, setFechaFinState] = useState<string>(() => hoyIso());
  const [protegerConContrasena, setProtegerConContrasenaState] = useState<boolean>(false);
  const [contrasena, setContrasenaState] = useState<string>('');
  const [confirmacionContrasena, setConfirmacionContrasenaState] = useState<string>('');

  const [resumen, setResumen] = useState<ResumenContenidoReporte | null>(null);
  const [cargandoResumen, setCargandoResumen] = useState<boolean>(false);
  const [generando, setGenerando] = useState<boolean>(false);
  const [cargandoAccionArchivo, setCargandoAccionArchivo] = useState<boolean>(false);

  const [errorRango, setErrorRango] = useState<string | null>(null);
  const [errorContrasena, setErrorContrasena] = useState<string | null>(null);
  const [errorConfirmacion, setErrorConfirmacion] = useState<string | null>(null);
  const [errorGlobal, setErrorGlobal] = useState<string | null>(null);
  const [mensajeAccion, setMensajeAccion] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoGeneracionReporte | null>(null);

  const requestSeqRef = useRef<number>(0);
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (infanteActivo?.fechaNacimiento) {
      setFechaInicioState(infanteActivo.fechaNacimiento);
    }
    setFechaFinState(hoyIso());
    setResultado(null);
    setErrorGlobal(null);
  }, [infanteActivo?.idInfante, infanteActivo?.fechaNacimiento]);

  const refrescarResumen = useCallback(async () => {
    const seq = ++requestSeqRef.current;

    if (!infanteActivo) {
      setResumen(null);
      setErrorRango(null);
      setCargandoResumen(false);
      return;
    }

    let errRango = reporteService.validarRangoFechas(modoRango, fechaInicio, fechaFin);
    if (
      !errRango &&
      modoRango === 'rango' &&
      fechaInicio.trim() < infanteActivo.fechaNacimiento
    ) {
      errRango = `La fecha de inicio no puede ser anterior al nacimiento del infante (${infanteActivo.fechaNacimiento}).`;
    }
    setErrorRango(errRango);
    if (errRango) {
      setResumen(null);
      setCargandoResumen(false);
      return;
    }

    setCargandoResumen(true);
    setErrorGlobal(null);
    try {
      const info = await reporteService.obtenerResumenContenido({
        idInfante: infanteActivo.idInfante,
        modoRango,
        fechaInicio,
        fechaFin,
      });
      if (!mountedRef.current || seq !== requestSeqRef.current) {
        return;
      }
      setResumen(info);
    } catch (err) {
      if (!mountedRef.current || seq !== requestSeqRef.current) {
        return;
      }
      setErrorGlobal(
        err instanceof Error ? err.message : 'No se pudo consultar el resumen clínico.'
      );
      setResumen(null);
    } finally {
      if (mountedRef.current && seq === requestSeqRef.current) {
        setCargandoResumen(false);
      }
    }
  }, [infanteActivo, modoRango, fechaInicio, fechaFin]);

  useEffect(() => {
    void refrescarResumen();
  }, [refrescarResumen]);

  const setModoRango = useCallback((modo: ModoRangoReporte) => {
    setModoRangoState(modo);
    setErrorRango(null);
    setErrorGlobal(null);
  }, []);

  const setFechaInicio = useCallback((fecha: string) => {
    setFechaInicioState(fecha);
    setErrorRango(null);
    setErrorGlobal(null);
  }, []);

  const setFechaFin = useCallback((fecha: string) => {
    setFechaFinState(fecha);
    setErrorRango(null);
    setErrorGlobal(null);
  }, []);

  const setProtegerConContrasena = useCallback((proteger: boolean) => {
    setProtegerConContrasenaState(proteger);
    setErrorContrasena(null);
    setErrorConfirmacion(null);
    setErrorGlobal(null);
    if (!proteger) {
      setContrasenaState('');
      setConfirmacionContrasenaState('');
    }
  }, []);

  const setContrasena = useCallback((valor: string) => {
    setContrasenaState(valor);
    setErrorContrasena(null);
    setErrorGlobal(null);
  }, []);

  const setConfirmacionContrasena = useCallback((valor: string) => {
    setConfirmacionContrasenaState(valor);
    setErrorConfirmacion(null);
    setErrorGlobal(null);
  }, []);

  const generarReporte = useCallback(async (): Promise<ResultadoGeneracionReporte | null> => {
    if (!infanteActivo) {
      setErrorGlobal('Selecciona un perfil de infante activo para generar el reporte.');
      return null;
    }

    let errRango = reporteService.validarRangoFechas(modoRango, fechaInicio, fechaFin);
    if (
      !errRango &&
      modoRango === 'rango' &&
      fechaInicio.trim() < infanteActivo.fechaNacimiento
    ) {
      errRango = `La fecha de inicio no puede ser anterior al nacimiento del infante (${infanteActivo.fechaNacimiento}).`;
    }
    if (errRango) {
      setErrorRango(errRango);
      return null;
    }

    if (protegerConContrasena) {
      const errPass = validacionService.validarContrasenaRespaldo(contrasena);
      if (errPass) {
        setErrorContrasena(errPass);
        return null;
      }
      if (contrasena !== confirmacionContrasena) {
        setErrorConfirmacion('Las contraseñas no coinciden.');
        return null;
      }
    }

    setGenerando(true);
    setErrorGlobal(null);
    setMensajeAccion(null);

    try {
      const generado = await reporteService.generarReporte({
        idInfante: infanteActivo.idInfante,
        modoRango,
        fechaInicio,
        fechaFin,
        protegerConContrasena,
        contrasena,
        confirmacionContrasena,
      });
      setResultado(generado);
      return generado;
    } catch (err) {
      setErrorGlobal(
        err instanceof Error ? err.message : 'No fue posible generar el reporte PDF.'
      );
      return null;
    } finally {
      setGenerando(false);
    }
  }, [
    infanteActivo,
    modoRango,
    fechaInicio,
    fechaFin,
    protegerConContrasena,
    contrasena,
    confirmacionContrasena,
  ]);

  const guardarEnDispositivo = useCallback(
    async (res?: ResultadoGeneracionReporte) => {
      const objetivo = res ?? resultado;
      if (!objetivo) {
        return;
      }
      setCargandoAccionArchivo(true);
      setErrorGlobal(null);
      setMensajeAccion(null);
      try {
        const actualizado = await reporteService.guardarCopiaEnDocumentos(objetivo);
        setResultado(actualizado);
        setMensajeAccion(`Archivo guardado en la carpeta local (${actualizado.archivoNombre}).`);
      } catch (err) {
        setErrorGlobal(
          err instanceof Error ? err.message : 'No se pudo guardar el archivo del reporte.'
        );
      } finally {
        setCargandoAccionArchivo(false);
      }
    },
    [resultado]
  );

  const compartir = useCallback(
    async (res?: ResultadoGeneracionReporte) => {
      const objetivo = res ?? resultado;
      if (!objetivo) {
        return;
      }
      setCargandoAccionArchivo(true);
      setErrorGlobal(null);
      setMensajeAccion(null);
      try {
        await reporteService.compartirReporte(objetivo);
      } catch (err) {
        setErrorGlobal(
          err instanceof Error ? err.message : 'No se pudo abrir la hoja para compartir.'
        );
      } finally {
        setCargandoAccionArchivo(false);
      }
    },
    [resultado]
  );

  const abrirEnDispositivo = useCallback(
    async (res?: ResultadoGeneracionReporte, contrasenaUnlock?: string): Promise<boolean> => {
      const objetivo = res ?? resultado;
      if (!objetivo) {
        return false;
      }
      if (objetivo.protegidoConContrasena && !contrasenaUnlock) {
        setErrorGlobal('Ingresa la contraseña del reporte para desbloquear el PDF.');
        return false;
      }
      setCargandoAccionArchivo(true);
      setErrorGlobal(null);
      setMensajeAccion(null);
      try {
        const abierto = await reporteService.abrirReporteEnDispositivo(
          objetivo,
          contrasenaUnlock
        );
        if (abierto) {
          return true;
        }

        if (objetivo.protegidoConContrasena && contrasenaUnlock) {
          const paquete = await reporteService.descifrarPaqueteReporte(
            objetivo.archivoUri,
            contrasenaUnlock
          );
          const pdfTemporal = await gestorArchivos.guardarBase64EnCache(
            paquete.nombreArchivoPdf,
            paquete.pdfBase64,
            'reportes_temp'
          );
          try {
            await gestorArchivos.compartirArchivo(pdfTemporal.uri, {
              mimeType: 'application/pdf',
              dialogTitle: 'Abrir o compartir reporte pediátrico (PDF)',
              uti: 'com.adobe.pdf',
            });
            setMensajeAccion('PDF desbloqueado listo para abrir o compartir.');
          } finally {
            gestorArchivos.eliminarSiExiste(pdfTemporal.uri);
          }
          return true;
        }

        await reporteService.compartirReporte(objetivo);
        return true;
      } catch (err) {
        setErrorGlobal(
          err instanceof Error ? err.message : 'No se pudo abrir el reporte en el visor.'
        );
        return false;
      } finally {
        setCargandoAccionArchivo(false);
      }
    },
    [resultado]
  );

  const limpiarResultado = useCallback(() => {
    setResultado(null);
    setMensajeAccion(null);
    setErrorGlobal(null);
  }, []);

  const reiniciarFormulario = useCallback(() => {
    setModoRangoState('todo');
    setFechaInicioState(infanteActivo?.fechaNacimiento ?? hoyIso());
    setFechaFinState(hoyIso());
    setProtegerConContrasenaState(false);
    setContrasenaState('');
    setConfirmacionContrasenaState('');
    setErrorRango(null);
    setErrorContrasena(null);
    setErrorConfirmacion(null);
    setErrorGlobal(null);
    setMensajeAccion(null);
    setResultado(null);
  }, [infanteActivo?.fechaNacimiento]);

  return {
    infanteActivoNombre: infanteActivo?.nombreCompleto ?? '',
    hayInfanteActivo: Boolean(infanteActivo),
    fechaNacimientoInfante: infanteActivo?.fechaNacimiento,
    modoRango,
    setModoRango,
    fechaInicio,
    setFechaInicio,
    fechaFin,
    setFechaFin,
    protegerConContrasena,
    setProtegerConContrasena,
    contrasena,
    setContrasena,
    confirmacionContrasena,
    setConfirmacionContrasena,
    resumen,
    cargandoResumen,
    generando,
    cargandoAccionArchivo,
    errorRango,
    errorContrasena,
    errorConfirmacion,
    errorGlobal,
    mensajeAccion,
    resultado,
    refrescarResumen,
    generarReporte,
    guardarEnDispositivo,
    compartir,
    abrirEnDispositivo,
    limpiarResultado,
    reiniciarFormulario,
  };
}
