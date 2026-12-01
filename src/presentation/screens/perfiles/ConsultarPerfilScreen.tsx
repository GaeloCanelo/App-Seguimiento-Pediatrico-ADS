/**
 * Pantalla 05 · Consultar perfil del infante y cuidador (CU-01 / RF-01).
 */

import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AdsButton } from '../../components/AdsButton';
import { AdsCard } from '../../components/AdsCard';
import { AdsHeader } from '../../components/AdsHeader';
import { AdsIcon } from '../../components/AdsIcon';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsSpacing, AdsTypography } from '../../theme/tokens';
import {
  formatearFechaLegible,
  obtenerIniciales,
  usePerfilViewModel,
} from '../../viewmodels/PerfilViewModel';
import { perfilSharedStyles } from './perfilFormHelpers';

export interface ConsultarPerfilScreenProps {
  idInfante?: number;
  onBack?: () => void;
  onEditar?: (idInfante: number) => void;
  onCambiarInfante?: () => void;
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

export function ConsultarPerfilScreen({
  idInfante,
  onBack,
  onEditar,
  onCambiarInfante,
}: ConsultarPerfilScreenProps) {
  const { colors } = useAdsTheme();
  const { perfiles, resumenActivo } = usePerfilViewModel();

  const resumen =
    (idInfante !== undefined
      ? perfiles.find((p) => p.infante.idInfante === idInfante)
      : undefined) ?? resumenActivo;

  if (!resumen) {
    return (
      <View style={[perfilSharedStyles.root, { backgroundColor: colors.background }]}>
        <AdsHeader title="Consultar perfil" subtitle="Sin expediente seleccionado" onBack={onBack} />
        <ScrollView contentContainerStyle={perfilSharedStyles.scrollContent}>
          <AdsCard style={styles.emptyCard}>
            <AdsIcon name="user" size={32} color={colors.primary} />
            <Text style={[AdsTypography.section, { color: colors.ink }]}>
              No hay perfil activo
            </Text>
            {onCambiarInfante ? (
              <AdsButton
                title="Elegir infante"
                variant="primary"
                onPress={onCambiarInfante}
                style={styles.fullWidthButton}
              />
            ) : null}
          </AdsCard>
        </ScrollView>
      </View>
    );
  }

  const { infante, cuidador, edad, vacunacion, hitos, ultimaMedicion } = resumen;

  return (
    <View style={[perfilSharedStyles.root, { backgroundColor: colors.background }]}>
      <AdsHeader
        title="Consultar perfil"
        subtitle="Expediente cifrado en tu dispositivo"
        onBack={onBack}
      />

      <ScrollView contentContainerStyle={perfilSharedStyles.scrollContent}>
        {/* Tarjeta cabecera del infante */}
        <AdsCard style={perfilSharedStyles.cardContent}>
          <View style={styles.headerRow}>
            <View style={[styles.avatar, { backgroundColor: colors.soft }]}>
              <Text style={[AdsTypography.title, { color: colors.primary }]}>
                {obtenerIniciales(infante.nombreCompleto)}
              </Text>
            </View>
            <View style={styles.headerInfo}>
              <Text style={[AdsTypography.title, { color: colors.ink }]}>
                {infante.nombreCompleto}
              </Text>
              <Text style={[AdsTypography.body, { color: colors.muted }]}>
                {edad.etiqueta} · {infante.sexo}
              </Text>
            </View>
          </View>

          <FilaDetalle
            label="Fecha de nacimiento"
            valor={`${formatearFechaLegible(infante.fechaNacimiento)} (${infante.fechaNacimiento})`}
          />
          <FilaDetalle
            label="Alergias conocidas"
            valor={infante.alergias || 'Ninguna registrada'}
          />
          <FilaDetalle
            label="Antecedentes médicos relevantes"
            valor={infante.antecedentesMedicos || 'Sin antecedentes registrados'}
            isLast
          />
        </AdsCard>

        {/* Tarjeta del cuidador */}
        <AdsCard style={perfilSharedStyles.cardContent}>
          <Text style={[AdsTypography.section, { color: colors.ink }]}>
            Cuidador responsable
          </Text>
          <FilaDetalle label="Nombre completo" valor={cuidador.nombreCompleto} />
          <FilaDetalle label="Parentesco" valor={cuidador.parentesco} />
          <FilaDetalle
            label="Teléfono de contacto"
            valor={cuidador.telefonoContacto || 'No registrado'}
            isLast
          />
        </AdsCard>

        {/* Resumen rápido del historial */}
        <AdsCard style={perfilSharedStyles.cardContent}>
          <Text style={[AdsTypography.section, { color: colors.ink }]}>
            Estado del expediente
          </Text>
          <FilaDetalle
            label="Última medición"
            valor={
              ultimaMedicion
                ? `${formatearFechaLegible(ultimaMedicion.fechaMedicion)} · ${ultimaMedicion.pesoKg} kg / ${ultimaMedicion.tallaCm} cm`
                : 'Sin mediciones registradas'
            }
          />
          <FilaDetalle
            label="Vacunación"
            valor={`${vacunacion.completados} de ${vacunacion.total} dosis aplicadas (${vacunacion.porcentaje}%)`}
          />
          <FilaDetalle
            label="Hitos del desarrollo (EDI)"
            valor={`${hitos.completados} de ${hitos.total} hitos alcanzados (${hitos.porcentaje}%)`}
            isLast
          />
        </AdsCard>

        {onCambiarInfante || onEditar ? (
          <View style={perfilSharedStyles.buttonRow}>
            {onCambiarInfante ? (
              <AdsButton
                title="Cambiar infante"
                variant="secondary"
                compact
                onPress={onCambiarInfante}
                style={perfilSharedStyles.rowButton}
              />
            ) : null}

            {onEditar ? (
              <AdsButton
                title="Editar perfil"
                variant="primary"
                compact
                leftIcon="edit"
                onPress={() => onEditar(infante.idInfante)}
                style={perfilSharedStyles.rowButton}
              />
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyCard: {
    alignItems: 'center',
    gap: AdsSpacing.md,
  },
  fullWidthButton: {
    alignSelf: 'stretch',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.md,
    marginBottom: AdsSpacing.xs,
  },
  headerInfo: {
    flex: 1,
    gap: 4,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailRow: {
    paddingVertical: AdsSpacing.sm,
    gap: 2,
  },
});
