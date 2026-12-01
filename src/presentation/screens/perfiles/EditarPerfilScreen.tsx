/**
 * Pantalla 06 · Editar perfil + eliminación de infante con confirmación explícita (CU-01 / Act. 5 §8.2).
 */

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Parentesco, SexoInfante } from '../../../domain/models/types';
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
  OPCIONES_PARENTESCO,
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

export interface EditarPerfilScreenProps {
  idInfante?: number;
  onBack?: () => void;
  onCancelar?: () => void;
  onGuardado?: (resumen: PerfilInfanteResumen) => void;
  onEliminado?: (siguienteActivo: PerfilInfanteResumen | null) => void;
}

export function EditarPerfilScreen({
  idInfante,
  onBack,
  onCancelar,
  onGuardado,
  onEliminado,
}: EditarPerfilScreenProps) {
  const { colors } = useAdsTheme();
  const solidContrastText = useSolidContrastColor();
  const { perfiles, resumenActivo, guardando, actualizarPerfil, eliminarPerfil } =
    usePerfilViewModel();

  const objetivo =
    (idInfante !== undefined
      ? perfiles.find((p) => p.infante.idInfante === idInfante)
      : undefined) ?? resumenActivo;

  const [cuidadorNombre, setCuidadorNombre] = useState(
    objetivo?.cuidador.nombreCompleto ?? ''
  );
  const [parentesco, setParentesco] = useState<Parentesco | ''>(
    objetivo?.cuidador.parentesco ?? ''
  );
  const [telefonoContacto, setTelefonoContacto] = useState(
    objetivo?.cuidador.telefonoContacto ?? ''
  );

  const [infanteNombre, setInfanteNombre] = useState(objetivo?.infante.nombreCompleto ?? '');
  const [fechaNacimiento, setFechaNacimiento] = useState(
    objetivo?.infante.fechaNacimiento ?? ''
  );
  const [sexo, setSexo] = useState<SexoInfante | ''>(objetivo?.infante.sexo ?? '');
  const [alergias, setAlergias] = useState(objetivo?.infante.alergias ?? '');
  const [antecedentesMedicos, setAntecedentesMedicos] = useState(
    objetivo?.infante.antecedentesMedicos ?? ''
  );

  const [errores, setErrores] = useState<Record<string, string>>({});
  const [mensajeGeneral, setMensajeGeneral] = useState<string | null>(null);
  const [confirmandoEliminacion, setConfirmandoEliminacion] = useState(false);

  useEffect(() => {
    if (!objetivo) {
      return;
    }
    setCuidadorNombre(objetivo.cuidador.nombreCompleto);
    setParentesco(objetivo.cuidador.parentesco);
    setTelefonoContacto(objetivo.cuidador.telefonoContacto ?? '');
    setInfanteNombre(objetivo.infante.nombreCompleto);
    setFechaNacimiento(objetivo.infante.fechaNacimiento);
    setSexo(objetivo.infante.sexo);
    setAlergias(objetivo.infante.alergias ?? '');
    setAntecedentesMedicos(objetivo.infante.antecedentesMedicos ?? '');
  }, [objetivo?.infante.idInfante]);

  if (!objetivo) {
    return (
      <View style={[perfilSharedStyles.root, { backgroundColor: colors.background }]}>
        <AdsHeader title="Editar perfil" subtitle="Sin perfil disponible" onBack={onBack} />
        <ScrollView contentContainerStyle={perfilSharedStyles.scrollContent}>
          <View
            style={[
              perfilSharedStyles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[AdsTypography.body, { color: colors.muted }]}>
              No se encontró un perfil activo para editar.
            </Text>
          </View>
        </ScrollView>
      </View>
    );
  }

  const manejarGuardar = async () => {
    const valCuidador = perfilViewModel.validarPasoCuidador({
      nombreCompleto: cuidadorNombre,
      parentesco,
      telefonoContacto,
    });
    const valInfante = perfilViewModel.validarPasoInfante({
      nombreCompleto: infanteNombre,
      fechaNacimiento,
      sexo,
      alergias,
      antecedentesMedicos,
    });

    const erroresCombinados: Record<string, string> = {};
    if (valCuidador.errores.nombreCompleto) {
      erroresCombinados.cuidadorNombre = valCuidador.errores.nombreCompleto;
    }
    if (valCuidador.errores.parentesco) {
      erroresCombinados.parentesco = valCuidador.errores.parentesco;
    }
    if (valCuidador.errores.telefonoContacto) {
      erroresCombinados.telefonoContacto = valCuidador.errores.telefonoContacto;
    }
    if (valInfante.errores.nombreCompleto) {
      erroresCombinados.infanteNombre = valInfante.errores.nombreCompleto;
    }
    if (valInfante.errores.fechaNacimiento) {
      erroresCombinados.fechaNacimiento = valInfante.errores.fechaNacimiento;
    }
    if (valInfante.errores.sexo) {
      erroresCombinados.sexo = valInfante.errores.sexo;
    }
    if (valInfante.errores.alergias) {
      erroresCombinados.alergias = valInfante.errores.alergias;
    }
    if (valInfante.errores.antecedentesMedicos) {
      erroresCombinados.antecedentesMedicos = valInfante.errores.antecedentesMedicos;
    }

    if (Object.keys(erroresCombinados).length > 0) {
      setErrores(erroresCombinados);
      setMensajeGeneral('Revisa los campos marcados en rojo antes de guardar.');
      return;
    }

    setErrores({});
    setMensajeGeneral(null);

    try {
      const actualizado = await actualizarPerfil({
        idInfante: objetivo.infante.idInfante,
        idCuidador: objetivo.cuidador.idCuidador,
        cuidador: {
          nombreCompleto: cuidadorNombre,
          parentesco,
          telefonoContacto,
        },
        infante: {
          nombreCompleto: infanteNombre,
          fechaNacimiento,
          sexo,
          alergias,
          antecedentesMedicos,
        },
      });
      Alert.alert('Perfil guardado', 'Perfil guardado exitosamente.');
      onGuardado?.(actualizado);
    } catch (err) {
      setMensajeGeneral(
        err instanceof Error ? err.message : 'No fue posible actualizar el perfil.'
      );
    }
  };

  const ejecutarEliminacion = async () => {
    setConfirmandoEliminacion(false);
    try {
      const siguiente = await eliminarPerfil(objetivo.infante.idInfante);
      onEliminado?.(siguiente);
    } catch (err) {
      setMensajeGeneral(
        err instanceof Error ? err.message : 'No fue posible eliminar el perfil.'
      );
    }
  };

  return (
    <KeyboardAvoidingView
      style={[perfilSharedStyles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AdsHeader
        title="Editar perfil"
        subtitle={`Expediente de ${objetivo.infante.nombreCompleto}`}
        onBack={onBack}
      />

      <ScrollView contentContainerStyle={perfilSharedStyles.scrollContent}>
        {mensajeGeneral ? (
          <View style={[perfilSharedStyles.noticeBox, { backgroundColor: colors.peach }]}>
            <AdsIcon name="alert" size={20} color={colors.peachInk} />
            <Text style={[AdsTypography.body, { color: colors.peachInk, flex: 1 }]}>
              {mensajeGeneral}
            </Text>
          </View>
        ) : null}

        {/* Sección Cuidador */}
        <View
          style={[
            perfilSharedStyles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[AdsTypography.section, { color: colors.ink }]}>
            Datos del cuidador
          </Text>

          <CampoFormulario
            label="Nombre completo"
            value={cuidadorNombre}
            onChangeText={(text) => {
              setCuidadorNombre(text);
              if (errores.cuidadorNombre) {
                setErrores((prev) => ({ ...prev, cuidadorNombre: '' }));
              }
            }}
            placeholder="Nombre completo del cuidador"
            obligatorio
            autoCapitalize="words"
            maxLength={LIMITES_TEXTO.nombreCompleto}
            helperText="Solo letras y espacios (sin números ni símbolos)."
            error={errores.cuidadorNombre || undefined}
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
              setTelefonoContacto(text.replace(/[^\d]/g, ''));
              if (errores.telefonoContacto) {
                setErrores((prev) => ({ ...prev, telefonoContacto: '' }));
              }
            }}
            placeholder="10 dígitos"
            keyboardType="phone-pad"
            maxLength={10}
            error={errores.telefonoContacto || undefined}
          />
        </View>

        {/* Sección Infante */}
        <View
          style={[
            perfilSharedStyles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[AdsTypography.section, { color: colors.ink }]}>
            Datos del infante
          </Text>

          <CampoFormulario
            label="Nombre completo del infante"
            value={infanteNombre}
            onChangeText={(text) => {
              setInfanteNombre(text);
              if (errores.infanteNombre) {
                setErrores((prev) => ({ ...prev, infanteNombre: '' }));
              }
            }}
            placeholder="Nombre completo del infante"
            obligatorio
            autoCapitalize="words"
            maxLength={LIMITES_TEXTO.nombreCompleto}
            helperText="Solo letras y espacios (sin números ni símbolos)."
            error={errores.infanteNombre || undefined}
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
            testID="editar-infante-fecha-picker"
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
            placeholder="Alergias conocidas"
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
            placeholder="Antecedentes médicos"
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
              {guardando ? 'Guardando...' : 'Guardar cambios'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Zona de peligro: Eliminar perfil */}
        <View
          style={[
            perfilSharedStyles.card,
            { backgroundColor: colors.surface, borderColor: colors.danger },
          ]}
        >
          <Text style={[AdsTypography.section, { color: colors.danger }]}>
            Eliminar expediente
          </Text>
          <Text style={[AdsTypography.body, { color: colors.muted }]}>
            Al eliminar este perfil se borrarán de forma permanente sus mediciones somatométricas,
            dosis de vacunación e hitos registrados en este dispositivo.
          </Text>

          <TouchableOpacity
            onPress={() => setConfirmandoEliminacion(true)}
            disabled={guardando}
            accessibilityRole="button"
            style={[
              perfilSharedStyles.primaryButton,
              { backgroundColor: colors.danger },
            ]}
          >
            <AdsIcon name="trash" size={18} color={solidContrastText} />
            <Text style={[AdsTypography.label, { color: solidContrastText }]}>Eliminar perfil</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Modal de confirmación explícita para borrado en cascada */}
      <Modal
        visible={confirmandoEliminacion}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmandoEliminacion(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.modalIcon, { backgroundColor: colors.peach }]}>
              <AdsIcon name="alert" size={26} color={colors.danger} />
            </View>
            <Text style={[AdsTypography.title, { color: colors.ink, textAlign: 'center' }]}>
              ¿Eliminar perfil?
            </Text>
            <Text style={[AdsTypography.body, { color: colors.muted, textAlign: 'center' }]}>
              Se eliminará permanentemente el expediente de{' '}
              <Text style={{ fontWeight: '700', color: colors.ink }}>
                {objetivo.infante.nombreCompleto}
              </Text>
              , incluyendo todas sus mediciones, vacunas e hitos. Esta acción no se puede deshacer.
            </Text>

            <View style={perfilSharedStyles.buttonRow}>
              <TouchableOpacity
                onPress={() => setConfirmandoEliminacion(false)}
                accessibilityRole="button"
                style={[
                  perfilSharedStyles.secondaryButton,
                  { flex: 1, borderColor: colors.border, backgroundColor: colors.background },
                ]}
              >
                <Text style={[AdsTypography.label, { color: colors.ink }]}>Conservar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={ejecutarEliminacion}
                accessibilityRole="button"
                style={[
                  perfilSharedStyles.primaryButton,
                  { flex: 1, backgroundColor: colors.danger },
                ]}
              >
                <Text style={[AdsTypography.label, { color: solidContrastText }]}>Sí, eliminar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 26, 43, 0.58)',
    justifyContent: 'center',
    padding: AdsSpacing.xl,
  },
  modalCard: {
    borderRadius: AdsRadius.lg,
    padding: AdsSpacing.xl,
    borderWidth: 1,
    gap: AdsSpacing.md,
    alignItems: 'center',
  },
  modalIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
