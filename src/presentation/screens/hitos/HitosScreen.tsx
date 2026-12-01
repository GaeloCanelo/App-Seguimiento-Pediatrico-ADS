/**
 * Pantalla 16 · Hitos del Desarrollo DIT (CU-05 / RF-04).
 * Muestra barra de avance lavenderInk, selector de etapa EDI, chips por categoría,
 * aviso no diagnóstico de Prueba EDI y lista de habilidades.
 */

import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { HitoConRegistro } from '../../../domain/services/HitoService';
import {
  AdsButton,
  AdsCard,
  AdsChip,
  AdsDialog,
  AdsDialogOption,
  AdsHeader,
  AdsIcon,
  AdsNotice,
  AdsProgressBar,
} from '../../components';
import { useOnScreenFocus } from '../../hooks/useOnScreenFocus';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTouchTarget, AdsTypography } from '../../theme/tokens';
import {
  AVISO_CATALOGO_EDI,
  FiltroEtapaHitoUI,
  OPCIONES_CATEGORIA_HITO,
  OPCIONES_ETAPA_HITO,
  useHitosViewModel,
} from '../../viewmodels/HitosViewModel';
import { formatearFechaClinica } from '../../viewmodels/VacunacionViewModel';
import { HitoEstadoBadge, hitoSharedStyles } from './hitoShared';

export interface HitosScreenProps {
  onSeleccionarHito?: (hito: HitoConRegistro) => void;
  onRegistrarHito?: (hito: HitoConRegistro) => void;
  onVerDetalle?: (hito: HitoConRegistro) => void;
  onCambiarInfante?: () => void;
}

