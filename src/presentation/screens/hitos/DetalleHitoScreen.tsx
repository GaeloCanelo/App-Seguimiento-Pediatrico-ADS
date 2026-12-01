/**
 * Pantalla 18 · Detalle del hito (CU-05 / RF-04).
 * Muestra categoría, etapa EDI, habilidad, estado, fecha de consecución y nota.
 */

import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { HitoConRegistro } from '../../../domain/services/HitoService';
import { AdsButton, AdsCard, AdsHeader, AdsNotice } from '../../components';
import { useOnScreenFocus } from '../../hooks/useOnScreenFocus';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsSpacing, AdsTypography } from '../../theme/tokens';
import { AVISO_CATALOGO_EDI, useHitosViewModel } from '../../viewmodels/HitosViewModel';
import { formatearFechaClinica } from '../../viewmodels/VacunacionViewModel';
import { HitoResumenCard, hitoSharedStyles } from './hitoShared';

export interface DetalleHitoScreenProps {
  idRegistroHito: number;
  hitoInicial?: HitoConRegistro;
  onBack?: () => void;
  onRegistrar?: (hito: HitoConRegistro) => void;
  onCorregir?: (hito: HitoConRegistro) => void;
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

export function DetalleHitoScreen({
  idRegistroHito,
  hitoInicial,
  onBack,
  onRegistrar,
  onCorregir,
}: DetalleHitoScreenProps) {
  const { colors } = useAdsTheme();
  const { infanteActivo, hitosCompletos, obtenerDetalle, recargar } = useHitosViewModel();

  useOnScreenFocus(() => {
    void recargar();
  });

  const enLista = hitosCompletos.find((item) => item.idRegistroHito === idRegistroHito);
  const [hito, setHito] = useState<HitoConRegistro | null>(enLista ?? hitoInicial ?? null);
  const [cargando, setCargando] = useState(!hito);

  useEffect(() => {
    if (enLista) {
      setHito(enLista);
      setCargando(false);
      return;
    }

    let mounted = true;
    setCargando(true);
    obtenerDetalle(idRegistroHito)
      .then((detalle) => {
        if (mounted) {
          setHito(detalle);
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
  }, [enLista, idRegistroHito, obtenerDetalle]);

  const alcanzado = hito?.estado === 'Alcanzado';

  return (
    <View style={[hitoSharedStyles.root, { backgroundColor: colors.background }]}>
      <AdsHeader
        title="Detalle del hito"
        subtitle={infanteActivo ? infanteActivo.nombreCompleto : 'Desarrollo infantil'}
        onBack={onBack}
        actionLabel={alcanzado && onCorregir && hito ? 'Corregir' : undefined}
        onActionPress={alcanzado && onCorregir && hito ? () => onCorregir(hito) : undefined}
      />

      <ScrollView contentContainerStyle={hitoSharedStyles.scrollContent}>
        {cargando ? (
          <ActivityIndicator size="large" color={colors.primary} />
        ) : !hito ? (
          <AdsCard>
            <Text style={[AdsTypography.body, { color: colors.muted }]}>
              No se encontró información para este hito.
            </Text>
          </AdsCard>
        ) : (
          <>
            <HitoResumenCard hito={hito} />

            <AdsCard style={styles.detailCard}>
              <Text style={[AdsTypography.section, { color: colors.ink }]}>
                Registro del seguimiento
              </Text>
              <FilaDetalle label="Estado" valor={hito.estado} />
              <FilaDetalle label="Categoría" valor={hito.categoria} />
              <FilaDetalle label="Etapa EDI" valor={hito.rangoEdadEtapa} />
              <FilaDetalle
                label="Fecha de consecución"
                valor={
                  hito.fechaConsecucion
                    ? `${formatearFechaClinica(hito.fechaConsecucion)} (${hito.fechaConsecucion})`
                    : 'Pendiente de registro'
                }
              />
              <FilaDetalle
                label="Observaciones"
                valor={hito.observaciones || 'Sin observaciones'}
                isLast
              />
            </AdsCard>

            <AdsNotice variant="lavender" icon="info" title="Catálogo EDI" body={AVISO_CATALOGO_EDI} />

            {alcanzado && onCorregir ? (
              <AdsButton
                title="Corregir o desmarcar hito"
                leftIcon="edit"
                onPress={() => onCorregir(hito)}
                testID="hito-ir-corregir-btn"
              />
            ) : null}

            {!alcanzado && onRegistrar ? (
              <AdsButton
                title="Marcar como alcanzado"
                leftIcon="check"
                onPress={() => onRegistrar(hito)}
                testID="hito-ir-registrar-btn"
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
