/**
 * Pantalla 02 · Resumen del infante activo (CU-01 / RF-01).
 * Muestra saludo al cuidador, última medición, barras de Vacunación e Hitos,
 * 4 tarjetas de acceso rápido y aviso ético no diagnóstico.
 */

import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AdsHeader } from '../../components/AdsHeader';
import { AdsIcon } from '../../components/AdsIcon';
import { AdsIconName } from '../../components/iconRegistry';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTypography } from '../../theme/tokens';
import {
  construirSaludoCuidador,
  formatearFechaLegible,
  obtenerIniciales,
  usePerfilViewModel,
} from '../../viewmodels/PerfilViewModel';
import { perfilSharedStyles, useSolidContrastColor } from './perfilFormHelpers';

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
  const solidContrastText = useSolidContrastColor();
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
          <View
            style={[
              perfilSharedStyles.card,
              { backgroundColor: colors.surface, borderColor: colors.border, alignItems: 'center' },
            ]}
          >
            <AdsIcon name="user" size={32} color={colors.primary} />
            <Text style={[AdsTypography.section, { color: colors.ink, textAlign: 'center' }]}>
              No hay un expediente activo
            </Text>
            <Text style={[AdsTypography.body, { color: colors.muted, textAlign: 'center' }]}>
              Selecciona o crea un perfil para visualizar el resumen pediátrico.
            </Text>
            {onCambiarInfante ? (
              <TouchableOpacity
                onPress={onCambiarInfante}
                style={[perfilSharedStyles.primaryButton, { backgroundColor: colors.primary }]}
              >
                <Text style={[AdsTypography.label, { color: solidContrastText }]}>Ir a perfiles</Text>
              </TouchableOpacity>
            ) : null}
          </View>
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
        <View
          style={[
            perfilSharedStyles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.greetingRow}>
            <View style={[styles.avatar, { backgroundColor: colors.soft }]}>
              <Text style={[AdsTypography.section, { color: colors.primary }]}>
                {obtenerIniciales(infante.nombreCompleto)}
              </Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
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
                style={[styles.verPerfilPill, { backgroundColor: colors.soft }]}
              >
                <Text style={[AdsTypography.label, { color: colors.primary }]}>Ver perfil</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {/* Última medición somatométrica */}
        <View
          style={[
            perfilSharedStyles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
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
            <Text style={[AdsTypography.body, { color: colors.muted }]}>
              Aún no hay mediciones somatométricas registradas para este expediente.
            </Text>
          )}
        </View>

        {/* Barras de progreso de Vacunación e Hitos */}
        <View
          style={[
            perfilSharedStyles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[AdsTypography.section, { color: colors.ink }]}>
            Avance del seguimiento
          </Text>

          <View style={styles.progressBlock}>
            <View style={styles.progressLabelRow}>
              <Text style={[AdsTypography.label, { color: colors.ink }]}>Vacunación</Text>
              <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                {vacunacion.completados} de {vacunacion.total} ({vacunacion.porcentaje}%)
              </Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: colors.soft }]}>
              <View
                style={[
                  styles.progressFill,
                  { backgroundColor: colors.primary, width: `${vacunacion.porcentaje}%` },
                ]}
              />
            </View>
          </View>

          <View style={styles.progressBlock}>
            <View style={styles.progressLabelRow}>
              <Text style={[AdsTypography.label, { color: colors.ink }]}>
                Hitos del desarrollo (EDI)
              </Text>
              <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                {hitos.completados} de {hitos.total} ({hitos.porcentaje}%)
              </Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: colors.lavender }]}>
              <View
                style={[
                  styles.progressFill,
                  { backgroundColor: colors.lavenderInk, width: `${hitos.porcentaje}%` },
                ]}
              />
            </View>
          </View>
        </View>

        {/* 4 tarjetas de acceso rápido */}
        <View style={styles.quickGrid}>
          {tarjetasAcceso.map((tarjeta) => (
            <TouchableOpacity
              key={tarjeta.id}
              onPress={tarjeta.onPress}
              disabled={!tarjeta.onPress}
              accessibilityRole="button"
              style={[
                styles.quickCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={[styles.quickIcon, { backgroundColor: tarjeta.fondo }]}>
                <AdsIcon name={tarjeta.icono} size={22} color={tarjeta.tinta} />
              </View>
              <Text style={[AdsTypography.label, { color: colors.ink }]}>{tarjeta.titulo}</Text>
              <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                {tarjeta.subtitulo}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Aviso ético */}
        <View style={[perfilSharedStyles.noticeBox, { backgroundColor: colors.amber }]}>
          <AdsIcon name="info" size={20} color={colors.ink} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[AdsTypography.label, { color: colors.ink }]}>
              Seguimiento informativo
            </Text>
            <Text style={[AdsTypography.caption, { color: colors.ink }]}>
              Esta aplicación organiza el registro preventivo del infante en tu dispositivo. No
              emite diagnósticos médicos ni sustituye la valoración pediátrica profesional.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verPerfilPill: {
    paddingHorizontal: AdsSpacing.md,
    paddingVertical: AdsSpacing.sm,
    borderRadius: AdsRadius.pill,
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
  progressBlock: {
    gap: 6,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressTrack: {
    height: 10,
    borderRadius: AdsRadius.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: AdsRadius.pill,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: AdsSpacing.md,
  },
  quickCard: {
    width: '47%',
    flexGrow: 1,
    padding: AdsSpacing.lg,
    borderRadius: AdsRadius.lg,
    borderWidth: 1,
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