export function HitosScreen({
  onSeleccionarHito,
  onRegistrarHito,
  onVerDetalle,
  onCambiarInfante,
}: HitosScreenProps) {
  const { colors } = useAdsTheme();
  const {
    infanteActivo,
    etapaSugerida,
    hitosFiltrados,
    avance,
    etapaSeleccionada,
    categoriaSeleccionada,
    setEtapaSeleccionada,
    setCategoriaSeleccionada,
    limpiarFiltros,
    cargando,
    error,
    recargar,
  } = useHitosViewModel();

  useOnScreenFocus(() => {
    void recargar();
  });

  const [selectorEtapaVisible, setSelectorEtapaVisible] = useState(false);

  const opcionesEtapaDialog = useMemo<AdsDialogOption<FiltroEtapaHitoUI>[]>(() => {
    return OPCIONES_ETAPA_HITO.map((etapa) => {
      if (etapa === 'Todas') {
        return {
          value: 'Todas',
          label: 'Todas las etapas (0–60 meses)',
          subtitle: 'Muestra las 9 etapas del catálogo EDI',
          icon: 'star',
        };
      }
      const esSugerida = etapa === etapaSugerida;
      return {
        value: etapa,
        label: etapa,
        subtitle: esSugerida ? 'Etapa acorde a la edad actual del infante' : 'Etapa de referencia EDI',
        icon: esSugerida ? 'check' : 'calendar',
      };
    });
  }, [etapaSugerida]);

  if (!infanteActivo) {
    return (
      <View style={[hitoSharedStyles.root, { backgroundColor: colors.background }]}>
        <AdsHeader title="Hitos del desarrollo" subtitle="Sin expediente activo" />
        <ScrollView contentContainerStyle={hitoSharedStyles.scrollContent}>
          <AdsCard style={styles.emptyCard}>
            <AdsIcon name="star" size={32} color={colors.lavenderInk} />
            <Text style={[AdsTypography.section, { color: colors.ink, textAlign: 'center' }]}>
              Selecciona o crea un perfil infantil
            </Text>
            <Text style={[AdsTypography.body, { color: colors.muted, textAlign: 'center' }]}>
              Podrás registrar y consultar el avance por etapa del desarrollo infantil temprano.
            </Text>
            {onCambiarInfante ? (
              <AdsButton title="Ir a perfiles" onPress={onCambiarInfante} />
            ) : null}
          </AdsCard>
        </ScrollView>
      </View>
    );
  }

  const manejarPresionHito = (item: HitoConRegistro) => {
    if (onVerDetalle) {
      onVerDetalle(item);
      return;
    }
    if (onSeleccionarHito) {
      onSeleccionarHito(item);
      return;
    }
    if (item.estado === 'Pendiente') {
      onRegistrarHito?.(item);
    }
  };

  return (
    <View style={[hitoSharedStyles.root, { backgroundColor: colors.background }]}>
      <AdsHeader
        title="Hitos del desarrollo"
        subtitle={`Seguimiento DIT · ${infanteActivo.nombreCompleto}`}
        actionLabel={onCambiarInfante ? 'Cambiar infante' : undefined}
        onActionPress={onCambiarInfante}
      />

      <ScrollView
        contentContainerStyle={hitoSharedStyles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <AdsNotice
          variant="lavender"
          icon="info"
          title="Referencia orientativa (DIT)"
          body={AVISO_CATALOGO_EDI}
          testID="hitos-edi-notice"
        />

        {error ? (
          <AdsNotice variant="peach" icon="alert" title="No se pudieron cargar los hitos" body={error}>
            <AdsButton
              title="Reintentar"
              variant="secondary"
              onPress={() => void recargar()}
              style={styles.retryBtn}
            />
          </AdsNotice>
        ) : null}

        {/* Barra de avance lavenderInk */}
        <AdsCard style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <View style={styles.progressTitleWrap}>
              <Text style={[AdsTypography.section, { color: colors.ink }]}>
                {etapaSeleccionada === 'Todas'
                  ? 'Avance general de hitos'
                  : `Avance etapa ${etapaSeleccionada}`}
              </Text>
              <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                {avance.pendientes === 0
                  ? 'Todos los hitos de esta vista marcados'
                  : `${avance.pendientes} hitos pendientes en esta vista`}
              </Text>
            </View>
            <View style={[styles.percentPill, { backgroundColor: colors.lavender }]}>
              <Text style={[AdsTypography.label, { color: colors.lavenderInk }]}>
                {avance.porcentaje}%
              </Text>
            </View>
          </View>

          <AdsProgressBar
            current={avance.completados}
            total={avance.total}
            tone="hitos"
            label="Hitos alcanzados"
            valueLabel={`${avance.completados} de ${avance.total}`}
            testID="hitos-progress-bar"
          />
        </AdsCard>

        {/* Selector de etapa de seguimiento */}
        <View style={styles.filterBlock}>
          <Text style={[AdsTypography.label, { color: colors.muted }]}>
            ETAPA DE SEGUIMIENTO (EDI)
          </Text>

          <TouchableOpacity
            onPress={() => setSelectorEtapaVisible(true)}
            activeOpacity={0.82}
            accessibilityRole="button"
            accessibilityLabel="Seleccionar etapa de seguimiento"
            testID="hitos-stage-selector"
            style={[
              styles.stageSelector,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={[styles.stageIcon, { backgroundColor: colors.lavender }]}>
              <AdsIcon name="calendar" size={18} color={colors.lavenderInk} />
            </View>
            <View style={styles.stageTextWrap}>
              <Text style={[AdsTypography.label, { color: colors.ink }]}>
                {etapaSeleccionada === 'Todas'
                  ? 'Todas las etapas (0–60 meses)'
                  : `Etapa ${etapaSeleccionada}`}
              </Text>
              <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                {etapaSugerida
                  ? `Sugerida por edad actual: ${etapaSugerida}`
                  : 'Toca para filtrar por rango de edad'}
              </Text>
            </View>
            <AdsIcon name="right" size={18} color={colors.muted} />
          </TouchableOpacity>

          {etapaSugerida && etapaSeleccionada !== etapaSugerida ? (
            <TouchableOpacity
              onPress={() => setEtapaSeleccionada(etapaSugerida)}
              accessibilityRole="button"
              style={[styles.suggestedPill, { backgroundColor: colors.lavender }]}
            >
              <AdsIcon name="star" size={14} color={colors.lavenderInk} />
              <Text style={[AdsTypography.caption, { color: colors.lavenderInk, fontWeight: '700' }]}>
                Ver etapa recomendada ({etapaSugerida})
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Chips de categoría */}
        <View style={styles.filterBlock}>
          <Text style={[AdsTypography.label, { color: colors.muted }]}>CATEGORÍA</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {OPCIONES_CATEGORIA_HITO.map((categoria) => (
              <AdsChip
                key={categoria}
                label={categoria}
                selected={categoriaSeleccionada === categoria}
                onPress={() => setCategoriaSeleccionada(categoria)}
                testID={`hito-categoria-${categoria}`}
              />
            ))}
          </ScrollView>
        </View>

        {/* Lista de hitos */}
        {cargando && hitosFiltrados.length === 0 ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[AdsTypography.body, { color: colors.muted }]}>
              Cargando catálogo de hitos EDI...
            </Text>
          </View>
        ) : hitosFiltrados.length === 0 ? (
          <AdsCard style={styles.emptyCard}>
            <AdsIcon name="star" size={28} color={colors.muted} />
            <Text style={[AdsTypography.section, { color: colors.ink, textAlign: 'center' }]}>
              Sin hitos en este filtro
            </Text>
            <Text style={[AdsTypography.body, { color: colors.muted, textAlign: 'center' }]}>
              Cambia la etapa o la categoría seleccionada para explorar otras habilidades.
            </Text>
            <AdsButton
              title="Restablecer filtros"
              variant="secondary"
              onPress={limpiarFiltros}
              testID="hitos-restablecer-filtros-btn"
            />
          </AdsCard>
        ) : (
          <View style={styles.listGroup}>
            {hitosFiltrados.map((item) => {
              const alcanzado = item.estado === 'Alcanzado';
              return (
                <AdsCard
                  key={item.idRegistroHito}
                  onPress={() => manejarPresionHito(item)}
                  accessibilityLabel={`${item.categoria}, ${item.rangoEdadEtapa}, ${item.estado}`}
                  testID={`hito-item-${item.idRegistroHito}`}
                  style={styles.hitoCard}
                >
                  <View style={hitoSharedStyles.headerRow}>
                    <View
                      style={[
                        hitoSharedStyles.iconBubble,
                        { backgroundColor: alcanzado ? colors.mint : colors.lavender },
                      ]}
                    >
                      <AdsIcon
                        name="star"
                        size={19}
                        color={alcanzado ? colors.ink : colors.lavenderInk}
                      />
                    </View>

                    <View style={hitoSharedStyles.titleWrap}>
                      <Text style={[AdsTypography.label, { color: colors.lavenderInk }]}>
                        {item.categoria}
                      </Text>
                      <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                        Etapa {item.rangoEdadEtapa}
                      </Text>
                    </View>

                    <HitoEstadoBadge estado={item.estado} />
                  </View>

                  <Text style={[AdsTypography.body, { color: colors.ink }]}>
                    {item.descripcionHabilidad}
                  </Text>

                  <View style={[styles.hitoFooter, { borderTopColor: colors.border }]}>
                    <Text style={[AdsTypography.caption, { color: colors.muted, flex: 1 }]}>
                      {alcanzado
                        ? `Alcanzado el ${formatearFechaClinica(item.fechaConsecucion)}`
                        : 'Pendiente de registro'}
                    </Text>

                    {!alcanzado && onRegistrarHito ? (
                      <TouchableOpacity
                        onPress={(e) => {
                          e.stopPropagation?.();
                          onRegistrarHito(item);
                        }}
                        accessibilityRole="button"
                        style={[styles.quickMarkPill, { backgroundColor: colors.lavender }]}
                      >
                        <Text style={[AdsTypography.label, { color: colors.lavenderInk }]}>
                          Marcar
                        </Text>
                      </TouchableOpacity>
                    ) : (
                      <AdsIcon name="right" size={18} color={colors.muted} />
                    )}
                  </View>
                </AdsCard>
              );
            })}
          </View>
        )}
      </ScrollView>

      <AdsDialog
        visible={selectorEtapaVisible}
        variant="options"
        title="Etapa de seguimiento EDI"
        message="Selecciona un rango de edad o visualiza todas las etapas del desarrollo."
        options={opcionesEtapaDialog}
        selectedOption={etapaSeleccionada}
        onSelectOption={(valor) => {
          setEtapaSeleccionada(valor as FiltroEtapaHitoUI);
          setSelectorEtapaVisible(false);
        }}
        onCancel={() => setSelectorEtapaVisible(false)}
        cancelLabel="Cerrar"
        testID="hitos-stage-dialog"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  emptyCard: {
    alignItems: 'center',
    gap: AdsSpacing.md,
    paddingVertical: AdsSpacing.xxl,
  },
  retryBtn: {
    marginTop: AdsSpacing.sm,
    alignSelf: 'flex-start',
  },
  progressCard: {
    gap: AdsSpacing.md,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: AdsSpacing.sm,
  },
  progressTitleWrap: {
    flex: 1,
    gap: 2,
  },
  percentPill: {
    paddingHorizontal: AdsSpacing.md,
    paddingVertical: AdsSpacing.xs + 2,
    borderRadius: AdsRadius.pill,
  },
  filterBlock: {
    gap: AdsSpacing.xs + 2,
  },
  stageSelector: {
    minHeight: AdsTouchTarget.minAndroid,
    borderRadius: AdsRadius.md,
    borderWidth: 1,
    paddingHorizontal: AdsSpacing.md,
    paddingVertical: AdsSpacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.md,
  },
  stageIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageTextWrap: {
    flex: 1,
    gap: 2,
  },
  suggestedPill: {
    alignSelf: 'flex-start',
    minHeight: AdsTouchTarget.minIOS,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: AdsSpacing.lg,
    paddingVertical: AdsSpacing.sm,
    borderRadius: AdsRadius.pill,
  },
  chipRow: {
    gap: AdsSpacing.sm,
    paddingRight: AdsSpacing.md,
  },
  loadingWrap: {
    paddingVertical: AdsSpacing.xxl,
    alignItems: 'center',
    gap: AdsSpacing.sm,
  },
  listGroup: {
    gap: AdsSpacing.md,
  },
  hitoCard: {
    gap: AdsSpacing.sm,
  },
  hitoFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: AdsSpacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: AdsSpacing.sm,
  },
  quickMarkPill: {
    minHeight: AdsTouchTarget.minIOS,
    paddingHorizontal: AdsSpacing.lg,
    paddingVertical: AdsSpacing.sm,
    borderRadius: AdsRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
