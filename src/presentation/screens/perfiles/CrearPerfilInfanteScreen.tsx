/**
 * Pantalla 04 · Crear perfil — Paso 2 de 2: Datos del infante (CU-01 / RF-01).
 * Soporta creación inicial (con CuidadorDraft) o agregar otro infante reutilizando al cuidador existente.
 */

import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SexoInfante } from '../../../domain/models/types';
import { PerfilInfanteResumen } from '../../../domain/services/PerfilService';
import {
  fechaHaceCincoAniosIso,
  hoyIso,
  LIMITES_TEXTO,
} from '../../../domain/services/ValidacionService';
import { AdsButton } from '../../components/AdsButton';
import { AdsCard } from '../../components/AdsCard';
import { AdsDatePickerField } from '../../components/AdsDatePickerField';
import { AdsHeader } from '../../components/AdsHeader';
import { AdsNotice } from '../../components/AdsNotice';
import { AdsProgressBar } from '../../components/AdsProgressBar';
import {
  UnsavedChangesDialog,
  useUnsavedChangesGuard,
} from '../../hooks/useUnsavedChangesGuard';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTypography } from '../../theme/tokens';
import {
  CuidadorDraft,
  OPCIONES_SEXO,
  perfilViewModel,
  usePerfilViewModel,
} from '../../viewmodels/PerfilViewModel';
import {
  CampoFormulario,
  perfilSharedStyles,
  SelectorOpciones,
} from './perfilFormHelpers';

export interface CrearPerfilInfanteScreenProps {
  cuidadorDraft?: CuidadorDraft | null;
  idCuidadorExistente?: number;
  onBack?: () => void;
  onCancelar?: () => void;
  onGuardado?: (resumen: PerfilInfanteResumen) => void;
}

