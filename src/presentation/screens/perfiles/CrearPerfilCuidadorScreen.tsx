/**
 * Pantalla 03 · Crear perfil — Paso 1 de 2: Datos del cuidador (CU-01 / RF-01).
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
import { Parentesco } from '../../../domain/models/types';
import { LIMITES_TEXTO } from '../../../domain/services/ValidacionService';
import { AdsButton } from '../../components/AdsButton';
import { AdsCard } from '../../components/AdsCard';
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
  OPCIONES_PARENTESCO,
  perfilViewModel,
} from '../../viewmodels/PerfilViewModel';
import {
  CampoFormulario,
  perfilSharedStyles,
  SelectorOpciones,
} from './perfilFormHelpers';

export interface CrearPerfilCuidadorScreenProps {
  initialValues?: Partial<CuidadorDraft>;
  onBack?: () => void;
  onCancelar?: () => void;
  onContinuar: (cuidador: CuidadorDraft) => void;
}

export function CrearPerfilCuidadorScreen({
  initialValues,
  onBack,
  onCancelar,
  onContinuar,
}: CrearPerfilCuidadorScreenProps) {
  const { colors } = useAdsTheme();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [nombreCompleto, setNombreCompleto] = useState(initialValues?.nombreCompleto ?? '');
  const [parentesco, setParentesco] = useState<Parentesco | ''>(
    initialValues?.parentesco ?? ''
  );
  const [telefonoContacto, setTelefonoContacto] = useState(
    initialValues?.telefonoContacto ?? ''
  );
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [mensajeGeneral, setMensajeGeneral] = useState<string | null>(null);

  const hayCambiosSinGuardar =
    nombreCompleto.trim() !== (initialValues?.nombreCompleto ?? '').trim() ||
    parentesco !== (initialValues?.parentesco ?? '') ||
    telefonoContacto.trim() !== (initialValues?.telefonoContacto ?? '').trim();

  const {
    dialogVisible: dialogoVisible,
    requestExit,
    confirmDiscard,
    cancelDiscard,
    allowNextExit,
  } = useUnsavedChangesGuard({
    hasUnsavedChanges: hayCambiosSinGuardar,
  });

  const manejarContinuar = () => {
    const validacion = perfilViewModel.validarPasoCuidador({
      nombreCompleto,
      parentesco,
      telefonoContacto,
    });

    if (!validacion.valido) {
      setErrores(validacion.errores);
      setMensajeGeneral('Complete todos los campos obligatorios para continuar.');
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    setErrores({});
    setMensajeGeneral(null);
    allowNextExit();
    onContinuar(
      perfilViewModel.normalizarDraftCuidador({
        nombreCompleto,
        parentesco,
        telefonoContacto,
      })
    );
  };

  return (
    <KeyboardAvoidingView
      style={[perfilSharedStyles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <AdsHeader
        title="Nuevo perfil"
        subtitle="Paso 1 de 2 · Cuidador responsable"
        onBack={onBack ? () => requestExit(onBack) : undefined}
      />

      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={perfilSharedStyles.scrollContent}
      >
        <View style={styles.stepRow}>
          <View style={[styles.stepPill, { backgroundColor: colors.soft }]}>
            <Text style={[AdsTypography.label, { color: colors.primary }]}>Paso 1 de 2</Text>
          </View>
          <AdsProgressBar progress={0.5} height={8} style={styles.stepBar} />
        </View>

        {mensajeGeneral ? (
          <AdsNotice title="Campos por revisar" body={mensajeGeneral} variant="peach" />
        ) : null}

        <AdsCard style={perfilSharedStyles.cardContent}>
          <Text style={[AdsTypography.section, { color: colors.ink }]}>
            Datos del cuidador o tutor
          </Text>
          <Text style={[AdsTypography.caption, { color: colors.muted }]}>
            Los campos marcados con * son obligatorios. La información se cifra localmente.
          </Text>

          <CampoFormulario
            label="Nombre completo"
            value={nombreCompleto}
            onChangeText={(text) => {
              setNombreCompleto(text);
              if (errores.nombreCompleto) {
                setErrores((prev) => ({ ...prev, nombreCompleto: '' }));
              }
            }}
            placeholder="Ej. María López Hernández"
            obligatorio
            autoCapitalize="words"
            maxLength={LIMITES_TEXTO.nombreCompleto}
            helperText="Solo letras y espacios (sin números ni símbolos)."
            error={errores.nombreCompleto || undefined}
          />

          <SelectorOpciones
            label="Parentesco"
            opciones={OPCIONES_PARENTESCO}
            valorSeleccionado={parentesco}
            onSeleccionar={(valor) => {
              setParentesco(valor);
              if (errores.parentesco) {
                setErrores((prev) => ({ ...prev, parentesco: '' }));
              }
            }}
            obligatorio
            error={errores.parentesco || undefined}
          />

          <CampoFormulario
            label="Teléfono de contacto (opcional)"
            value={telefonoContacto}
            onChangeText={(text) => {
              const soloDigitos = text.replace(/[^\d]/g, '');
              setTelefonoContacto(soloDigitos);
              if (errores.telefonoContacto) {
                setErrores((prev) => ({ ...prev, telefonoContacto: '' }));
              }
            }}
            placeholder="10 dígitos (ej. 5512345678)"
            keyboardType="phone-pad"
            maxLength={10}
            helperText="Opcional · 10 dígitos sin espacios ni guiones."
            error={errores.telefonoContacto || undefined}
          />
        </AdsCard>

        <View style={perfilSharedStyles.buttonRow}>
          {onCancelar ? (
            <AdsButton
              title="Cancelar"
              variant="secondary"
              compact
              onPress={() => requestExit(onCancelar)}
              style={perfilSharedStyles.rowButton}
            />
          ) : null}

          <AdsButton
            title="Continuar"
            variant="primary"
            compact
            leftIcon="right"
            onPress={manejarContinuar}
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
