/**
 * Pantalla Detalle de medición somatométrica (CU-02 / RF-02).
 * Muestra los valores registrados, edad del infante en la fecha de toma,
 * variación respecto al registro previo y acciones de edición o eliminación.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { AdsIcon } from '../../components/AdsIcon';
import { AdsNotice } from '../../components/AdsNotice';
import { useOnScreenFocus } from '../../hooks/useOnScreenFocus';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTypography } from '../../theme/tokens';
import {
  calcularDiferenciaMedicion,
  calcularEdadEnMedicion,
  formatearDelta,
  formatearFechaMedicion,
  formatearNumeroMedicion,
  useCrecimientoViewModel,
} from '../../viewmodels/CrecimientoViewModel';

export interface DetalleMedicionScreenProps {
  idMedicion?: number;
  medicion?: MedicionSomatometrica;
  onBack?: () => void;
  onEditar?: (medicion: MedicionSomatometrica) => void;
  onEliminado?: () => void;
}

export function DetalleMedicionScreen({
  idMedicion,
  medicion: medicionProp,
  onBack,
  onEditar,
  onEliminado,
}: DetalleMedicionScreenProps) {
  const { colors } = useAdsTheme();
  const {
    infanteActivo,
    historialCompleto,
    guardando,
    validarFormulario,
    obtenerMedicion,
    eliminarMedicion,
    cargarDatos,
  } = useCrecimientoViewModel();

  useOnScreenFocus(() => {
    void cargarDatos();
  });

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
  const [cargandoDetalle, setCargandoDetalle] = useState<boolean>(false);
  const [confirmandoEliminar, setConfirmandoEliminar] = useState<boolean>(false);
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);

  useEffect(() => {
    if (medicionEnLista) {
      setMedicionCargada(medicionEnLista);
      return;
    }
    if (medicionProp) {
      setMedicionCargada(medicionProp);
      return;
    }
    if (idObjetivo === undefined) {
      setMedicionCargada(null);
      return;
    }

    let activo = true;
    setCargandoDetalle(true);
    obtenerMedicion(idObjetivo)
      .then((res) => {
        if (activo) {
          setMedicionCargada(res);
        }
      })
      .finally(() => {
        if (activo) {
          setCargandoDetalle(false);
        }
      });

    return () => {
      activo = false;
    };
  }, [idObjetivo, medicionEnLista, medicionProp, obtenerMedicion]);

  const medicionActual = medicionEnLista ?? medicionCargada;

  const medicionPrevia = useMemo(() => {
    if (!medicionActual) {
      return null;
    }
    const idx = historialCompleto.findIndex(
      (m) => m.idMedicion === medicionActual.idMedicion
    );
    if (idx >= 0 && idx + 1 < historialCompleto.length) {
      return historialCompleto[idx + 1];
    }
    return null;
  }, [historialCompleto, medicionActual]);

  const diferencia = useMemo(
    () =>
      medicionActual
        ? calcularDiferenciaMedicion(medicionActual, medicionPrevia)
        : null,
    [medicionActual, medicionPrevia]
  );

  const advertencias = useMemo(() => {
    if (!medicionActual) {
      return [];
    }
    return validarFormulario({
      fechaMedicion: medicionActual.fechaMedicion,
      pesoTexto: String(medicionActual.pesoKg),
      tallaTexto: String(medicionActual.tallaCm),
      perimetroTexto: String(medicionActual.perimetroCefalicoCm),
    }).advertencias;
  }, [medicionActual, validarFormulario]);

  const ejecutarEliminacion = async () => {
    if (!medicionActual) {
      return;
    }
    setConfirmandoEliminar(false);
    setErrorEliminar(null);
    try {
      await eliminarMedicion(medicionActual.idMedicion);
      if (onEliminado) {
        onEliminado();
      } else {
        onBack?.();
      }
    } catch (err) {
      setErrorEliminar(
        err instanceof Error
          ? err.message
          : 'No se pudo eliminar la medición seleccionada.'
      );
    }
  };

  if (cargandoDetalle) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <AdsHeader title="Detalle de medición" onBack={onBack} />
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  if (!medicionActual) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <AdsHeader
          title="Detalle de medición"
          subtitle="Registro no disponible"
          onBack={onBack}
        />
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <AdsCard style={styles.emptyCard}>
            <AdsIcon name="info" size={28} color={colors.primary} />
            <Text style={[AdsTypography.section, { color: colors.ink }]}>
              Medición no encontrada
            </Text>
            <Text
              style={[AdsTypography.body, { color: colors.muted, textAlign: 'center' }]}
            >
              El registro pudo haber sido eliminado o pertenece a otro expediente.
            </Text>
            {onBack ? (
              <AdsButton title="Regresar" variant="secondary" onPress={onBack} />
            ) : null}
          </AdsCard>
        </ScrollView>
      </View>
    );
  }

  const edadEnToma = infanteActivo
    ? calcularEdadEnMedicion(
        infanteActivo.fechaNacimiento,
        medicionActual.fechaMedicion
      )
    : '';

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdsHeader
        title="Detalle de medición"
        subtitle={
          infanteActivo
            ? `${infanteActivo.nombreCompleto} · ${formatearFechaMedicion(medicionActual.fechaMedicion)}`
            : formatearFechaMedicion(medicionActual.fechaMedicion)
        }
        onBack={onBack}
        actionLabel={onEditar ? 'Editar' : undefined}
        onActionPress={onEditar ? () => onEditar(medicionActual) : undefined}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {errorEliminar ? (
          <AdsNotice
            variant="peach"
            icon="alert"
            title="Error al eliminar"
            body={errorEliminar}
          />
        ) : null}

        {advertencias.length > 0 ? (
          <AdsNotice
            variant="amber"
            icon="alert"
            title="Valores fuera de rango habitual"
            body={advertencias.join(' ')}
          />
        ) : null}

        {/* Fecha y edad en la medición */}
        <AdsCard style={styles.card}>
          <View style={styles.dateHeader}>
            <View style={[styles.iconCircle, { backgroundColor: colors.soft }]}>
              <AdsIcon name="calendar" size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                Fecha de registro
              </Text>
              <Text style={[AdsTypography.title, { color: colors.ink }]}>
                {formatearFechaMedicion(medicionActual.fechaMedicion)}
              </Text>
              <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                {medicionActual.fechaMedicion}
                {edadEnToma ? ` · Edad en la toma: ${edadEnToma}` : ''}
              </Text>
            </View>
          </View>
        </AdsCard>

        {/* Tarjetas de las 3 medidas */}
        <AdsCard style={styles.card}>
          <Text style={[AdsTypography.section, { color: colors.ink }]}>
            Medidas registradas
          </Text>

          <View style={styles.metricDetailList}>
            <View style={[styles.metricRowBox, { backgroundColor: colors.soft }]}>
              <View style={styles.metricRowLeft}>
                <AdsIcon name="scale" size={20} color={colors.primary} />
                <Text style={[AdsTypography.label, { color: colors.ink }]}>
                  Peso corporal
                </Text>
              </View>
              <View style={styles.metricRowRight}>
                <Text style={[AdsTypography.title, { color: colors.ink }]}>
                  {formatearNumeroMedicion(medicionActual.pesoKg)} kg
                </Text>
                {diferencia ? (
                  <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                    {formatearDelta(diferencia.deltaPeso, 'kg')} vs previa
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={[styles.metricRowBox, { backgroundColor: colors.mint }]}>
              <View style={styles.metricRowLeft}>
                <AdsIcon name="ruler" size={20} color={colors.ink} />
                <Text style={[AdsTypography.label, { color: colors.ink }]}>
                  Talla / Longitud
                </Text>
              </View>
              <View style={styles.metricRowRight}>
                <Text style={[AdsTypography.title, { color: colors.ink }]}>
                  {formatearNumeroMedicion(medicionActual.tallaCm)} cm
                </Text>
                {diferencia ? (
                  <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                    {formatearDelta(diferencia.deltaTalla, 'cm')} vs previa
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={[styles.metricRowBox, { backgroundColor: colors.lavender }]}>
              <View style={styles.metricRowLeft}>
                <AdsIcon name="ruler" size={20} color={colors.lavenderInk} />
                <Text style={[AdsTypography.label, { color: colors.ink }]}>
                  Perímetro cefálico
                </Text>
              </View>
              <View style={styles.metricRowRight}>
                <Text style={[AdsTypography.title, { color: colors.ink }]}>
                  {formatearNumeroMedicion(medicionActual.perimetroCefalicoCm)} cm
                </Text>
                {diferencia ? (
                  <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                    {formatearDelta(diferencia.deltaPerimetro, 'cm')} vs previa
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        </AdsCard>

        <AdsNotice
          variant="soft"
          icon="info"
          title="Registro informativo"
          body="Gráfica descriptiva. No sustituye una valoración médica."
        />

        {/* Acciones */}
        <View style={styles.actionsColumn}>
          {onEditar ? (
            <AdsButton
              title="Editar medición"
              leftIcon="edit"
              disabled={guardando}
              onPress={() => onEditar(medicionActual)}
              testID="detalle-medicion-editar-btn"
            />
          ) : null}

          <AdsButton
            title={guardando ? 'Eliminando...' : 'Eliminar medición'}
            variant={guardando ? 'loading' : 'danger'}
            leftIcon="trash"
            onPress={() => setConfirmandoEliminar(true)}
            testID="detalle-medicion-eliminar-btn"
          />
        </View>
      </ScrollView>

      <AdsDialog
        visible={confirmandoEliminar}
        variant="destructive"
        title="¿Eliminar medición?"
        message={`Se eliminará permanentemente el registro del ${formatearFechaMedicion(
          medicionActual.fechaMedicion
        )}. Esta acción no se puede deshacer.`}
        confirmLabel="Sí, eliminar"
        cancelLabel="Conservar"
        onCancel={() => setConfirmandoEliminar(false)}
        onConfirm={() => void ejecutarEliminacion()}
      />
    </View>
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
  card: {
    gap: AdsSpacing.md,
  },
  emptyCard: {
    alignItems: 'center',
    gap: AdsSpacing.md,
    paddingVertical: AdsSpacing.xxl,
  },
  dateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.md,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricDetailList: {
    gap: AdsSpacing.sm,
  },
  metricRowBox: {
    borderRadius: AdsRadius.md,
    padding: AdsSpacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: AdsSpacing.md,
  },
  metricRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.sm,
    flex: 1,
  },
  metricRowRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  actionsColumn: {
    gap: AdsSpacing.sm,
  },
});