export function CrearPerfilInfanteScreen({
  cuidadorDraft,
  idCuidadorExistente,
  onBack,
  onCancelar,
  onGuardado,
}: CrearPerfilInfanteScreenProps) {
  const { colors } = useAdsTheme();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { cuidadorPrincipal, guardando, guardarNuevoPerfil } = usePerfilViewModel();

  const [nombreCompleto, setNombreCompleto] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [sexo, setSexo] = useState<SexoInfante | ''>('');
  const [alergias, setAlergias] = useState('');
  const [antecedentesMedicos, setAntecedentesMedicos] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [mensajeGeneral, setMensajeGeneral] = useState<string | null>(null);

  const esPrimerRegistro = Boolean(cuidadorDraft);
  const cuidadorVisible = cuidadorDraft ?? cuidadorPrincipal;

  const hayCambiosSinGuardar =
    nombreCompleto.trim().length > 0 ||
    fechaNacimiento.trim().length > 0 ||
    sexo !== '' ||
    alergias.trim().length > 0 ||
    antecedentesMedicos.trim().length > 0;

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

  const manejarGuardar = async () => {
    const validacion = perfilViewModel.validarPasoInfante({
      nombreCompleto,
      fechaNacimiento,
      sexo,
      alergias,
      antecedentesMedicos,
    });

    if (!validacion.valido) {
      setErrores(validacion.errores);
      setMensajeGeneral(
        validacion.errores.fechaNacimiento && Object.keys(validacion.errores).length === 1
          ? validacion.errores.fechaNacimiento
          : 'Complete todos los campos obligatorios para continuar.'
      );
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    setErrores({});
    setMensajeGeneral(null);

    try {
      const resumen = await guardarNuevoPerfil({
        cuidador: cuidadorDraft ?? null,
        idCuidadorExistente: idCuidadorExistente ?? cuidadorPrincipal?.idCuidador,
        infante: {
          nombreCompleto,
          fechaNacimiento,
          sexo,
          alergias,
          antecedentesMedicos,
        },
      });
      allowNextExit();
      onGuardado?.(resumen);
    } catch (err) {
      setMensajeGeneral(
        err instanceof Error ? err.message : 'No fue posible guardar el expediente local.'
      );
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  };

  return (
    <KeyboardAvoidingView
      style={[perfilSharedStyles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <AdsHeader
        title="Datos del infante"
        subtitle={
          esPrimerRegistro
            ? 'Paso 2 de 2 · Expediente (0 a 5 años)'
            : 'Nuevo expediente · Mismo cuidador'
        }
        onBack={onBack ? () => requestExit(onBack) : undefined}
      />

      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={perfilSharedStyles.scrollContent}
      >
        {esPrimerRegistro ? (
          <View style={styles.stepRow}>
            <View style={[styles.stepPill, { backgroundColor: colors.soft }]}>
              <Text style={[AdsTypography.label, { color: colors.primary }]}>Paso 2 de 2</Text>
            </View>
            <AdsProgressBar progress={1} height={8} style={styles.stepBar} />
          </View>
        ) : null}

        {cuidadorVisible ? (
          <AdsNotice
            title={cuidadorVisible.nombreCompleto}
            body={`Cuidador vinculado (${cuidadorVisible.parentesco})`}
            variant="soft"
            icon="user"
          />
        ) : null}

        {mensajeGeneral ? (
          <AdsNotice title="Campos por revisar" body={mensajeGeneral} variant="peach" />
        ) : null}

        <AdsCard style={perfilSharedStyles.cardContent}>
          <Text style={[AdsTypography.section, { color: colors.ink }]}>
            Expediente del infante
          </Text>
          <Text style={[AdsTypography.caption, { color: colors.muted }]}>
            Al guardar se inicializará el esquema de vacunación y los hitos EDI del desarrollo.
          </Text>

          <CampoFormulario
            label="Nombre completo del infante"
            value={nombreCompleto}
            onChangeText={(text) => {
              setNombreCompleto(text);
              if (errores.nombreCompleto) {
                setErrores((prev) => ({ ...prev, nombreCompleto: '' }));
              }
            }}
            placeholder="Ej. Sofía Martínez López"
            obligatorio
            autoCapitalize="words"
            maxLength={LIMITES_TEXTO.nombreCompleto}
            helperText="Solo letras y espacios (sin números ni símbolos)."
            error={errores.nombreCompleto || undefined}
          />

          <AdsDatePickerField
            label="Fecha de nacimiento"
            value={fechaNacimiento}
            onChange={(iso) => {
              setFechaNacimiento(iso);
              if (errores.fechaNacimiento) {
                setErrores((prev) => ({ ...prev, fechaNacimiento: '' }));
              }
            }}
            placeholder="Seleccionar fecha"
            required
            minDate={fechaHaceCincoAniosIso()}
            maxDate={hoyIso()}
            helperText="Rango permitido: de 0 a 5 años cumplidos."
            error={errores.fechaNacimiento || undefined}
            testID="infante-fecha-picker"
          />

          <SelectorOpciones
            label="Sexo"
            opciones={OPCIONES_SEXO}
            valorSeleccionado={sexo}
            onSeleccionar={(valor) => {
              setSexo(valor);
              if (errores.sexo) {
                setErrores((prev) => ({ ...prev, sexo: '' }));
              }
            }}
            obligatorio
            error={errores.sexo || undefined}
          />

          <CampoFormulario
            label="Alergias (opcional)"
            value={alergias}
            onChangeText={(text) => {
              setAlergias(text);
              if (errores.alergias) {
                setErrores((prev) => ({ ...prev, alergias: '' }));
              }
            }}
            placeholder="Ej. Proteína de leche de vaca, penicilina o ninguna"
            multiline
            maxLength={LIMITES_TEXTO.alergias}
            error={errores.alergias || undefined}
          />

          <CampoFormulario
            label="Antecedentes médicos relevantes (opcional)"
            value={antecedentesMedicos}
            onChangeText={(text) => {
              setAntecedentesMedicos(text);
              if (errores.antecedentesMedicos) {
                setErrores((prev) => ({ ...prev, antecedentesMedicos: '' }));
              }
            }}
            placeholder="Ej. Nacimiento a término, sin hospitalizaciones previas"
            multiline
            maxLength={LIMITES_TEXTO.antecedentesMedicos}
            error={errores.antecedentesMedicos || undefined}
          />
        </AdsCard>

        <View style={perfilSharedStyles.buttonRow}>
          <AdsButton
            title="Cancelar"
            variant="secondary"
            compact
            disabled={guardando}
            onPress={
              onCancelar || onBack ? () => requestExit(onCancelar ?? onBack) : undefined
            }
            style={perfilSharedStyles.rowButton}
          />

          <AdsButton
            title={guardando ? 'Guardando...' : 'Guardar perfil'}
            variant="primary"
            compact
            leftIcon="check"
            loading={guardando}
            onPress={manejarGuardar}
            style={perfilSharedStyles.rowButton}
          />
        </View>
      </ScrollView>

      <UnsavedChangesDialog
        visible={dialogoVisible}
        onConfirm={confirmDiscard}
        onCancel={cancelDiscard}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.md,
  },
  stepPill: {
    paddingHorizontal: AdsSpacing.md,
    paddingVertical: 6,
    borderRadius: AdsRadius.pill,
  },
  stepBar: {
    flex: 1,
  },
});
