/**
 * Pantalla Nueva medición somatométrica (CU-02 / RF-02).
 * Fecha por defecto hoy, campos numéricos con unidad, avisos amarillos no bloqueantes
 * y detección de duplicado en la misma fecha con diálogo para editar la existente.
 */

import React, { useCallback, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MedicionSomatometrica } from '../../../domain/models/types';
import { hoyIso } from '../../../domain/services/ValidacionService';
import { AdsButton } from '../../components/AdsButton';
import { AdsCard } from '../../components/AdsCard';
import { AdsDialog } from '../../components/AdsDialog';
import { AdsHeader } from '../../components/AdsHeader';
import {
  UnsavedChangesDialog,
  useUnsavedChangesGuard,
} from '../../hooks/useUnsavedChangesGuard';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsSpacing, AdsTypography } from '../../theme/tokens';
import {
  formatearFechaMedicion,
  MedicionDuplicadaError,
  useCrecimientoViewModel,
} from '../../viewmodels/CrecimientoViewModel';
import { MedicionFormFields } from './medicionFormHelpers';

export interface NuevaMedicionScreenProps {
  fechaInicial?: string;
  onBack?: () => void;
  onCancelar?: () => void;
  onGuardado?: (medicion: MedicionSomatometrica, advertencias: string[]) => void;
  onIrAEditarExistente?: (medicion: MedicionSomatometrica) => void;
}

