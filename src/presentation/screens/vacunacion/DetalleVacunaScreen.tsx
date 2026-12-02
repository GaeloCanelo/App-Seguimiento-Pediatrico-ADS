/**
 * Pantalla 14 · Detalle de vacuna (CU-04 / RF-03).
 * Muestra la ficha completa de la dosis, su estado actual y acceso a registrar o corregir.
 */

import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { VacunaConRegistro } from '../../../domain/services/VacunacionService';
import { AdsButton, AdsCard, AdsHeader, AdsNotice } from '../../components';
import { useOnScreenFocus } from '../../hooks/useOnScreenFocus';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsSpacing, AdsTypography } from '../../theme/tokens';
import {
  formatearEdadRecomendada,
  formatearFechaClinica,
  useVacunacionViewModel,
  vacunacionViewModel,
} from '../../viewmodels/VacunacionViewModel';
import { sharedStyles, VacunaResumenCard } from './vacunaShared';

export interface DetalleVacunaScreenProps {
  idRegistroVacuna: number;
  vacunaInicial?: VacunaConRegistro;
  onBack?: () => void;
  onRegistrar?: (vacuna: VacunaConRegistro) => void;
  onCorregir?: (vacuna: VacunaConRegistro) => void;
}

function FilaDetalle({
  label,
  valor,
  isLast = false,
}: {
  label: string;
  valor: string;
  isLast?: boolean;
}) {
  const { colors } = useAdsTheme();
  return (
    <View
      style={[
        styles.detailRow,
        !isLast ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border } : null,
      ]}
    >
      <Text style={[AdsTypography.caption, { color: colors.muted }]}>{label}</Text>
      <Text style={[AdsTypography.body, { color: colors.ink, fontWeight: '500' }]}>{valor}</Text>
    </View>
  );
}

export function DetalleVacunaScreen({
  idRegistroVacuna,
  vacunaInicial,
  onBack,
  onRegistrar,
  onCorregir,
}: DetalleVacunaScreenProps) {
  const { colors } = useAdsTheme();
  const { infanteActivo, esquemaCompleto, obtenerDetalle, recargar } = useVacunacionViewModel();

  useOnScreenFocus(() => {
    void recargar();
  });

  const enLista = esquemaCompleto.find((item) => item.idRegistroVacuna === idRegistroVacuna);
  const [vacuna, setVacuna] = useState<VacunaConRegistro | null>(enLista ?? vacunaInicial ?? null);
  const [cargando, setCargando] = useState(!vacuna);

  useEffect(() => {
    if (enLista) {
      setVacuna(enLista);
      setCargando(false);
      return;
    }

    let mounted = true;
    setCargando(true);
    obtenerDetalle(idRegistroVacuna)
      .then((detalle) => {
        if (mounted) {
          setVacuna(detalle);
        }
      })
      .finally(() => {
        if (mounted) {
          setCargando(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [enLista, idRegistroVacuna, obtenerDetalle]);

  const aplicada = vacuna?.estado === 'Aplicada';
  const restricciones = vacuna
    ? vacunacionViewModel.obtenerRestriccionesOrdenDosis(vacuna, esquemaCompleto)
    : null;

  return (
    <View style={[sharedStyles.root, { backgroundColor: colors.background }]}>
      <AdsHeader
        title="Detalle de vacuna"
        subtitle={infanteActivo ? infanteActivo.nombreCompleto : 'Esquema de vacunación'}
        onBack={onBack}
        actionLabel={aplicada && onCorregir && vacuna ? 'Corregir' : undefined}
        onActionPress={aplicada && onCorregir && vacuna ? () => onCorregir(vacuna) : undefined}
      />

      <ScrollView contentContainerStyle={sharedStyles.scrollContent}>
        {cargando ? (
          <ActivityIndicator size="large" color={colors.primary} />
        ) : !vacuna ? (
          <AdsCard>
            <Text style={[AdsTypography.body, { color: colors.muted }]}>
              No se encontró información para esta dosis.
            </Text>
          </AdsCard>
        ) : (
          <>
            <VacunaResumenCard vacuna={vacuna} />

            <AdsCard style={styles.detailCard}>
              <Text style={[AdsTypography.section, { color: colors.ink }]}>
                Información del registro
              </Text>

              <FilaDetalle label="Estado" valor={vacuna.estado} />
              <FilaDetalle
                label="Edad recomendada"
                valor={`${formatearEdadRecomendada(vacuna.edadRecomendadaMeses)} (${vacuna.etapaEtiqueta})`}
              />
              <FilaDetalle
                label="Fecha de aplicación"
                valor={
                  vacuna.fechaAplicacion
                    ? `${formatearFechaClinica(vacuna.fechaAplicacion)} (${vacuna.fechaAplicacion})`
                    : 'Pendiente de aplicación'
                }
              />
              <FilaDetalle label="Lote" valor={vacuna.lote || 'No registrado'} />
              <FilaDetalle
                label="Lugar de aplicación"
                valor={vacuna.lugarAplicacion || 'No registrado'}
              />
              <FilaDetalle
                label="Observaciones"
                valor={vacuna.observaciones || 'Sin observaciones'}
                isLast
              />
            </AdsCard>

            {aplicada ? (
              <AdsNotice
                variant="mint"
                icon="lock"
                title="Datos protegidos en el dispositivo"
                body="El lugar de aplicación y las observaciones se almacenan cifrados localmente con AES-256."
              />
            ) : restricciones?.bloqueadoPorDosisPreviaPendiente ? (
              <AdsNotice
                variant="amber"
                icon="alert"
                title="Requiere dosis previa"
                body={
                  restricciones.mensajeBloqueo ??
                  'Debes registrar primero la dosis anterior de esta vacuna.'
                }
              />
            ) : (
              <AdsNotice
                variant="peach"
                icon="info"
                title="Dosis pendiente"
                body="Cuando el infante reciba esta vacuna, registra la fecha de aplicación para mantener su cartilla al día."
              />
            )}

            {aplicada && onCorregir ? (
              <AdsButton
                title="Corregir o eliminar aplicación"
                leftIcon="edit"
                onPress={() => onCorregir(vacuna)}
                testID="vacuna-ir-corregir-btn"
              />
            ) : null}

            {!aplicada && onRegistrar ? (
              <AdsButton
                title={
                  restricciones?.bloqueadoPorDosisPreviaPendiente
                    ? `Registra primero la dosis ${restricciones.dosisPreviaPendienteNumero}`
                    : 'Registrar aplicación'
                }
                leftIcon="check"
                disabled={Boolean(restricciones?.bloqueadoPorDosisPreviaPendiente)}
                onPress={() => onRegistrar(vacuna)}
                testID="vacuna-ir-registrar-btn"
              />
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  detailCard: {
    gap: AdsSpacing.xs,
  },
  detailRow: {
    paddingVertical: AdsSpacing.sm,
    gap: 2,
  },
});
