/**
 * Pantalla 13 · Registrar aplicación de vacuna (CU-04 / RF-03).
 * Exige fecha obligatoria coherente y permite lote, lugar y observaciones opcionales.
 */

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { VacunaConRegistro } from '../../../domain/services/VacunacionService';
import { hoyIso } from '../../../domain/services/ValidacionService';
import { AdsButton, AdsCard, AdsDialog, AdsHeader, AdsNotice } from '../../components';
import {
  UnsavedChangesDialog,
  useUnsavedChangesGuard,
} from '../../hooks/useUnsavedChangesGuard';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsTypography } from '../../theme/tokens';
import {
  useVacunacionViewModel,
  vacunacionViewModel,
} from '../../viewmodels/VacunacionViewModel';
import { sharedStyles, VacunaFormFields, VacunaResumenCard } from './vacunaShared';

export interface RegistrarVacunaScreenProps {
  idRegistroVacuna: number;
  vacunaInicial?: VacunaConRegistro;
  onBack?: () => void;
  onCancelar?: () => void;
  onGuardado?: (actualizado: VacunaConRegistro) => void;
}

export function RegistrarVacunaScreen({
  idRegistroVacuna,
  vacunaInicial,
  onBack,
  onCancelar,
  onGuardado,
}: RegistrarVacunaScreenProps) {
  const { colors } = useAdsTheme();
  const {
    infanteActivo,
    esquemaCompleto,
    guardando,
    obtenerDetalle,
    registrarAplicacion,
  } = useVacunacionViewModel();

  const [vacuna, setVacuna] = useState<VacunaConRegistro | null>(
    vacunaInicial ??
      esquemaCompleto.find((item) => item.idRegistroVacuna === idRegistroVacuna) ??
      null
  );
  const [cargandoDetalle, setCargandoDetalle] = useState(!vacuna);
  const [fechaInicialDefault] = useState<string>(() => hoyIso());
  const [fechaAplicacion, setFechaAplicacion] = useState<string>(fechaInicialDefault);
  const [lote, setLote] = useState<string>('');
  const [lugarAplicacion, setLugarAplicacion] = useState<string>('');
  const [observaciones, setObservaciones] = useState<string>('');
  const [errorFecha, setErrorFecha] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [dialogoEdadTempranaVisible, setDialogoEdadTempranaVisible] = useState<boolean>(false);

  const restricciones = vacuna
    ? vacunacionViewModel.obtenerRestriccionesOrdenDosis(vacuna, esquemaCompleto)
    : null;

  const hayCambiosSinGuardar =
    Boolean(vacuna && vacuna.estado !== 'Aplicada' && !restricciones?.bloqueadoPorDosisPreviaPendiente) &&
    (fechaAplicacion !== fechaInicialDefault ||
      lote.trim().length > 0 ||
      lugarAplicacion.trim().length > 0 ||
      observaciones.trim().length > 0);

  const { dialogVisible, requestExit, confirmDiscard, cancelDiscard, allowNextExit } =
    useUnsavedChangesGuard({
      hasUnsavedChanges: hayCambiosSinGuardar,
      isSaving: guardando,
    });

  const advertenciaEdad = vacuna
    ? vacunacionViewModel.evaluarAdvertenciaEdadRecomendada({
        fechaAplicacion,
        fechaNacimientoInfante: infanteActivo?.fechaNacimiento ?? '',
        edadRecomendadaMeses: vacuna.edadRecomendadaMeses,
      })
    : null;

  useEffect(() => {
    let mounted = true;
    if (vacuna && vacuna.idRegistroVacuna === idRegistroVacuna) {
      setCargandoDetalle(false);
      return;
    }

    setCargandoDetalle(true);
    obtenerDetalle(idRegistroVacuna)
      .then((detalle) => {
        if (mounted && detalle) {
          setVacuna(detalle);
        }
      })
      .finally(() => {
        if (mounted) {
          setCargandoDetalle(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [idRegistroVacuna, obtenerDetalle, vacuna]);

  const ejecutarGuardado = async () => {
    if (!vacuna) {
      return;
    }
    setDialogoEdadTempranaVisible(false);
    try {
      const actualizado = await registrarAplicacion({
        idRegistroVacuna: vacuna.idRegistroVacuna,
        fechaAplicacion,
        lote,
        lugarAplicacion,
        observaciones,
      });
      allowNextExit();
      onGuardado?.(actualizado);
    } catch (err) {
      setErrorGeneral(
        err instanceof Error ? err.message : 'No fue posible registrar la aplicación.'
      );
    }
  };

  const manejarGuardar = async () => {
    if (!vacuna) {
      return;
    }

    if (restricciones?.bloqueadoPorDosisPreviaPendiente) {
      setErrorGeneral(restricciones.mensajeBloqueo);
      return;
    }

    const validacion = vacunacionViewModel.validarFormularioAplicacion({
      fechaAplicacion,
      fechaNacimientoInfante: infanteActivo?.fechaNacimiento ?? '',
      fechaMinimaDosisPrevia: restricciones?.fechaMinimaAplicacion,
      fechaMaximaDosisSiguiente: restricciones?.fechaMaximaAplicacion,
    });

    if (!validacion.valido) {
      setErrorFecha(validacion.errores.fechaAplicacion ?? 'Fecha inválida.');
      setErrorGeneral('Verifica la fecha de aplicación antes de guardar.');
      return;
    }

    setErrorFecha(null);
    setErrorGeneral(null);

    if (advertenciaEdad) {
      setDialogoEdadTempranaVisible(true);
      return;
    }

    await ejecutarGuardado();
  };

  return (
    <KeyboardAvoidingView
      style={[sharedStyles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <AdsHeader
        title="Registrar vacuna"
        subtitle={infanteActivo ? `Expediente de ${infanteActivo.nombreCompleto}` : 'Dosis aplicada'}
        onBack={onBack ? () => requestExit(onBack) : undefined}
      />

      <ScrollView
        contentContainerStyle={sharedStyles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {cargandoDetalle ? (
          <ActivityIndicator size="large" color={colors.primary} />
        ) : !vacuna ? (
          <AdsCard>
            <Text style={[AdsTypography.body, { color: colors.muted }]}>
              No se encontró la dosis seleccionada.
            </Text>
          </AdsCard>
        ) : vacuna.estado === 'Aplicada' ? (
          <AdsNotice
            variant="mint"
            icon="check"
            title="Esta dosis ya fue aplicada"
            body="Para evitar duplicados, edita el registro desde la pantalla de detalle o corrección."
          />
        ) : (
          <>
            <VacunaResumenCard vacuna={vacuna} />

            {restricciones?.bloqueadoPorDosisPreviaPendiente ? (
              <AdsNotice
                variant="peach"
                icon="alert"
                title="Orden de dosis requerido"
                body={
                  restricciones.mensajeBloqueo ??
                  'Debes registrar primero la dosis anterior de esta vacuna.'
                }
                testID="vacuna-bloqueo-dosis-previa"
              />
            ) : null}

            <VacunaFormFields
              fechaAplicacion={fechaAplicacion}
              onChangeFecha={(iso) => {
                setFechaAplicacion(iso);
                if (errorFecha) setErrorFecha(null);
              }}
              lote={lote}
              onChangeLote={setLote}
              lugarAplicacion={lugarAplicacion}
              onChangeLugar={setLugarAplicacion}
              observaciones={observaciones}
              onChangeObservaciones={setObservaciones}
              fechaNacimientoInfante={infanteActivo?.fechaNacimiento}
              fechaMinimaPermitida={restricciones?.fechaMinimaAplicacion ?? undefined}
              fechaMaximaPermitida={restricciones?.fechaMaximaAplicacion ?? undefined}
              advertenciaEdad={advertenciaEdad}
              errorFecha={errorFecha}
              errorGeneral={errorGeneral}
              disabled={guardando || Boolean(restricciones?.bloqueadoPorDosisPreviaPendiente)}
            />

            <View style={sharedStyles.buttonRow}>
              <AdsButton
                title="Cancelar"
                variant="secondary"
                compact
                onPress={() => requestExit(onCancelar ?? onBack)}
                disabled={guardando}
                style={sharedStyles.flexBtn}
              />
              <AdsButton
                title="Guardar dosis"
                compact
                leftIcon="check"
                onPress={() => void manejarGuardar()}
                loading={guardando}
                disabled={Boolean(restricciones?.bloqueadoPorDosisPreviaPendiente)}
                style={sharedStyles.flexBtn}
                testID="vacuna-guardar-btn"
              />
            </View>
          </>
        )}
      </ScrollView>

      <AdsDialog
        visible={dialogoEdadTempranaVisible}
        variant="confirm"
        icon="alert"
        title="¿Registrar antes de la edad recomendada?"
        message={
          advertenciaEdad
            ? `${advertenciaEdad}\n\n¿Deseas guardar el registro con esta fecha de todos modos?`
            : undefined
        }
        confirmLabel="Sí, guardar"
        cancelLabel="Revisar fecha"
        loading={guardando}
        onConfirm={() => void ejecutarGuardado()}
        onCancel={() => setDialogoEdadTempranaVisible(false)}
        testID="vacuna-edad-temprana-dialog"
      />

      <UnsavedChangesDialog
        visible={dialogVisible}
        onConfirm={confirmDiscard}
        onCancel={cancelDiscard}
      />
    </KeyboardAvoidingView>
  );
}