export function NuevaMedicionScreen({
  fechaInicial,
  onBack,
  onCancelar,
  onGuardado,
  onIrAEditarExistente,
}: NuevaMedicionScreenProps) {
  const { colors } = useAdsTheme();
  const {
    infanteActivo,
    guardando,
    validarFormulario,
    verificarDuplicadoPorFecha,
    registrarMedicion,
  } = useCrecimientoViewModel();

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [fechaDefault] = useState<string>(() => fechaInicial || hoyIso());
  const [fechaMedicion, setFechaMedicion] = useState<string>(fechaDefault);
  const [pesoTexto, setPesoTexto] = useState<string>('');
  const [tallaTexto, setTallaTexto] = useState<string>('');
  const [perimetroTexto, setPerimetroTexto] = useState<string>('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [advertenciasEnVivo, setAdvertenciasEnVivo] = useState<string[]>([]);
  const [mensajeGeneral, setMensajeGeneral] = useState<string | null>(null);
  const [medicionDuplicada, setMedicionDuplicada] =
    useState<MedicionSomatometrica | null>(null);

  const hayCambiosSinGuardar =
    Boolean(infanteActivo) &&
    (fechaMedicion !== fechaDefault ||
      pesoTexto.trim().length > 0 ||
      tallaTexto.trim().length > 0 ||
      perimetroTexto.trim().length > 0);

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

  const evaluarAdvertencias = useCallback(
    (fecha: string, peso: string, talla: string, perimetro: string) => {
      if (!peso.trim() && !talla.trim() && !perimetro.trim()) {
        setAdvertenciasEnVivo([]);
        return;
      }
      const res = validarFormulario({
        fechaMedicion: fecha,
        pesoTexto: peso,
        tallaTexto: talla,
        perimetroTexto: perimetro,
      });
      setAdvertenciasEnVivo(res.advertencias);
    },
    [validarFormulario]
  );

  const limpiarErrorCampo = (campo: string) => {
    if (errores[campo]) {
      setErrores((prev) => ({ ...prev, [campo]: '' }));
    }
  };

  const manejarGuardar = async () => {
    if (!infanteActivo) {
      setMensajeGeneral('Selecciona un perfil de infante activo antes de guardar.');
      return;
    }

    const validacion = validarFormulario({
      fechaMedicion,
      pesoTexto,
      tallaTexto,
      perimetroTexto,
    });

    if (!validacion.valido) {
      setErrores(validacion.errores);
      setAdvertenciasEnVivo(validacion.advertencias);
      setMensajeGeneral('Corrige los campos marcados en rojo para continuar.');
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    setErrores({});
    setMensajeGeneral(null);

    try {
      const existente = await verificarDuplicadoPorFecha(fechaMedicion);
      if (existente) {
        setMedicionDuplicada(existente);
        return;
      }

      const resultado = await registrarMedicion({
        fechaMedicion,
        pesoTexto,
        tallaTexto,
        perimetroTexto,
      });

      allowNextExit();
      if (onGuardado) {
        onGuardado(resultado.medicion, resultado.advertencias);
      } else {
        onBack?.();
      }
    } catch (err) {
      if (err instanceof MedicionDuplicadaError) {
        setMedicionDuplicada(err.medicionExistente);
        return;
      }
      setMensajeGeneral(
        err instanceof Error
          ? err.message
          : 'No fue posible guardar la medición somatométrica.'
      );
    }
  };

  if (!infanteActivo) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <AdsHeader
          title="Nueva medición"
          subtitle="Sin expediente activo"
          onBack={onBack}
        />
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <AdsCard>
            <Text style={[AdsTypography.body, { color: colors.muted }]}>
              No hay un infante activo seleccionado para registrar mediciones.
            </Text>
          </AdsCard>
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <AdsHeader
        title="Nueva medición"
        subtitle={`Expediente de ${infanteActivo.nombreCompleto}`}
        onBack={onBack ? () => requestExit(onBack) : undefined}
      />

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <MedicionFormFields
          fechaMedicion={fechaMedicion}
          pesoTexto={pesoTexto}
          tallaTexto={tallaTexto}
          perimetroTexto={perimetroTexto}
          fechaNacimientoInfante={infanteActivo.fechaNacimiento}
          errores={errores}
          advertencias={advertenciasEnVivo}
          mensajeGeneral={mensajeGeneral}
          disabled={guardando}
          onChangeFecha={(iso) => {
            setFechaMedicion(iso);
            limpiarErrorCampo('fechaMedicion');
            evaluarAdvertencias(iso, pesoTexto, tallaTexto, perimetroTexto);
          }}
          onChangePeso={(txt) => {
            setPesoTexto(txt);
            limpiarErrorCampo('pesoKg');
          }}
          onChangeTalla={(txt) => {
            setTallaTexto(txt);
            limpiarErrorCampo('tallaCm');
          }}
          onChangePerimetro={(txt) => {
            setPerimetroTexto(txt);
            limpiarErrorCampo('perimetroCefalicoCm');
          }}
          onBlurCampo={() =>
            evaluarAdvertencias(fechaMedicion, pesoTexto, tallaTexto, perimetroTexto)
          }
        />

        <View style={styles.actionsRow}>
          <AdsButton
            title="Cancelar"
            variant="secondary"
            compact
            disabled={guardando}
            onPress={
              onCancelar || onBack ? () => requestExit(onCancelar ?? onBack) : undefined
            }
            style={styles.actionBtn}
          />
          <AdsButton
            title={guardando ? 'Guardando...' : 'Guardar medición'}
            variant={guardando ? 'loading' : 'primary'}
            compact
            leftIcon="check"
            onPress={() => void manejarGuardar()}
            style={styles.actionBtn}
            testID="nueva-medicion-guardar-btn"
          />
        </View>
      </ScrollView>

      {/* Diálogo de detección de medición duplicada en la misma fecha */}
      <AdsDialog
        visible={Boolean(medicionDuplicada)}
        variant="confirm"
        icon="calendar"
        title="Ya existe una medición en esta fecha"
        message={
          medicionDuplicada
            ? `El ${formatearFechaMedicion(medicionDuplicada.fechaMedicion)} ya cuenta con una medición (${medicionDuplicada.pesoKg} kg · ${medicionDuplicada.tallaCm} cm · ${medicionDuplicada.perimetroCefalicoCm} cm). ¿Deseas ir a editarla?`
            : undefined
        }
        confirmLabel={onIrAEditarExistente ? 'Ir a editar' : 'Entendido'}
        cancelLabel="Cambiar fecha"
        onCancel={() => setMedicionDuplicada(null)}
        onConfirm={() => {
          const objetivo = medicionDuplicada;
          setMedicionDuplicada(null);
          if (objetivo && onIrAEditarExistente) {
            allowNextExit();
            onIrAEditarExistente(objetivo);
          }
        }}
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
  root: {
    flex: 1,
  },
  scrollContent: {
    padding: AdsSpacing.xl,
    paddingBottom: AdsSpacing.xxl * 2,
    gap: AdsSpacing.lg,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: AdsSpacing.sm,
  },
  actionBtn: {
    flex: 1,
  },
});
