/**
 * Pantalla 02 · Resumen del infante activo (CU-01 / RF-01).
 * Muestra saludo al cuidador, última medición, barras de Vacunación e Hitos,
 * 4 tarjetas de acceso rápido y aviso ético no diagnóstico.
 */

import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AdsButton } from '../../components/AdsButton';
import { AdsCard } from '../../components/AdsCard';
import { AdsHeader } from '../../components/AdsHeader';
import { AdsIcon } from '../../components/AdsIcon';
import { AdsNotice } from '../../components/AdsNotice';
import { AdsProgressBar } from '../../components/AdsProgressBar';
import { AdsIconName } from '../../components/iconRegistry';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTouchTarget, AdsTypography } from '../../theme/tokens';
import {
  construirSaludoCuidador,
  formatearFechaLegible,
  obtenerIniciales,
  usePerfilViewModel,
} from '../../viewmodels/PerfilViewModel';
import { perfilSharedStyles } from './perfilFormHelpers';

export interface ResumenScreenProps {
  onCambiarInfante?: () => void;
  onVerPerfil?: () => void;
  onIrACrecimiento?: () => void;
  onIrAVacunas?: () => void;
  onIrAHitos?: () => void;
  onIrAReportes?: () => void;
}

interface TarjetaAcceso {
  id: string;
  titulo: string;
  subtitulo: string;
  icono: AdsIconName;
  fondo: string;
  tinta: string;
  onPress?: () => void;
}

