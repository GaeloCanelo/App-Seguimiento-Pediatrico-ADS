/**
 * Pantalla Editar medición somatométrica (CU-02 / RF-02).
 * Permite modificar fecha, peso, talla y perímetro cefálico, detecta fechas duplicadas,
 * muestra avisos amarillos no bloqueantes y permite eliminar con diálogo AdsDialog.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MedicionSomatometrica } from '../../../domain/models/types';
import { AdsButton } from '../../components/AdsButton';
import { AdsCard } from '../../components/AdsCard';
import { AdsDialog } from '../../components/AdsDialog';
import { AdsHeader } from '../../components/AdsHeader';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsSpacing, AdsTypography } from '../../theme/tokens';
import {
  formatearFechaMedicion,
  MedicionDuplicadaError,
  useCrecimientoViewModel,
} from '../../viewmodels/CrecimientoViewModel';
import { MedicionFormFields } from './medicionFormHelpers';

export interface EditarMedicionScreenProps {
  idMedicion?: number;
  medicion?: MedicionSomatometrica;
  onBack?: () => void;
  onCancelar?: () => void;
  onGuardado?: (medicion: MedicionSomatometrica, advertencias: string[]) => void;
  onEliminado?: () => void;
  onIrAEditarOtra?: (medicion: MedicionSomatometrica) => void;
}

export function EditarMedicionScreen({
  idMedicion,
  medicion: medicionProp,
  onBack,
  onCancelar,
  onGuardado,
  onEliminado,
  onIrAEditarOtra,
}: EditarMedicionScreenProps) {
  const { colors } = useAdsTheme();
  const {
    infanteActivo,
    historialCompleto,
    guardando,
    validarFormulario,
    verificarDuplicadoPorFecha,
    obtenerMedicion,
    editarMedicion,
    eliminarMedicion,
  } = useCrecimientoViewModel();

  const idObjetivo = idMedicion ?? medicionProp?.idMedicion;
  const medicionEnLista = useMemo(
    () =>
      idObjetivo !== undefined
        ? historialCompleto.find((m) => m.idMedicion === idObjetivo) ?? null
        : null,
    [historialCompleto, idObjetivo]
  );

  const [medicionCargada, setMedicionCargada] =
    useState<MedicionSomatometrica | null>(medicionProp ?? null);
  const [cargandoRegistro, setCargandoRegistro] = useState<boolean>(false);

  const medicionActual = medicionEnLista ?? medicionCargada;

  const [fechaMedicion, setFechaMedicion] = useState<string>(
    medicionActual?.fechaMedicion ?? ''
  );
  const [pesoTexto, setPesoTexto] = useState<string>(
    medicionActual ? String(medicionActual.pesoKg) : ''
  );
  const [tallaTexto, setTallaTexto] = useState<string>(
    medicionActual ? String(medicionActual.tallaCm) : ''
  );
  const [perimetroTexto, setPerimetroTexto] = useState<string>(
    medicionActual ? String(medicionActual.perimetroCefalicoCm) : ''
  );

  const [errores, setErrores] = useState<Record<string, string>>({});
  const [mensajeGeneral, setMensajeGeneral] = useState<string | null>(null);
  const [confirmandoEliminar, setConfirmandoEliminar] = useState<boolean>(false);
  const [medicionDuplicada, setMedicionDuplicada] =
    useState<MedicionSomatometrica | null>(null);

  useEffect(() => {
    if (medicionEnLista || medicionProp || idObjetivo === undefined) {
      return;
    }
    let activo = true;
    setCargandoRegistro(true);
    obtenerMedicion(idObjetivo)
      .then((res) => {
        if (activo) {
          setMedicionCargada(res);
        }
      })
      .finally(() => {
        if (activo) {
          setCargandoRegistro(false);
        }
      });

    return () => {
      activo = false;
    };
  }, [idObjetivo, medicionEnLista, medicionProp, obtenerMedicion]);

  useEffect(() => {
    if (!medicionActual) {
      return;
    }
    setFechaMedicion(medicionActual.fechaMedicion);
    setPesoTexto(String(medicionActual.pesoKg));
    setTallaTexto(String(medicionActual.tallaCm));
    setPerimetroTexto(String(medicionActual.perimetroCefalicoCm));
    setErrores({});
    setMensajeGeneral(null);
  }, [medicionActual?.idMedicion]);

  const advertenciasEnVivo = useMemo(() => {
    if (!fechaMedicion && !pesoTexto && !tallaTexto && !perimetroTexto) {
      return [];
    }
    return validarFormulario({
      fechaMedicion,
      pesoTexto,
      tallaTexto,
      perimetroTexto,
    }).advertencias;
  }, [fechaMedicion, pesoTexto, tallaTexto, perimetroTexto, validarFormulario]);

  const limpiarErrorCampo = (campo: string) => {
    if (errores[campo]) {
      setErrores((prev) => ({ ...prev, [campo]: '' }));
    }
  };

  const manejarGuardar = async () => {
    if (!infanteActivo || !medicionActual) {
      setMensajeGeneral('No hay una medición activa para actualizar.');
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
      setMensajeGeneral('Corrige los campos marcados en rojo antes de guardar.');
      return;
    }

    setErrores({});
    setMensajeGeneral(null);

    try {
      const duplicado = await verificarDuplicadoPorFecha(
        fechaMedicion,
        medicionActual.idMedicion
      );
      if (duplicado) {
        setMedicionDuplicada(duplicado);
        return;
      }

      const resultado = await editarMedicion(medicionActual.idMedicion, {
        fechaMedicion,
        pesoTexto,
        tallaTexto,
        perimetroTexto,
      });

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
          : 'No fue posible actualizar la medición somatométrica.'
      );
    }
  };

  const ejecutarEliminacion = async () => {
    if (!medicionActual) {
      return;
    }
    setConfirmandoEliminar(false);
    setMensajeGeneral(null);
    try {
      await eliminarMedicion(medicionActual.idMedicion);
      if (onEliminado) {
        onEliminado();
      } else {
        onBack?.();
      }
    } catch (err) {
      setMensajeGeneral(
        err instanceof Error
          ? err.message
          : 'No fue posible eliminar la medición.'
      );
    }
  };

  if (cargandoRegistro) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <AdsHeader title="Editar medición" onBack={onBack} />
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  if (!infanteActivo || !medicionActual) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <AdsHeader
          title="Editar medición"
          subtitle="Registro no disponible"
          onBack={onBack}
        />
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <AdsCard>
            <Text style={[AdsTypography.body, { color: colors.muted }]}>
              No se encontró la medición somatométrica para editar.
            </Text>
          </AdsCard>
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AdsHeader
        title="Editar medición"
        subtitle={`${infanteActivo.nombreCompleto} · ${formatearFechaMedicion(
          medicionActual.fechaMedicion
        )}`}
        onBack={onBack}
      />

      <ScrollView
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
        />

        <View style={styles.actionsRow}>
          <AdsButton
            title="Cancelar"
            variant="secondary"
            disabled={guardando}
            onPress={onCancelar ?? onBack}
            style={styles.actionBtn}
          />
          <AdsButton
            title={guardando ? 'Guardando...' : 'Guardar cambios'}
            variant={guardando ? 'loading' : 'primary'}
            leftIcon="check"
            onPress={() => void manejarGuardar()}
            style={styles.actionBtn}
            testID="editar-medicion-guardar-btn"
          />
        </View>

        {/* Zona de eliminación */}
        <AdsCard style={[styles.dangerCard, { borderColor: colors.danger }]}>
          <Text style={[AdsTypography.section, { color: colors.danger }]}>
            Eliminar medición
          </Text>
          <Text style={[AdsTypography.body, { color: colors.muted }]}>
            Esta acción borrará permanentemente este registro del historial y actualizará la
            gráfica descriptiva del infante.
          </Text>
          <AdsButton
            title="Eliminar medición"
            variant="danger"
            leftIcon="trash"
            disabled={guardando}
            onPress={() => setConfirmandoEliminar(true)}
            testID="editar-medicion-eliminar-btn"
          />
        </AdsCard>
      </ScrollView>

      {/* Confirmación de eliminación */}
      <AdsDialog
        visible={confirmandoEliminar}
        variant="destructive"
        title="¿Eliminar medición?"
        message={`Se eliminará el registro del ${formatearFechaMedicion(
          medicionActual.fechaMedicion
        )} (${medicionActual.pesoKg} kg · ${medicionActual.tallaCm} cm). Esta acción no se puede deshacer.`}
        confirmLabel="Sí, eliminar"
        cancelLabel="Conservar"
        onCancel={() => setConfirmandoEliminar(false)}
        onConfirm={() => void ejecutarEliminacion()}
      />

      {/* Diálogo si se elige una fecha que ya tiene otra medición */}
      <AdsDialog
        visible={Boolean(medicionDuplicada)}
        variant="confirm"
        icon="calendar"
        title="Fecha ya registrada"
        message={
          medicionDuplicada
            ? `Ya existe otra medición el ${formatearFechaMedicion(
                medicionDuplicada.fechaMedicion
              )} (${medicionDuplicada.pesoKg} kg · ${medicionDuplicada.tallaCm} cm).`
            : undefined
        }
        confirmLabel={onIrAEditarOtra ? 'Ir a esa medición' : 'Entendido'}
        cancelLabel="Cambiar fecha"
        onCancel={() => setMedicionDuplicada(null)}
        onConfirm={() => {
          const objetivo = medicionDuplicada;
          setMedicionDuplicada(null);
          if (objetivo && onIrAEditarOtra) {
            onIrAEditarOtra(objetivo);
          }
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
  dangerCard: {
    gap: AdsSpacing.md,
  },
});
