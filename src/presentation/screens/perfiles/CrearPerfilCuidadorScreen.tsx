/**
 * Pantalla 03 · Crear perfil — Paso 1 de 2: Datos del cuidador (CU-01 / RF-01).
 */

import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Parentesco } from '../../../domain/models/types';
import { LIMITES_TEXTO } from '../../../domain/services/ValidacionService';
import { AdsHeader } from '../../components/AdsHeader';
import { AdsIcon } from '../../components/AdsIcon';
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
  useSolidContrastColor,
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
  const solidContrastText = useSolidContrastColor();

  const [nombreCompleto, setNombreCompleto] = useState(initialValues?.nombreCompleto ?? '');
  const [parentesco, setParentesco] = useState<Parentesco | ''>(
    initialValues?.parentesco ?? ''
  );
  const [telefonoContacto, setTelefonoContacto] = useState(
    initialValues?.telefonoContacto ?? ''
  );
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [mensajeGeneral, setMensajeGeneral] = useState<string | null>(null);

  const manejarContinuar = () => {
    const validacion = perfilViewModel.validarPasoCuidador({
      nombreCompleto,
      parentesco,
      telefonoContacto,
    });

    if (!validacion.valido) {
      setErrores(validacion.errores);
      setMensajeGeneral('Complete todos los campos obligatorios para continuar.');
      return;
    }

    setErrores({});
    setMensajeGeneral(null);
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
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AdsHeader
        title="Nuevo perfil"
        subtitle="Paso 1 de 2 · Cuidador responsable"
        onBack={onBack}
      />

      <ScrollView contentContainerStyle={perfilSharedStyles.scrollContent}>
        {/* Indicador de paso */}
        <View style={styles.stepRow}>
          <View style={[styles.stepPill, { backgroundColor: colors.soft }]}>
            <Text style={[AdsTypography.label, { color: colors.primary }]}>Paso 1 de 2</Text>
          </View>
          <View style={[styles.stepTrack, { backgroundColor: colors.soft }]}>
            <View style={[styles.stepFill, { backgroundColor: colors.primary, width: '50%' }]} />
          </View>
        </View>

        {mensajeGeneral ? (
          <View style={[perfilSharedStyles.noticeBox, { backgroundColor: colors.peach }]}>
            <AdsIcon name="alert" size={20} color={colors.peachInk} />
            <Text style={[AdsTypography.body, { color: colors.peachInk, flex: 1 }]}>
              {mensajeGeneral}
            </Text>
          </View>
        ) : null}

        <View
          style={[
            perfilSharedStyles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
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
        </View>

        <View style={perfilSharedStyles.buttonRow}>
          {onCancelar ? (
            <TouchableOpacity
              onPress={onCancelar}
              accessibilityRole="button"
              style={[
                perfilSharedStyles.secondaryButton,
                { flex: 1, borderColor: colors.border, backgroundColor: colors.surface },
              ]}
            >
              <Text style={[AdsTypography.label, { color: colors.ink }]}>Cancelar</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            onPress={manejarContinuar}
            accessibilityRole="button"
            style={[
              perfilSharedStyles.primaryButton,
              { flex: 1, backgroundColor: colors.primary },
            ]}
          >
            <Text style={[AdsTypography.label, { color: solidContrastText }]}>Continuar</Text>
            <AdsIcon name="right" size={18} color={solidContrastText} />
          </TouchableOpacity>
        </View>
      </ScrollView>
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
  stepTrack: {
    flex: 1,
    height: 8,
    borderRadius: AdsRadius.pill,
    overflow: 'hidden',
  },
  stepFill: {
    height: '100%',
    borderRadius: AdsRadius.pill,
  },
});