export function ResumenScreen({
  onCambiarInfante,
  onVerPerfil,
  onIrACrecimiento,
  onIrAVacunas,
  onIrAHitos,
  onIrAReportes,
}: ResumenScreenProps) {
  const { colors } = useAdsTheme();
  const { resumenActivo } = usePerfilViewModel();

  if (!resumenActivo) {
    return (
      <View style={[perfilSharedStyles.root, { backgroundColor: colors.background }]}>
        <AdsHeader
          title="Resumen"
          subtitle="Sin infante activo"
          actionLabel={onCambiarInfante ? 'Elegir o crear perfil' : undefined}
          onActionPress={onCambiarInfante}
        />
        <ScrollView contentContainerStyle={perfilSharedStyles.scrollContent}>
          <AdsCard style={styles.emptyStateCard}>
            <AdsIcon name="user" size={32} color={colors.primary} />
            <Text style={[AdsTypography.section, { color: colors.ink, textAlign: 'center' }]}>
              No hay un expediente activo
            </Text>
            <Text style={[AdsTypography.body, { color: colors.muted, textAlign: 'center' }]}>
              Selecciona o crea un perfil para visualizar el resumen pediátrico.
            </Text>
            {onCambiarInfante ? (
              <AdsButton
                title="Ir a perfiles"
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

  const { infante, cuidador, edad, ultimaMedicion, vacunacion, hitos } = resumenActivo;

  const tarjetasAcceso: TarjetaAcceso[] = [
    {
      id: 'crecimiento',
      titulo: 'Crecimiento',
      subtitulo: 'Peso, talla y gráfica',
      icono: 'chart',
      fondo: colors.soft,
      tinta: colors.primary,
      onPress: onIrACrecimiento,
    },
    {
      id: 'vacunas',
      titulo: 'Vacunas',
      subtitulo: `${vacunacion.completados}/${vacunacion.total} dosis`,
      icono: 'syringe',
      fondo: colors.mint,
      tinta: colors.ink,
      onPress: onIrAVacunas,
    },
    {
      id: 'hitos',
      titulo: 'Hitos DIT',
      subtitulo: `${hitos.completados}/${hitos.total} logrados`,
      icono: 'star',
      fondo: colors.lavender,
      tinta: colors.lavenderInk,
      onPress: onIrAHitos,
    },
    {
      id: 'perfil-reporte',
      titulo: onIrAReportes ? 'Reportes PDF' : 'Expediente',
      subtitulo: onIrAReportes ? 'Exportar resumen' : 'Consultar y editar',
      icono: onIrAReportes ? 'file' : 'user',
      fondo: colors.peach,
      tinta: colors.peachInk,
      onPress: onIrAReportes ?? onVerPerfil,
    },
  ];

  return (
    <View style={[perfilSharedStyles.root, { backgroundColor: colors.background }]}>
      <AdsHeader
        title={infante.nombreCompleto}
        subtitle={`${edad.etiqueta} · ${infante.sexo}`}
        actionLabel={onCambiarInfante ? 'Cambiar infante' : undefined}
        onActionPress={onCambiarInfante}
        large
      />

      <ScrollView contentContainerStyle={perfilSharedStyles.scrollContent}>
        {/* Saludo al cuidador y ficha rápida del infante */}
        <AdsCard style={perfilSharedStyles.cardContent}>
          <View style={styles.greetingRow}>
            <View style={[styles.avatar, { backgroundColor: colors.soft }]}>
              <Text style={[AdsTypography.section, { color: colors.primary }]}>
                {obtenerIniciales(infante.nombreCompleto)}
              </Text>
            </View>
            <View style={styles.greetingText}>
              <Text style={[AdsTypography.section, { color: colors.ink }]}>
                {construirSaludoCuidador(cuidador)}
              </Text>
              <Text style={[AdsTypography.body, { color: colors.muted }]}>
                {cuidador.parentesco} de {infante.nombreCompleto}
              </Text>
            </View>
            {onVerPerfil ? (
              <TouchableOpacity
                onPress={onVerPerfil}
                accessibilityRole="button"
                activeOpacity={0.82}
                style={[styles.verPerfilPill, { backgroundColor: colors.soft }]}
              >
                <Text style={[AdsTypography.label, { color: colors.primary }]}>Ver perfil</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </AdsCard>

        {/* Última medición somatométrica */}
        <AdsCard style={perfilSharedStyles.cardContent}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[AdsTypography.section, { color: colors.ink }]}>Última medición</Text>
            {ultimaMedicion ? (
              <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                {formatearFechaLegible(ultimaMedicion.fechaMedicion)}
              </Text>
            ) : null}
          </View>

          {ultimaMedicion ? (
            <View style={styles.metricsGrid}>
              <View style={[styles.metricBox, { backgroundColor: colors.background }]}>
                <Text style={[AdsTypography.caption, { color: colors.muted }]}>Peso</Text>
                <Text style={[AdsTypography.section, { color: colors.ink }]}>
                  {ultimaMedicion.pesoKg} kg
                </Text>
              </View>
              <View style={[styles.metricBox, { backgroundColor: colors.background }]}>
                <Text style={[AdsTypography.caption, { color: colors.muted }]}>Talla</Text>
                <Text style={[AdsTypography.section, { color: colors.ink }]}>
                  {ultimaMedicion.tallaCm} cm
                </Text>
              </View>
              <View style={[styles.metricBox, { backgroundColor: colors.background }]}>
                <Text style={[AdsTypography.caption, { color: colors.muted }]}>P. cefálico</Text>
                <Text style={[AdsTypography.section, { color: colors.ink }]}>
                  {ultimaMedicion.perimetroCefalicoCm} cm
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.emptyMeasurement}>
              <Text style={[AdsTypography.body, { color: colors.muted }]}>
                Aún no hay mediciones somatométricas registradas para este expediente.
              </Text>
              {onIrACrecimiento ? (
                <AdsButton
                  title="Registrar primera medición"
                  variant="secondary"
                  leftIcon="plus"
                  onPress={onIrACrecimiento}
                />
              ) : null}
            </View>
          )}
        </AdsCard>

        {/* Barras de progreso de Vacunación e Hitos */}
        <AdsCard style={perfilSharedStyles.cardContent}>
          <Text style={[AdsTypography.section, { color: colors.ink }]}>
            Avance del seguimiento
          </Text>

          <AdsProgressBar
            label="Vacunación"
            valueLabel={`${vacunacion.completados} de ${vacunacion.total} (${vacunacion.porcentaje}%)`}
            current={vacunacion.completados}
            total={vacunacion.total}
            tone="vacunas"
          />

          <AdsProgressBar
            label="Hitos del desarrollo (EDI)"
            valueLabel={`${hitos.completados} de ${hitos.total} (${hitos.porcentaje}%)`}
            current={hitos.completados}
            total={hitos.total}
            tone="hitos"
          />
        </AdsCard>

        {/* 4 tarjetas de acceso rápido */}
        <View style={styles.quickGrid}>
          {tarjetasAcceso.map((tarjeta) => (
            <AdsCard
              key={tarjeta.id}
              onPress={tarjeta.onPress}
              accessibilityLabel={`${tarjeta.titulo}: ${tarjeta.subtitulo}`}
              style={styles.quickCard}
            >
              <View style={[styles.quickIcon, { backgroundColor: tarjeta.fondo }]}>
                <AdsIcon name={tarjeta.icono} size={22} color={tarjeta.tinta} />
              </View>
              <Text style={[AdsTypography.label, { color: colors.ink }]}>{tarjeta.titulo}</Text>
              <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                {tarjeta.subtitulo}
              </Text>
            </AdsCard>
          ))}
        </View>

        <AdsNotice
          title="Seguimiento informativo"
          body="Esta aplicación organiza el registro preventivo del infante en tu dispositivo. No emite diagnósticos médicos ni sustituye la valoración pediátrica profesional."
          variant="amber"
          icon="info"
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyStateCard: {
    alignItems: 'center',
    gap: AdsSpacing.md,
  },
  fullWidthButton: {
    alignSelf: 'stretch',
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.md,
  },
  greetingText: {
    flex: 1,
    gap: 2,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verPerfilPill: {
    minHeight: AdsTouchTarget.minIOS,
    paddingHorizontal: AdsSpacing.md,
    paddingVertical: AdsSpacing.sm,
    borderRadius: AdsRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: AdsSpacing.sm,
  },
  metricBox: {
    flex: 1,
    padding: AdsSpacing.md,
    borderRadius: AdsRadius.md,
    gap: 4,
  },
  emptyMeasurement: {
    gap: AdsSpacing.md,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: AdsSpacing.md,
  },
  quickCard: {
    width: '47%',
    flexGrow: 1,
    gap: 6,
  },
  quickIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
});
