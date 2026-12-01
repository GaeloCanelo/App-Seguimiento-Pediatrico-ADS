/**
 * Pantalla 04 · Crear perfil — Paso 2 de 2: Datos del infante (CU-01 / RF-01).
 * Soporta creación inicial (con CuidadorDraft) o agregar otro infante reutilizando al cuidador existente.
 */

import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SexoInfante } from '../../../domain/models/types';
import { PerfilInfanteResumen } from '../../../domain/services/PerfilService';
import {
  fechaHaceCincoAniosIso,
  hoyIso,
  LIMITES_TEXTO,
} from '../../../domain/services/ValidacionService';
import { AdsDatePickerField } from '../../components/AdsDatePickerField';
import { AdsHeader } from '../../components/AdsHeader';
import { AdsIcon } from '../../components/AdsIcon';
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
  useSolidContrastColor,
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
  const solidContrastText = useSolidContrastColor();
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
      Alert.alert('Perfil guardado', 'Perfil guardado exitosamente.');
      onGuardado?.(resumen);
    } catch (err) {
      setMensajeGeneral(
        err instanceof Error ? err.message : 'No fue posible guardar el expediente local.'
      );
    }
  };

  return (
    <KeyboardAvoidingView
      style={[perfilSharedStyles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AdsHeader
        title="Datos del infante"
        subtitle={
          esPrimerRegistro
            ? 'Paso 2 de 2 · Expediente (0 a 5 años)'
            : 'Nuevo expediente · Mismo cuidador'
        }
        onBack={onBack}
      />

      <ScrollView contentContainerStyle={perfilSharedStyles.scrollContent}>
        {esPrimerRegistro ? (
          <View style={styles.stepRow}>
            <View style={[styles.stepPill, { backgroundColor: colors.soft }]}>
              <Text style={[AdsTypography.label, { color: colors.primary }]}>Paso 2 de 2</Text>
            </View>
            <View style={[styles.stepTrack, { backgroundColor: colors.soft }]}>
              <View style={[styles.stepFill, { backgroundColor: colors.primary, width: '100%' }]} />
            </View>
          </View>
        ) : null}

        {cuidadorVisible ? (
          <View style={[perfilSharedStyles.noticeBox, { backgroundColor: colors.soft }]}>
            <AdsIcon name="user" size={20} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                Cuidador vinculado ({cuidadorVisible.parentesco})
              </Text>
              <Text style={[AdsTypography.label, { color: colors.ink }]}>
                {cuidadorVisible.nombreCompleto}
              </Text>
            </View>
          </View>
        ) : null}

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
        </View>

        <View style={perfilSharedStyles.buttonRow}>
          <TouchableOpacity
            onPress={onCancelar ?? onBack}
            disabled={guardando}
            accessibilityRole="button"
            style={[
              perfilSharedStyles.secondaryButton,
              { flex: 1, borderColor: colors.border, backgroundColor: colors.surface },
            ]}
          >
            <Text style={[AdsTypography.label, { color: colors.ink }]}>Cancelar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={manejarGuardar}
            disabled={guardando}
            accessibilityRole="button"
            style={[
              perfilSharedStyles.primaryButton,
              { flex: 1, backgroundColor: colors.primary, opacity: guardando ? 0.7 : 1 },
            ]}
          >
            {guardando ? (
              <ActivityIndicator size="small" color={solidContrastText} />
            ) : (
              <AdsIcon name="check" size={18} color={solidContrastText} />
            )}
            <Text style={[AdsTypography.label, { color: solidContrastText }]}>
              {guardando ? 'Guardando...' : 'Guardar perfil'}
            </Text>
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
