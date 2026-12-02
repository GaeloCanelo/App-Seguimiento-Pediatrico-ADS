/**
 * Pantalla 17 · Registrar cumplimiento de hito (CU-05 / RF-04).
 * Exige fecha de consecución coherente y permite agregar notas opcionales.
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
import { HitoConRegistro } from '../../../domain/services/HitoService';
import { hoyIso } from '../../../domain/services/ValidacionService';
import { AdsButton, AdsCard, AdsHeader, AdsNotice } from '../../components';
import {
  UnsavedChangesDialog,
  useUnsavedChangesGuard,
} from '../../hooks/useUnsavedChangesGuard';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsTypography } from '../../theme/tokens';
import {
  AVISO_CATALOGO_EDI,
  hitosViewModel,
  useHitosViewModel,
} from '../../viewmodels/HitosViewModel';
import { HitoFormFields, HitoResumenCard, hitoSharedStyles } from './hitoShared';

export interface RegistrarHitoScreenProps {
  idRegistroHito: number;
  hitoInicial?: HitoConRegistro;
  onBack?: () => void;
  onCancelar?: () => void;
  onGuardado?: (actualizado: HitoConRegistro) => void;
}

export function RegistrarHitoScreen({
  idRegistroHito,
  hitoInicial,
  onBack,
  onCancelar,
  onGuardado,
}: RegistrarHitoScreenProps) {
  const { colors } = useAdsTheme();
  const {
    infanteActivo,
    hitosCompletos,
    guardando,
    obtenerDetalle,
    marcarCumplimiento,
  } = useHitosViewModel();

  const [hito, setHito] = useState<HitoConRegistro | null>(
    hitoInicial ??
      hitosCompletos.find((item) => item.idRegistroHito === idRegistroHito) ??
      null
  );
  const [cargandoDetalle, setCargandoDetalle] = useState(!hito);
  const [fechaInicial] = useState<string>(() => hoyIso());
  const [fechaConsecucion, setFechaConsecucion] = useState<string>(fechaInicial);
  const [observaciones, setObservaciones] = useState<string>('');
  const [errorFecha, setErrorFecha] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);

  const hayCambiosSinGuardar =
    !cargandoDetalle &&
    Boolean(hito) &&
    (fechaConsecucion !== fechaInicial || observaciones.trim().length > 0);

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
      setErrorGeneral('Verifica la fecha de consecución antes de guardar.');
      return;
    }

    setErrorFecha(null);
    setErrorGeneral(null);

    try {
      const actualizado = await marcarCumplimiento({
        idRegistroHito: hito.idRegistroHito,
        fechaConsecucion,
        observaciones,
      });
      allowNextExit();
      onGuardado?.(actualizado);
    } catch (err) {
      setErrorGeneral(
        err instanceof Error ? err.message : 'No fue posible registrar el cumplimiento del hito.'
      );
    }
  };

  return (
    <KeyboardAvoidingView
      style={[hitoSharedStyles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <AdsHeader
        title="Registrar hito"
        subtitle={infanteActivo ? `Seguimiento de ${infanteActivo.nombreCompleto}` : 'Hito EDI'}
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
              No se encontró el hito del desarrollo seleccionado.
            </Text>
          </AdsCard>
        ) : hito.estado === 'Alcanzado' ? (
          <AdsNotice
            variant="mint"
            icon="check"
            title="Hito ya registrado"
            body="Este hito ya fue marcado como alcanzado. Puedes editar su fecha o nota desde Corregir hito."
          />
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

            <AdsNotice variant="lavender" icon="info" title="Prueba EDI" body={AVISO_CATALOGO_EDI} />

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
                title="Marcar alcanzado"
                compact
                leftIcon="check"
                onPress={() => void manejarGuardar()}
                loading={guardando}
                style={hitoSharedStyles.flexBtn}
                testID="hito-guardar-btn"
              />
            </View>
          </>
        )}
      </ScrollView>

      <UnsavedChangesDialog
        visible={dialogoVisible}
        onConfirm={confirmDiscard}
        onCancel={cancelDiscard}
      />
    </KeyboardAvoidingView>
  );
}
