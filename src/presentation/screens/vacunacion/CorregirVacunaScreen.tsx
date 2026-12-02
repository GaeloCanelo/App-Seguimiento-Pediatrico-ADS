/**
 * Pantalla 15 · Corregir o eliminar aplicación de vacuna (CU-04 / RF-03).
 * Permite editar fecha/lote/lugar/observaciones o revertir a 'Pendiente' con AdsDialog.
 */

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { VacunaConRegistro } from '../../../domain/services/VacunacionService';
import { AdsButton, AdsCard, AdsDialog, AdsHeader } from '../../components';
import {
  UnsavedChangesDialog,
  useUnsavedChangesGuard,
} from '../../hooks/useUnsavedChangesGuard';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsSpacing, AdsTypography } from '../../theme/tokens';
import {
  useVacunacionViewModel,
  vacunacionViewModel,
} from '../../viewmodels/VacunacionViewModel';
import { sharedStyles, VacunaFormFields, VacunaResumenCard } from './vacunaShared';

export interface CorregirVacunaScreenProps {
  idRegistroVacuna: number;
  vacunaInicial?: VacunaConRegistro;
  onBack?: () => void;
  onCancelar?: () => void;
  onGuardado?: (actualizado: VacunaConRegistro) => void;
  onEliminado?: (revertido: VacunaConRegistro) => void;
}

export function CorregirVacunaScreen({
  idRegistroVacuna,
  vacunaInicial,
  onBack,
  onCancelar,
  onGuardado,
  onEliminado,
}: CorregirVacunaScreenProps) {
  const { colors } = useAdsTheme();
  const {
    infanteActivo,
    esquemaCompleto,
    guardando,
    obtenerDetalle,
    corregirAplicacion,
    eliminarAplicacion,
  } = useVacunacionViewModel();

  const inicial =
    vacunaInicial ??
    esquemaCompleto.find((item) => item.idRegistroVacuna === idRegistroVacuna) ??
    null;

  const [vacuna, setVacuna] = useState<VacunaConRegistro | null>(inicial);
  const [cargandoDetalle, setCargandoDetalle] = useState(!inicial);
  const [fechaAplicacion, setFechaAplicacion] = useState<string>(inicial?.fechaAplicacion ?? '');
  const [lote, setLote] = useState<string>(inicial?.lote ?? '');
  const [lugarAplicacion, setLugarAplicacion] = useState<string>(inicial?.lugarAplicacion ?? '');
  const [observaciones, setObservaciones] = useState<string>(inicial?.observaciones ?? '');
  const [errorFecha, setErrorFecha] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [dialogoEliminarVisible, setDialogoEliminarVisible] = useState<boolean>(false);
  const [dialogoEdadTempranaVisible, setDialogoEdadTempranaVisible] = useState<boolean>(false);

  const restricciones = vacuna
    ? vacunacionViewModel.obtenerRestriccionesOrdenDosis(vacuna, esquemaCompleto)
    : null;

  const hayCambiosSinGuardar =
    Boolean(vacuna) &&
    (fechaAplicacion !== (vacuna?.fechaAplicacion ?? '') ||
      lote !== (vacuna?.lote ?? '') ||
      lugarAplicacion !== (vacuna?.lugarAplicacion ?? '') ||
      observaciones !== (vacuna?.observaciones ?? ''));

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
    if (vacuna && vacuna.idRegistroVacuna === idRegistroVacuna) {
      setCargandoDetalle(false);
      return;
    }

    let mounted = true;
    setCargandoDetalle(true);
    obtenerDetalle(idRegistroVacuna)
      .then((detalle) => {
        if (mounted && detalle) {
          setVacuna(detalle);
          setFechaAplicacion(detalle.fechaAplicacion ?? '');
          setLote(detalle.lote ?? '');
          setLugarAplicacion(detalle.lugarAplicacion ?? '');
          setObservaciones(detalle.observaciones ?? '');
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
      const actualizado = await corregirAplicacion({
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
        err instanceof Error ? err.message : 'No se pudo actualizar el registro de vacunación.'
      );
    }
  };

  const manejarGuardar = async () => {
    if (!vacuna) {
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
      setErrorGeneral('Verifica la fecha antes de guardar los cambios.');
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

  const confirmarEliminacion = async () => {
    if (!vacuna) {
      return;
    }
    setDialogoEliminarVisible(false);
    setErrorGeneral(null);

    try {
      const revertido = await eliminarAplicacion(vacuna.idRegistroVacuna);
      allowNextExit();
      onEliminado?.(revertido);
    } catch (err) {
      setErrorGeneral(
        err instanceof Error ? err.message : 'No fue posible revertir la aplicación.'
      );
    }
  };

  return (
    <KeyboardAvoidingView
      style={[sharedStyles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <AdsHeader
        title="Corregir vacuna"
        subtitle={infanteActivo ? infanteActivo.nombreCompleto : 'Editar registro'}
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
              No se encontró el registro de vacunación solicitado.
            </Text>
          </AdsCard>
        ) : (
          <>
            <VacunaResumenCard vacuna={vacuna} />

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
              disabled={guardando}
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
                title="Guardar cambios"
                compact
                leftIcon="check"
                onPress={() => void manejarGuardar()}
                loading={guardando}
                style={sharedStyles.flexBtn}
                testID="vacuna-actualizar-btn"
              />
            </View>

            <AdsCard style={[styles.dangerCard, { borderColor: colors.danger }]}>
              <Text style={[AdsTypography.section, { color: colors.danger }]}>
                Eliminar aplicación
              </Text>
              <Text style={[AdsTypography.body, { color: colors.muted }]}>
                Si esta dosis se registró por error, puedes revertirla a estado Pendiente y borrar su fecha, lote y notas.
              </Text>
              <AdsButton
                title="Revertir a Pendiente"
                variant="danger"
                leftIcon="trash"
                onPress={() => setDialogoEliminarVisible(true)}
                disabled={guardando}
                testID="vacuna-eliminar-btn"
              />
            </AdsCard>
          </>
        )}
      </ScrollView>

      <AdsDialog
        visible={dialogoEliminarVisible}
        variant="destructive"
        title="¿Revertir aplicación de vacuna?"
        message={
          vacuna
            ? `La dosis ${vacuna.numeroDosis} de ${vacuna.nombreVacuna} volverá a estado Pendiente y se borrarán los datos de esta aplicación.`
            : undefined
        }
        confirmLabel="Sí, revertir"
        cancelLabel="Conservar"
        onConfirm={() => void confirmarEliminacion()}
        onCancel={() => setDialogoEliminarVisible(false)}
        testID="vacuna-eliminar-dialog"
      />

      <AdsDialog
        visible={dialogoEdadTempranaVisible}
        variant="confirm"
        icon="alert"
        title="¿Guardar antes de la edad recomendada?"
        message={
          advertenciaEdad
            ? `${advertenciaEdad}\n\n¿Deseas guardar los cambios con esta fecha de todos modos?`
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

const styles = StyleSheet.create({
  dangerCard: {
    gap: AdsSpacing.md,
  },
});
