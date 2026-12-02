/**
 * Pantalla 06 · Editar perfil + eliminación de infante con confirmación explícita (CU-01 / Act. 5 §8.2).
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { Parentesco, SexoInfante } from '../../../domain/models/types';
import {
  FechaTopeRegistros,
  PerfilInfanteResumen,
} from '../../../domain/services/PerfilService';
import {
  fechaHaceCincoAniosIso,
  hoyIso,
  LIMITES_TEXTO,
} from '../../../domain/services/ValidacionService';
import { AdsButton } from '../../components/AdsButton';
import { AdsCard } from '../../components/AdsCard';
import { AdsDatePickerField } from '../../components/AdsDatePickerField';
import { AdsDialog } from '../../components/AdsDialog';
import { AdsHeader } from '../../components/AdsHeader';
import { AdsNotice } from '../../components/AdsNotice';
import {
  UnsavedChangesDialog,
  useUnsavedChangesGuard,
} from '../../hooks/useUnsavedChangesGuard';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsTypography } from '../../theme/tokens';
import {
  formatearFechaLegible,
  OPCIONES_PARENTESCO,
  OPCIONES_SEXO,
  perfilViewModel,
  usePerfilViewModel,
} from '../../viewmodels/PerfilViewModel';
import {
  CampoFormulario,
  perfilSharedStyles,
  SelectorOpciones,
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
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const {
    perfiles,
    resumenActivo,
    guardando,
    actualizarPerfil,
    eliminarPerfil,
    obtenerFechaTopeEdicion,
  } = usePerfilViewModel();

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

  const hayCambiosSinGuardar =
    Boolean(objetivo) &&
    (cuidadorNombre.trim() !== (objetivo?.cuidador.nombreCompleto ?? '').trim() ||
      parentesco !== (objetivo?.cuidador.parentesco ?? '') ||
      telefonoContacto.trim() !== (objetivo?.cuidador.telefonoContacto ?? '').trim() ||
      infanteNombre.trim() !== (objetivo?.infante.nombreCompleto ?? '').trim() ||
      fechaNacimiento !== (objetivo?.infante.fechaNacimiento ?? '') ||
      sexo !== (objetivo?.infante.sexo ?? '') ||
      alergias.trim() !== (objetivo?.infante.alergias ?? '').trim() ||
      antecedentesMedicos.trim() !== (objetivo?.infante.antecedentesMedicos ?? '').trim());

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
  const [mensajeGeneral, setMensajeGeneral] = useState<string | null>(null);
  const [confirmandoEliminacion, setConfirmandoEliminacion] = useState(false);
  const [fechaTopeRegistros, setFechaTopeRegistros] = useState<FechaTopeRegistros | null>(null);

  useEffect(() => {
    if (!objetivo) {
      setFechaTopeRegistros(null);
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

    let activo = true;
    obtenerFechaTopeEdicion(objetivo.infante.idInfante)
      .then((tope) => {
        if (activo) {
          setFechaTopeRegistros(tope);
        }
      })
      .catch(() => {
        if (activo) {
          setFechaTopeRegistros(null);
        }
      });

    return () => {
      activo = false;
    };
  }, [objetivo?.infante.idInfante, obtenerFechaTopeEdicion]);

  if (!objetivo) {
    return (
      <View style={[perfilSharedStyles.root, { backgroundColor: colors.background }]}>
        <AdsHeader title="Editar perfil" subtitle="Sin perfil disponible" onBack={onBack} />
        <ScrollView contentContainerStyle={perfilSharedStyles.scrollContent}>
          <AdsCard>
            <Text style={[AdsTypography.body, { color: colors.muted }]}>
              No se encontró un perfil activo para editar.
            </Text>
          </AdsCard>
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
    } else if (
      fechaTopeRegistros &&
      fechaNacimiento.trim() > fechaTopeRegistros.fechaLimite
    ) {
      erroresCombinados.fechaNacimiento = `La fecha de nacimiento no puede ser posterior a ${fechaTopeRegistros.detalle} (${fechaTopeRegistros.fechaLimite}).`;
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
      scrollRef.current?.scrollTo({ y: 0, animated: true });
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
      allowNextExit();
      onGuardado?.(actualizado);
    } catch (err) {
      setMensajeGeneral(
        err instanceof Error ? err.message : 'No fue posible actualizar el perfil.'
      );
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  };

  const ejecutarEliminacion = async () => {
    setConfirmandoEliminacion(false);
    try {
      const siguiente = await eliminarPerfil(objetivo.infante.idInfante);
      allowNextExit();
      onEliminado?.(siguiente);
    } catch (err) {
      setMensajeGeneral(
        err instanceof Error ? err.message : 'No fue posible eliminar el perfil.'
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
        title="Editar perfil"
        subtitle={`Expediente de ${objetivo.infante.nombreCompleto}`}
        onBack={onBack ? () => requestExit(onBack) : undefined}
      />

      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={perfilSharedStyles.scrollContent}
      >
        {mensajeGeneral ? (
          <AdsNotice title="Revisa los datos" body={mensajeGeneral} variant="peach" />
        ) : null}

        <AdsCard style={perfilSharedStyles.cardContent}>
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
        </AdsCard>

        <AdsCard style={perfilSharedStyles.cardContent}>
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
            maxDate={
              fechaTopeRegistros && fechaTopeRegistros.fechaLimite < hoyIso()
                ? fechaTopeRegistros.fechaLimite
                : hoyIso()
            }
            helperText={
              fechaTopeRegistros
                ? `Rango permitido: 0 a 5 años (máximo ${formatearFechaLegible(
                    fechaTopeRegistros.fechaLimite
                  )} por ${fechaTopeRegistros.detalle}).`
                : 'Rango permitido: de 0 a 5 años cumplidos.'
            }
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
            title={guardando ? 'Guardando...' : 'Guardar cambios'}
            variant="primary"
            compact
            leftIcon="check"
            loading={guardando}
            onPress={manejarGuardar}
            style={perfilSharedStyles.rowButton}
          />
        </View>

        <AdsCard style={[perfilSharedStyles.cardContent, { borderColor: colors.danger }]}>
          <Text style={[AdsTypography.section, { color: colors.danger }]}>
            Eliminar expediente
          </Text>
          <Text style={[AdsTypography.body, { color: colors.muted }]}>
            Al eliminar este perfil se borrarán de forma permanente sus mediciones somatométricas,
            dosis de vacunación e hitos registrados en este dispositivo.
          </Text>

          <AdsButton
            title="Eliminar perfil"
            variant="danger"
            leftIcon="trash"
            disabled={guardando}
            onPress={() => setConfirmandoEliminacion(true)}
          />
        </AdsCard>
      </ScrollView>

      <AdsDialog
        visible={confirmandoEliminacion}
        variant="destructive"
        title="¿Eliminar perfil?"
        message={`Se eliminará permanentemente el expediente de ${objetivo.infante.nombreCompleto}, incluyendo todas sus mediciones, vacunas e hitos. Esta acción no se puede deshacer.`}
        confirmLabel="Sí, eliminar"
        cancelLabel="Conservar"
        onConfirm={ejecutarEliminacion}
        onCancel={() => setConfirmandoEliminacion(false)}
      />

      <UnsavedChangesDialog
        visible={dialogoVisible}
        onConfirm={confirmDiscard}
        onCancel={cancelDiscard}
      />
    </KeyboardAvoidingView>
  );
}
