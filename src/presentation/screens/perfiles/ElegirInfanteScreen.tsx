/**
 * Pantalla 01 · Elegir infante + estado vacío E01 · Sin perfiles (CU-01 / RF-01).
 */

import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { PerfilInfanteResumen } from '../../../domain/services/PerfilService';
import { AdsHeader } from '../../components/AdsHeader';
import { AdsIcon } from '../../components/AdsIcon';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTypography } from '../../theme/tokens';
import { obtenerIniciales, usePerfilViewModel } from '../../viewmodels/PerfilViewModel';
import { perfilSharedStyles, useSolidContrastColor } from './perfilFormHelpers';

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
  const solidContrastText = useSolidContrastColor();
  const { perfiles, cargando, guardando, errorGlobal, seleccionarInfante } = usePerfilViewModel();

  const manejarSeleccion = async (perfil: PerfilInfanteResumen) => {
    const actualizado = await seleccionarInfante(perfil.infante.idInfante);
    if (actualizado) {
      onSeleccionarInfante?.(actualizado);
    }
  };

  return (
    <View style={[perfilSharedStyles.root, { backgroundColor: colors.background }]}>
      <AdsHeader
        title="¿A quién acompañamos hoy?"
        subtitle="Seguimiento infantil · información en tu dispositivo"
        large={!onBack}
        onBack={onBack}
      />

      <ScrollView contentContainerStyle={perfilSharedStyles.scrollContent}>
        {errorGlobal ? (
          <View style={[perfilSharedStyles.noticeBox, { backgroundColor: colors.peach }]}>
            <AdsIcon name="alert" size={20} color={colors.peachInk} />
            <Text style={[AdsTypography.body, { color: colors.peachInk, flex: 1 }]}>
              {errorGlobal}
            </Text>
          </View>
        ) : null}

        {cargando ? (
          <View style={[perfilSharedStyles.card, styles.centeredCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[AdsTypography.body, { color: colors.muted }]}>
              Cargando expedientes locales...
            </Text>
          </View>
        ) : perfiles.length === 0 ? (
          /* Estado vacío E01 · Sin perfiles */
          <View
            style={[
              perfilSharedStyles.card,
              styles.centeredCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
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
            <TouchableOpacity
              onPress={onCrearPrimerPerfil}
              accessibilityRole="button"
              style={[
                perfilSharedStyles.primaryButton,
                { backgroundColor: colors.primary, alignSelf: 'stretch', marginTop: AdsSpacing.xs },
              ]}
            >
              <AdsIcon name="plus" size={20} color={solidContrastText} />
              <Text style={[AdsTypography.label, { color: solidContrastText }]}>
                Crear primer perfil
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* Listado de perfiles registrados */
          <View style={styles.list}>
            <Text style={[AdsTypography.section, { color: colors.ink }]}>
              Perfiles guardados ({perfiles.length})
            </Text>

            {perfiles.map((perfil) => {
              const esActivo = perfil.infante.activo;
              return (
                <TouchableOpacity
                  key={perfil.infante.idInfante}
                  disabled={guardando}
                  onPress={() => manejarSeleccion(perfil)}
                  accessibilityRole="button"
                  style={[
                    perfilSharedStyles.card,
                    {
                      backgroundColor: colors.surface,
                      borderColor: esActivo ? colors.primary : colors.border,
                      borderWidth: esActivo ? 2 : 1,
                    },
                  ]}
                >
                  <View style={styles.cardHeader}>
                    <View style={[styles.avatar, { backgroundColor: colors.soft }]}>
                      <Text style={[AdsTypography.section, { color: colors.primary }]}>
                        {obtenerIniciales(perfil.infante.nombreCompleto)}
                      </Text>
                    </View>

                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={styles.nameRow}>
                        <Text style={[AdsTypography.section, { color: colors.ink, flex: 1 }]}>
                          {perfil.infante.nombreCompleto}
                        </Text>
                        {esActivo ? (
                          <View style={[styles.activeBadge, { backgroundColor: colors.mint }]}>
                            <AdsIcon name="check" size={14} color={colors.primary} />
                            <Text style={[AdsTypography.caption, { color: colors.ink, fontWeight: '600' }]}>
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
                      <Text style={[AdsTypography.caption, { color: colors.ink, fontWeight: '600' }]}>
                        Vacunas: {perfil.vacunacion.completados}/{perfil.vacunacion.total}
                      </Text>
                    </View>
                    <View style={[styles.metricPill, { backgroundColor: colors.lavender }]}>
                      <AdsIcon name="star" size={14} color={colors.lavenderInk} />
                      <Text
                        style={[
                          AdsTypography.caption,
                          { color: colors.lavenderInk, fontWeight: '600' },
                        ]}
                      >
                        Hitos: {perfil.hitos.completados}/{perfil.hitos.total}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              onPress={onAgregarOtroInfante ?? onCrearPrimerPerfil}
              accessibilityRole="button"
              style={[
                perfilSharedStyles.secondaryButton,
                { borderColor: colors.primary, backgroundColor: colors.surface },
              ]}
            >
              <AdsIcon name="plus" size={20} color={colors.primary} />
              <Text style={[AdsTypography.label, { color: colors.primary }]}>
                Agregar otro infante
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Banner de privacidad local */}
        <View style={[perfilSharedStyles.noticeBox, { backgroundColor: colors.mint }]}>
          <AdsIcon name="lock" size={20} color={colors.primary} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[AdsTypography.label, { color: colors.ink }]}>
              Resguardo local y cifrado AES-256
            </Text>
            <Text style={[AdsTypography.caption, { color: colors.muted }]}>
              Todos los perfiles se almacenan únicamente en este dispositivo sin cuentas ni
              servidores externos.
            </Text>
          </View>
        </View>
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
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.sm,
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: AdsSpacing.sm,
    paddingVertical: 3,
    borderRadius: AdsRadius.pill,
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
