/**
 * Pantalla 19 · Corregir o desmarcar hito (CU-05 / RF-04).
 * Permite actualizar fecha/nota o revertir a 'Pendiente' con confirmación AdsDialog.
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
import { HitoConRegistro } from '../../../domain/services/HitoService';
import { AdsButton, AdsCard, AdsDialog, AdsHeader } from '../../components';
import {
  UnsavedChangesDialog,
  useUnsavedChangesGuard,
} from '../../hooks/useUnsavedChangesGuard';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsSpacing, AdsTypography } from '../../theme/tokens';
import { hitosViewModel, useHitosViewModel } from '../../viewmodels/HitosViewModel';
import { HitoFormFields, HitoResumenCard, hitoSharedStyles } from './hitoShared';

export interface CorregirHitoScreenProps {
  idRegistroHito: number;
  hitoInicial?: HitoConRegistro;
  onBack?: () => void;
  onCancelar?: () => void;
  onGuardado?: (actualizado: HitoConRegistro) => void;
  onDesmarcado?: (revertido: HitoConRegistro) => void;
}

export function CorregirHitoScreen({
  idRegistroHito,
  hitoInicial,
  onBack,
  onCancelar,
  onGuardado,
  onDesmarcado,
}: CorregirHitoScreenProps) {
  const { colors } = useAdsTheme();
  const {
    infanteActivo,
    hitosCompletos,
    guardando,
    obtenerDetalle,
    corregirHito,
    desmarcarHito,
  } = useHitosViewModel();

  const inicial =
    hitoInicial ??
    hitosCompletos.find((item) => item.idRegistroHito === idRegistroHito) ??
    null;

  const [hito, setHito] = useState<HitoConRegistro | null>(inicial);
  const [cargandoDetalle, setCargandoDetalle] = useState(!inicial);
  const [fechaConsecucion, setFechaConsecucion] = useState<string>(
    inicial?.fechaConsecucion ?? ''
  );
  const [observaciones, setObservaciones] = useState<string>(inicial?.observaciones ?? '');
  const [errorFecha, setErrorFecha] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [dialogoDesmarcarVisible, setDialogoDesmarcarVisible] = useState<boolean>(false);

  const hayCambiosSinGuardar =
    !cargandoDetalle &&
    Boolean(hito) &&
    (fechaConsecucion !== (hito?.fechaConsecucion ?? '') ||
      observaciones.trim() !== (hito?.observaciones ?? '').trim());

  const {
    dialogVisible: dialogoVisible,
    requestExit,
    confirmDiscard,
    cancelDiscard,
    allowNextExit,
  } = useUnsavedChangesGuard({
    hasUnsavedChanges: hayCambiosSinGuardar,
    isSaving: guardando,
  });

  useEffect(() => {
    if (hito && hito.idRegistroHito === idRegistroHito) {
      setCargandoDetalle(false);
      return;
    }

    let mounted = true;
    setCargandoDetalle(true);
    obtenerDetalle(idRegistroHito)
      .then((detalle) => {
        if (mounted && detalle) {
          setHito(detalle);
          setFechaConsecucion(detalle.fechaConsecucion ?? '');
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
  }, [hito, idRegistroHito, obtenerDetalle]);

  const manejarGuardar = async () => {
    if (!hito) {
      return;
    }

    const validacion = hitosViewModel.validarFormularioHito({
      fechaConsecucion,
      fechaNacimientoInfante: infanteActivo?.fechaNacimiento ?? '',
    });

    if (!validacion.valido) {
      setErrorFecha(validacion.errores.fechaConsecucion ?? 'Fecha inválida.');
      setErrorGeneral('Verifica la fecha antes de guardar los cambios.');
      return;
    }

    setErrorFecha(null);
    setErrorGeneral(null);

    try {
      const actualizado = await corregirHito({
        idRegistroHito: hito.idRegistroHito,
        fechaConsecucion,
        observaciones,
      });
      allowNextExit();
      onGuardado?.(actualizado);
    } catch (err) {
      setErrorGeneral(
        err instanceof Error ? err.message : 'No fue posible actualizar el registro del hito.'
      );
    }
  };

  const confirmarDesmarcar = async () => {
    if (!hito) {
      return;
    }
    setDialogoDesmarcarVisible(false);
    setErrorGeneral(null);

    try {
      const revertido = await desmarcarHito(hito.idRegistroHito);
      allowNextExit();
      onDesmarcado?.(revertido);
    } catch (err) {
      setErrorGeneral(
        err instanceof Error ? err.message : 'No fue posible desmarcar el hito.'
      );
    }
  };

  return (
    <KeyboardAvoidingView
      style={[hitoSharedStyles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <AdsHeader
        title="Corregir hito"
        subtitle={infanteActivo ? infanteActivo.nombreCompleto : 'Editar hito EDI'}
        onBack={onBack ? () => requestExit(onBack) : undefined}
      />

      <ScrollView
        contentContainerStyle={hitoSharedStyles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {cargandoDetalle ? (
          <ActivityIndicator size="large" color={colors.primary} />
        ) : !hito ? (
          <AdsCard>
            <Text style={[AdsTypography.body, { color: colors.muted }]}>
              No se encontró el registro de hito solicitado.
            </Text>
          </AdsCard>
        ) : (
          <>
            <HitoResumenCard hito={hito} />

            <HitoFormFields
              fechaConsecucion={fechaConsecucion}
              onChangeFecha={(iso) => {
                setFechaConsecucion(iso);
                if (errorFecha) setErrorFecha(null);
              }}
              observaciones={observaciones}
              onChangeObservaciones={setObservaciones}
              fechaNacimientoInfante={infanteActivo?.fechaNacimiento}
              errorFecha={errorFecha}
              errorGeneral={errorGeneral}
              disabled={guardando}
            />

            <View style={hitoSharedStyles.buttonRow}>
              <AdsButton
                title="Cancelar"
                variant="secondary"
                compact
                onPress={
                  onCancelar || onBack ? () => requestExit(onCancelar ?? onBack) : undefined
                }
                disabled={guardando}
                style={hitoSharedStyles.flexBtn}
              />
              <AdsButton
                title="Guardar cambios"
                compact
                leftIcon="check"
                onPress={() => void manejarGuardar()}
                loading={guardando}
                style={hitoSharedStyles.flexBtn}
                testID="hito-actualizar-btn"
              />
            </View>

            <AdsCard style={[styles.dangerCard, { borderColor: colors.danger }]}>
              <Text style={[AdsTypography.section, { color: colors.danger }]}>
                Desmarcar hito
              </Text>
              <Text style={[AdsTypography.body, { color: colors.muted }]}>
                Si el hito se marcó por error, puedes revertirlo a estado Pendiente y borrar su fecha y observaciones.
              </Text>
              <AdsButton
                title="Revertir a Pendiente"
                variant="danger"
                leftIcon="trash"
                onPress={() => setDialogoDesmarcarVisible(true)}
                disabled={guardando}
                testID="hito-desmarcar-btn"
              />
            </AdsCard>
          </>
        )}
      </ScrollView>

      <AdsDialog
        visible={dialogoDesmarcarVisible}
        variant="destructive"
        title="¿Desmarcar este hito?"
        message={
          hito
            ? `El hito "${hito.descripcionHabilidad}" volverá a estado Pendiente y se borrará su fecha de consecución.`
            : undefined
        }
        confirmLabel="Sí, desmarcar"
        cancelLabel="Conservar"
        onConfirm={() => void confirmarDesmarcar()}
        onCancel={() => setDialogoDesmarcarVisible(false)}
        testID="hito-desmarcar-dialog"
      />

      <UnsavedChangesDialog
        visible={dialogoVisible}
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
