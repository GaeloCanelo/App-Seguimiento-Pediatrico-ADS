/**
 * Pantalla principal de Crecimiento (CU-02 y CU-03 / RF-02).
 * Incluye pestañas Historial | Gráfica, filtro por fecha/periodo, selector de métrica
 * (Peso / Talla / Perímetro), botón + Nueva medición y leyenda descriptiva no diagnóstica.
 */

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MedicionSomatometrica } from '../../../domain/models/types';
import { hoyIso } from '../../../domain/services/ValidacionService';
import { AdsButton } from '../../components/AdsButton';
import { AdsCard } from '../../components/AdsCard';
import { AdsChip } from '../../components/AdsChip';
import { AdsDatePickerField } from '../../components/AdsDatePickerField';
import { AdsHeader } from '../../components/AdsHeader';
import { AdsIcon } from '../../components/AdsIcon';
import { AdsNotice } from '../../components/AdsNotice';
import { GrowthChart } from '../../components/GrowthChart';
import { useOnScreenFocus } from '../../hooks/useOnScreenFocus';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTouchTarget, AdsTypography } from '../../theme/tokens';
import {
  calcularEdadEnMedicion,
  formatearFechaMedicion,
  formatearNumeroMedicion,
  OPCIONES_METRICA,
  OPCIONES_PERIODO,
  useCrecimientoViewModel,
} from '../../viewmodels/CrecimientoViewModel';

export type CrecimientoTab = 'historial' | 'grafica';

export interface CrecimientoScreenProps {
  initialTab?: CrecimientoTab;
  onNuevaMedicion?: () => void;
  onVerDetalle?: (medicion: MedicionSomatometrica) => void;
  onEditarMedicion?: (medicion: MedicionSomatometrica) => void;
  onIrAPerfiles?: () => void;
}

