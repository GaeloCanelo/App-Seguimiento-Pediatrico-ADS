/**
 * Pantalla 01 · Elegir infante + estado vacío E01 · Sin perfiles (CU-01 / RF-01).
 */

import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { PerfilInfanteResumen } from '../../../domain/services/PerfilService';
import { AdsButton } from '../../components/AdsButton';
import { AdsCard } from '../../components/AdsCard';
import { AdsHeader } from '../../components/AdsHeader';
import { AdsIcon } from '../../components/AdsIcon';
import { AdsNotice } from '../../components/AdsNotice';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTypography } from '../../theme/tokens';
import { obtenerIniciales, usePerfilViewModel } from '../../viewmodels/PerfilViewModel';
import { perfilSharedStyles } from './perfilFormHelpers';

export interface ElegirInfanteScreenProps {
  onSeleccionarInfante?: (resumen: PerfilInfanteResumen) => void;
  onCrearPrimerPerfil?: () => void;
  onAgregarOtroInfante?: () => void;
  onBack?: () => void;
}

export function ElegirInfanteScreen({
  onSeleccionarInfante,
  onCrearPrimerPerfil,
  onAgregarOtroInfante,
  onBack,
}: ElegirInfanteScreenProps) {
  const { colors } = useAdsTheme();
  const { perfiles, cargando, guardando, errorGlobal, seleccionarInfante } = usePerfilViewModel();
  const [errorSeleccion, setErrorSeleccion] = useState<string | null>(null);

  const manejarSeleccion = async (perfil: PerfilInfanteResumen) => {
    setErrorSeleccion(null);
    try {
      const actualizado = await seleccionarInfante(perfil.infante.idInfante);
      if (actualizado) {
        onSeleccionarInfante?.(actualizado);
      }
    } catch (err) {
      setErrorSeleccion(
        err instanceof Error ? err.message : 'No fue posible seleccionar el expediente.'
      );
    }
  };

  const errorVisible = errorSeleccion ?? errorGlobal;

  return (
    <View style={[perfilSharedStyles.root, { backgroundColor: colors.background }]}>
      <AdsHeader
        title="¿A quién acompañamos hoy?"
        subtitle="Seguimiento infantil · información en tu dispositivo"
        large={!onBack}
        onBack={onBack}
      />

      <ScrollView contentContainerStyle={perfilSharedStyles.scrollContent}>
        {errorVisible ? (
          <AdsNotice title="No se pudo cambiar de perfil" body={errorVisible} variant="peach" />
        ) : null}

        {cargando ? (
          <AdsCard style={styles.centeredCard}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[AdsTypography.body, { color: colors.muted }]}>
              Cargando expedientes locales...
            </Text>
          </AdsCard>
        ) : perfiles.length === 0 ? (
          /* Estado vacío E01 · Sin perfiles */
          <AdsCard style={styles.centeredCard}>
            <View style={[styles.emptyIconCircle, { backgroundColor: colors.soft }]}>
              <AdsIcon name="user" size={32} color={colors.primary} />
            </View>
            <Text style={[AdsTypography.title, { color: colors.ink, textAlign: 'center' }]}>
              Sin perfiles registrados
            </Text>
            <Text style={[AdsTypography.body, { color: colors.muted, textAlign: 'center' }]}>
              Registra al cuidador responsable y el expediente del infante (0 a 5 años) para
              comenzar el seguimiento de crecimiento, vacunas e hitos del desarrollo.
            </Text>
            <AdsButton
              title="Crear primer perfil"
              variant="primary"
              leftIcon="plus"
              onPress={onCrearPrimerPerfil}
              style={styles.fullWidthButton}
            />
          </AdsCard>
        ) : (
          /* Listado de perfiles registrados */
          <View style={styles.list}>
            <Text style={[AdsTypography.section, { color: colors.ink }]}>
              Perfiles guardados ({perfiles.length})
            </Text>

            {perfiles.map((perfil) => {
              const esActivo = perfil.infante.activo;
              return (
                <AdsCard
                  key={perfil.infante.idInfante}
                  onPress={guardando ? undefined : () => manejarSeleccion(perfil)}
                  accessibilityLabel={`${perfil.infante.nombreCompleto}, ${perfil.edad.etiqueta}`}
                  style={[
                    perfilSharedStyles.cardContent,
                    {
                      borderColor: esActivo ? colors.primary : colors.border,
                      borderWidth: esActivo ? 2 : 1,
                      opacity: guardando ? 0.7 : 1,
                    },
                  ]}
                >
                  <View style={styles.cardHeader}>
                    <View style={[styles.avatar, { backgroundColor: colors.soft }]}>
                      <Text style={[AdsTypography.section, { color: colors.primary }]}>
                        {obtenerIniciales(perfil.infante.nombreCompleto)}
                      </Text>
                    </View>

                    <View style={styles.infoColumn}>
                      <View style={styles.nameRow}>
                        <Text
                          style={[AdsTypography.section, styles.nameText, { color: colors.ink }]}
                          numberOfLines={1}
                        >
                          {perfil.infante.nombreCompleto}
                        </Text>
                        {esActivo ? (
                          <View style={[styles.activeBadge, { backgroundColor: colors.mint }]}>
                            <AdsIcon name="check" size={14} color={colors.primary} />
                            <Text style={[AdsTypography.caption, styles.badgeText, { color: colors.ink }]}>
                              Activo
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={[AdsTypography.body, { color: colors.muted }]}>
                        {perfil.edad.etiqueta} · {perfil.infante.sexo}
                      </Text>
                      <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                        {perfil.cuidador.parentesco}: {perfil.cuidador.nombreCompleto}
                      </Text>
                    </View>

                    <AdsIcon name="right" size={20} color={colors.muted} />
                  </View>

                  <View style={[styles.metricsRow, { borderTopColor: colors.border }]}>
                    <View style={[styles.metricPill, { backgroundColor: colors.mint }]}>
                      <AdsIcon name="syringe" size={14} color={colors.ink} />
                      <Text style={[AdsTypography.caption, styles.badgeText, { color: colors.ink }]}>
                        Vacunas: {perfil.vacunacion.completados}/{perfil.vacunacion.total}
                      </Text>
                    </View>
                    <View style={[styles.metricPill, { backgroundColor: colors.lavender }]}>
                      <AdsIcon name="star" size={14} color={colors.lavenderInk} />
                      <Text
                        style={[
                          AdsTypography.caption,
                          styles.badgeText,
                          { color: colors.lavenderInk },
                        ]}
                      >
                        Hitos: {perfil.hitos.completados}/{perfil.hitos.total}
                      </Text>
                    </View>
                  </View>
                </AdsCard>
              );
            })}

            <AdsButton
              title="Agregar otro infante"
              variant="secondary"
              leftIcon="plus"
              onPress={onAgregarOtroInfante ?? onCrearPrimerPerfil}
            />
          </View>
        )}

        <AdsNotice
          title="Resguardo local y cifrado AES-256"
          body="Todos los perfiles se almacenan únicamente en este dispositivo sin cuentas ni servidores externos."
          variant="mint"
          icon="lock"
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  centeredCard: {
    alignItems: 'center',
    paddingVertical: AdsSpacing.xxl,
    gap: AdsSpacing.md,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullWidthButton: {
    alignSelf: 'stretch',
    marginTop: AdsSpacing.xs,
  },
  list: {
    gap: AdsSpacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.md,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoColumn: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.sm,
  },
  nameText: {
    flexShrink: 1,
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: AdsSpacing.sm,
    paddingVertical: 3,
    borderRadius: AdsRadius.pill,
  },
  badgeText: {
    fontWeight: '600',
  },
  metricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: AdsSpacing.sm,
    paddingTop: AdsSpacing.sm,
    borderTopWidth: 1,
  },
  metricPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: AdsSpacing.md,
    paddingVertical: 6,
    borderRadius: AdsRadius.pill,
  },
});