export function CrecimientoScreen({
  initialTab = 'historial',
  onNuevaMedicion,
  onVerDetalle,
  onEditarMedicion,
  onIrAPerfiles,
}: CrecimientoScreenProps) {
  const { colors, resolvedTheme } = useAdsTheme();
  const {
    infanteActivo,
    historial,
    historialCompleto,
    totalMediciones,
    ultimaMedicion,
    serieGrafica,
    metrica,
    periodo,
    fechaInicioFiltro,
    fechaFinFiltro,
    cargando,
    error,
    setMetrica,
    setPeriodo,
    aplicarRangoPersonalizado,
    limpiarFiltros,
    cargarDatos,
  } = useCrecimientoViewModel();

  useOnScreenFocus(() => {
    void cargarDatos();
  });

  const [activeTab, setActiveTab] = useState<CrecimientoTab>(initialTab);
  const [rangoInicioDraft, setRangoInicioDraft] = useState(fechaInicioFiltro);
  const [rangoFinDraft, setRangoFinDraft] = useState(fechaFinFiltro);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setRangoInicioDraft(fechaInicioFiltro);
    setRangoFinDraft(fechaFinFiltro);
  }, [fechaInicioFiltro, fechaFinFiltro]);

  const rangoInvalido =
    Boolean(rangoInicioDraft && rangoFinDraft && rangoInicioDraft > rangoFinDraft);

  const handleInicioChange = (iso: string) => {
    setRangoInicioDraft(iso);
    if (!rangoFinDraft || iso <= rangoFinDraft) {
      aplicarRangoPersonalizado(iso, rangoFinDraft);
    }
  };

  const handleFinChange = (iso: string) => {
    setRangoFinDraft(iso);
    if (!rangoInicioDraft || rangoInicioDraft <= iso) {
      aplicarRangoPersonalizado(rangoInicioDraft, iso);
    }
  };

  const handleOpenDetalle = (medicion: MedicionSomatometrica) => {
    if (onVerDetalle) {
      onVerDetalle(medicion);
      return;
    }
    onEditarMedicion?.(medicion);
  };

  if (!infanteActivo) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <AdsHeader
          title="Crecimiento"
          subtitle="Somatometría y gráficas descriptivas"
          large
        />
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <AdsCard style={styles.emptyCenterCard}>
            <View style={[styles.emptyIconCircle, { backgroundColor: colors.soft }]}>
              <AdsIcon name="chart" size={28} color={colors.primary} />
            </View>
            <Text style={[AdsTypography.section, { color: colors.ink, textAlign: 'center' }]}>
              Sin expediente activo
            </Text>
            <Text style={[AdsTypography.body, { color: colors.muted, textAlign: 'center' }]}>
              Selecciona o registra un perfil infantil para consultar su historial de peso,
              talla, perímetro cefálico y gráfica descriptiva.
            </Text>
            {onIrAPerfiles ? (
              <AdsButton
                title="Elegir o crear perfil"
                onPress={onIrAPerfiles}
                style={styles.fullWidthBtn}
              />
            ) : null}
          </AdsCard>
        </ScrollView>
      </View>
    );
  }

  const activeTabTextColor =
    resolvedTheme === 'dark' ? colors.background : colors.white;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdsHeader
        title="Crecimiento"
        subtitle={`${infanteActivo.nombreCompleto} · ${totalMediciones} ${
          totalMediciones === 1 ? 'medición' : 'mediciones'
        }`}
        large
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Selector de pestañas: Historial | Gráfica */}
        <View
          style={[
            styles.tabSwitcher,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          accessibilityRole="tablist"
        >
          {(
            [
              { key: 'historial', label: 'Historial' },
              { key: 'grafica', label: 'Gráfica' },
            ] as const
          ).map((tabItem) => {
            const selected = activeTab === tabItem.key;
            return (
              <TouchableOpacity
                key={tabItem.key}
                onPress={() => setActiveTab(tabItem.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                testID={`crecimiento-tab-${tabItem.key}`}
                style={[
                  styles.tabButton,
                  {
                    backgroundColor: selected ? colors.primary : 'transparent',
                  },
                ]}
              >
                <Text
                  style={[
                    AdsTypography.label,
                    { color: selected ? activeTabTextColor : colors.muted },
                  ]}
                >
                  {tabItem.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Botón principal + Nueva medición */}
        {onNuevaMedicion ? (
          <AdsButton
            title="Nueva medición"
            leftIcon="plus"
            onPress={onNuevaMedicion}
            testID="crecimiento-nueva-btn"
          />
        ) : null}

        {error ? (
          <AdsNotice
            variant="peach"
            icon="alert"
            title="No se pudo actualizar el historial"
            body={error}
          />
        ) : null}

        {/* Filtro por fecha / periodo */}
        <View style={styles.filterSection}>
          <Text style={[AdsTypography.label, { color: colors.muted }]}>
            PERIODO
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {OPCIONES_PERIODO.map((item) => (
              <AdsChip
                key={item.key}
                label={item.label}
                selected={periodo === item.key}
                onPress={() => {
                  if (item.key === 'personalizado') {
                    aplicarRangoPersonalizado(rangoInicioDraft, rangoFinDraft);
                  } else {
                    setPeriodo(item.key);
                  }
                }}
                testID={`crecimiento-periodo-${item.key}`}
              />
            ))}
          </ScrollView>

          {periodo === 'personalizado' ? (
            <AdsCard style={styles.rangeCard}>
              <View style={styles.rangeRow}>
                <View style={styles.rangeCol}>
                  <AdsDatePickerField
                    label="Desde"
                    value={rangoInicioDraft}
                    onChange={handleInicioChange}
                    minDate={infanteActivo.fechaNacimiento}
                    maxDate={hoyIso()}
                    placeholder="Fecha inicial"
                    compact
                  />
                </View>
                <View style={styles.rangeCol}>
                  <AdsDatePickerField
                    label="Hasta"
                    value={rangoFinDraft}
                    onChange={handleFinChange}
                    minDate={infanteActivo.fechaNacimiento}
                    maxDate={hoyIso()}
                    placeholder="Fecha final"
                    compact
                  />
                </View>
              </View>

              {rangoInvalido ? (
                <Text style={[AdsTypography.caption, { color: colors.danger }]}>
                  La fecha inicial no puede ser posterior a la fecha final.
                </Text>
              ) : null}

              {rangoInicioDraft || rangoFinDraft ? (
                <TouchableOpacity
                  onPress={limpiarFiltros}
                  accessibilityRole="button"
                  style={styles.clearFilterLink}
                >
                  <Text style={[AdsTypography.label, { color: colors.primary }]}>
                    Limpiar filtro de fechas
                  </Text>
                </TouchableOpacity>
              ) : null}
            </AdsCard>
          ) : null}
        </View>

        {activeTab === 'grafica' ? (
          <>
            {/* Selector de métrica: Peso / Talla / Perímetro */}
            <View style={styles.filterSection}>
              <Text style={[AdsTypography.label, { color: colors.muted }]}>
                MÉTRICA
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsRow}
              >
                {OPCIONES_METRICA.map((item) => (
                  <AdsChip
                    key={item.key}
                    label={`${item.shortLabel} (${item.unit})`}
                    selected={metrica === item.key}
                    onPress={() => setMetrica(item.key)}
                    testID={`crecimiento-metrica-${item.key}`}
                  />
                ))}
              </ScrollView>
            </View>

            {cargando && historialCompleto.length === 0 ? (
              <AdsCard style={styles.loadingCard}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[AdsTypography.body, { color: colors.muted }]}>
                  Generando gráfica descriptiva...
                </Text>
              </AdsCard>
            ) : (
              <GrowthChart
                serie={serieGrafica}
                tieneMedicionesEnOtroPeriodo={
                  totalMediciones > 0 && serieGrafica.puntos.length === 0
                }
                onLimpiarFiltro={limpiarFiltros}
                onRegistrarPrimera={onNuevaMedicion}
                onVerDetalle={(punto) => {
                  const encontrada = historialCompleto.find(
                    (m) => m.idMedicion === punto.idMedicion
                  );
                  if (encontrada) {
                    handleOpenDetalle(encontrada);
                  }
                }}
              />
            )}
          </>
        ) : (
          <>
            {/* Resumen rápido de última medición */}
            {ultimaMedicion ? (
              <AdsCard style={styles.summaryCard}>
                <View style={styles.cardHeaderRow}>
                  <Text style={[AdsTypography.section, { color: colors.ink }]}>
                    Último registro
                  </Text>
                  <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                    {formatearFechaMedicion(ultimaMedicion.fechaMedicion)}
                  </Text>
                </View>
                <View style={styles.metricsRow}>
                  <View style={[styles.metricTile, { backgroundColor: colors.soft }]}>
                    <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                      Peso
                    </Text>
                    <Text style={[AdsTypography.section, { color: colors.ink }]}>
                      {formatearNumeroMedicion(ultimaMedicion.pesoKg)} kg
                    </Text>
                  </View>
                  <View style={[styles.metricTile, { backgroundColor: colors.mint }]}>
                    <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                      Talla
                    </Text>
                    <Text style={[AdsTypography.section, { color: colors.ink }]}>
                      {formatearNumeroMedicion(ultimaMedicion.tallaCm)} cm
                    </Text>
                  </View>
                  <View style={[styles.metricTile, { backgroundColor: colors.lavender }]}>
                    <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                      P. cefálico
                    </Text>
                    <Text style={[AdsTypography.section, { color: colors.ink }]}>
                      {formatearNumeroMedicion(ultimaMedicion.perimetroCefalicoCm)} cm
                    </Text>
                  </View>
                </View>
              </AdsCard>
            ) : null}

            {/* Lista cronológica del historial */}
            {cargando && historialCompleto.length === 0 ? (
              <AdsCard style={styles.loadingCard}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[AdsTypography.body, { color: colors.muted }]}>
                  Cargando historial somatométrico...
                </Text>
              </AdsCard>
            ) : historial.length === 0 ? (
              <AdsCard style={styles.emptyCenterCard}>
                <View style={[styles.emptyIconCircle, { backgroundColor: colors.soft }]}>
                  <AdsIcon name="scale" size={26} color={colors.primary} />
                </View>
                <Text
                  style={[AdsTypography.section, { color: colors.ink, textAlign: 'center' }]}
                >
                  {totalMediciones > 0
                    ? 'Sin mediciones en este periodo'
                    : 'Aún no hay mediciones registradas'}
                </Text>
                <Text
                  style={[AdsTypography.body, { color: colors.muted, textAlign: 'center' }]}
                >
                  {totalMediciones > 0
                    ? 'Ajusta el periodo o limpia el filtro para consultar todas las mediciones.'
                    : 'Registra peso, talla/longitud y perímetro cefálico para llevar el control cronológico.'}
                </Text>
                {totalMediciones > 0 ? (
                  <AdsButton
                    title="Mostrar todo el historial"
                    variant="secondary"
                    onPress={limpiarFiltros}
                    style={styles.fullWidthBtn}
                  />
                ) : onNuevaMedicion ? (
                  <AdsButton
                    title="Registrar primera medición"
                    leftIcon="plus"
                    onPress={onNuevaMedicion}
                    style={styles.fullWidthBtn}
                  />
                ) : null}
              </AdsCard>
            ) : (
              <View style={styles.listSection}>
                <View style={styles.cardHeaderRow}>
                  <Text style={[AdsTypography.label, { color: colors.muted }]}>
                    HISTORIAL ({historial.length})
                  </Text>
                  <TouchableOpacity
                    onPress={() => void cargarDatos()}
                    accessibilityRole="button"
                    style={styles.refreshLink}
                  >
                    <Text style={[AdsTypography.label, { color: colors.primary }]}>
                      Actualizar
                    </Text>
                  </TouchableOpacity>
                </View>

                {historial.map((medicion) => {
                  const edadEnRegistro = calcularEdadEnMedicion(
                    infanteActivo.fechaNacimiento,
                    medicion.fechaMedicion
                  );
                  return (
                    <AdsCard
                      key={medicion.idMedicion}
                      onPress={
                        onVerDetalle || onEditarMedicion
                          ? () => handleOpenDetalle(medicion)
                          : undefined
                      }
                      accessibilityLabel={`Medición del ${medicion.fechaMedicion}: peso ${medicion.pesoKg} kg, talla ${medicion.tallaCm} cm`}
                      style={styles.historyCard}
                    >
                      <View style={styles.historyTopRow}>
                        <View style={styles.historyDateCol}>
                          <Text style={[AdsTypography.section, { color: colors.ink }]}>
                            {formatearFechaMedicion(medicion.fechaMedicion)}
                          </Text>
                          <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                            {edadEnRegistro ? `${edadEnRegistro} · ` : ''}
                            {medicion.fechaMedicion}
                          </Text>
                        </View>
                        <AdsIcon name="right" size={18} color={colors.muted} />
                      </View>

                      <View style={styles.metricsRow}>
                        <View
                          style={[
                            styles.metricPill,
                            { backgroundColor: colors.background, borderColor: colors.border },
                          ]}
                        >
                          <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                            Peso
                          </Text>
                          <Text style={[AdsTypography.label, { color: colors.ink }]}>
                            {formatearNumeroMedicion(medicion.pesoKg)} kg
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.metricPill,
                            { backgroundColor: colors.background, borderColor: colors.border },
                          ]}
                        >
                          <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                            Talla
                          </Text>
                          <Text style={[AdsTypography.label, { color: colors.ink }]}>
                            {formatearNumeroMedicion(medicion.tallaCm)} cm
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.metricPill,
                            { backgroundColor: colors.background, borderColor: colors.border },
                          ]}
                        >
                          <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                            P. cef.
                          </Text>
                          <Text style={[AdsTypography.label, { color: colors.ink }]}>
                            {formatearNumeroMedicion(medicion.perimetroCefalicoCm)} cm
                          </Text>
                        </View>
                      </View>
                    </AdsCard>
                  );
                })}
              </View>
            )}

            <Text style={[AdsTypography.caption, styles.footerLegend, { color: colors.muted }]}>
              Gráfica descriptiva. No sustituye una valoración médica.
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    padding: AdsSpacing.xl,
    paddingBottom: AdsSpacing.xxl * 2,
    gap: AdsSpacing.lg,
  },
  tabSwitcher: {
    flexDirection: 'row',
    borderRadius: AdsRadius.md,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  tabButton: {
    flex: 1,
    minHeight: AdsTouchTarget.minIOS,
    borderRadius: AdsRadius.md - 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterSection: {
    gap: AdsSpacing.sm,
  },
  chipsRow: {
    gap: AdsSpacing.sm,
    paddingRight: AdsSpacing.md,
  },
  rangeCard: {
    gap: AdsSpacing.sm,
  },
  rangeRow: {
    flexDirection: 'row',
    gap: AdsSpacing.sm,
  },
  rangeCol: {
    flex: 1,
  },
  clearFilterLink: {
    alignSelf: 'flex-start',
    minHeight: AdsTouchTarget.minIOS,
    justifyContent: 'center',
    paddingVertical: AdsSpacing.xs,
    paddingHorizontal: AdsSpacing.xs,
  },
  refreshLink: {
    minHeight: AdsTouchTarget.minIOS,
    justifyContent: 'center',
    paddingHorizontal: AdsSpacing.sm,
  },
  summaryCard: {
    gap: AdsSpacing.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: AdsSpacing.sm,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: AdsSpacing.sm,
  },
  metricTile: {
    flex: 1,
    padding: AdsSpacing.md,
    borderRadius: AdsRadius.md,
    gap: 2,
  },
  listSection: {
    gap: AdsSpacing.md,
  },
  historyCard: {
    gap: AdsSpacing.md,
  },
  historyTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: AdsSpacing.sm,
  },
  historyDateCol: {
    flex: 1,
    gap: 2,
  },
  metricPill: {
    flex: 1,
    paddingHorizontal: AdsSpacing.sm,
    paddingVertical: AdsSpacing.sm,
    borderRadius: AdsRadius.md,
    borderWidth: 1,
    gap: 2,
  },
  loadingCard: {
    alignItems: 'center',
    gap: AdsSpacing.md,
    paddingVertical: AdsSpacing.xxl,
  },
  emptyCenterCard: {
    alignItems: 'center',
    gap: AdsSpacing.md,
    paddingVertical: AdsSpacing.xxl,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullWidthBtn: {
    width: '100%',
    marginTop: AdsSpacing.xs,
  },
  footerLegend: {
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
