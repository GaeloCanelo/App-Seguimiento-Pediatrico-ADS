/**
 * Pantalla 12 · Esquema de Vacunación (CU-04 / RF-03).
 * Muestra avance con barra peachInk, filtros por etapa y estado, y lista de dosis.
 */

import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { AnticipacionDias } from '../../../data/notifications/RecordatoriosManager';
import { VacunaConRegistro } from '../../../domain/services/VacunacionService';
import {
  AdsButton,
  AdsCard,
  AdsChip,
  AdsHeader,
  AdsIcon,
  AdsNotice,
  AdsProgressBar,
} from '../../components';
import { useOnScreenFocus } from '../../hooks/useOnScreenFocus';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTouchTarget, AdsTypography } from '../../theme/tokens';
import {
  formatearEdadRecomendada,
  formatearFechaClinica,
  OPCIONES_ESTADO_VACUNA,
  OPCIONES_ETAPA_VACUNA,
  useVacunacionViewModel,
  vacunacionViewModel,
} from '../../viewmodels/VacunacionViewModel';
import { sharedStyles, VacunaEstadoBadge } from './vacunaShared';

const OPCIONES_ANTICIPACION: ReadonlyArray<{ dias: AnticipacionDias; etiqueta: string }> = [
  { dias: 0, etiqueta: 'Mismo día' },
  { dias: 3, etiqueta: '3 días antes' },
  { dias: 7, etiqueta: '7 días antes' },
];

export interface VacunacionScreenProps {
  onSeleccionarVacuna?: (vacuna: VacunaConRegistro) => void;
  onRegistrarVacuna?: (vacuna: VacunaConRegistro) => void;
  onVerDetalle?: (vacuna: VacunaConRegistro) => void;
  onCambiarInfante?: () => void;
}

export function VacunacionScreen({
  onSeleccionarVacuna,
  onRegistrarVacuna,
  onVerDetalle,
  onCambiarInfante,
}: VacunacionScreenProps) {
  const { colors } = useAdsTheme();
  const {
    infanteActivo,
    esquemaCompleto,
    dosisFiltradas,
    avance,
    etapaSeleccionada,
    estadoSeleccionado,
    setEtapaSeleccionada,
    setEstadoSeleccionado,
    limpiarFiltros,
    cargando,
    error,
    recargar,
    recordatorio,
    recordatorioCargando,
    errorRecordatorio,
    alternarRecordatorio,
    cambiarAnticipacionRecordatorio,
  } = useVacunacionViewModel();

  useOnScreenFocus(() => {
    void recargar();
  });

  if (!infanteActivo) {
    return (
      <View style={[sharedStyles.root, { backgroundColor: colors.background }]}>
        <AdsHeader title="Vacunación" subtitle="Sin expediente activo" />
        <ScrollView contentContainerStyle={sharedStyles.scrollContent}>
          <AdsCard style={styles.emptyCard}>
            <AdsIcon name="syringe" size={32} color={colors.peachInk} />
            <Text style={[AdsTypography.section, { color: colors.ink, textAlign: 'center' }]}>
              Selecciona o crea un perfil infantil
            </Text>
            <Text style={[AdsTypography.body, { color: colors.muted, textAlign: 'center' }]}>
              El esquema nacional de vacunación se administra de forma independiente para cada infante.
            </Text>
            {onCambiarInfante ? (
              <AdsButton title="Ir a perfiles" onPress={onCambiarInfante} />
            ) : null}
          </AdsCard>
        </ScrollView>
      </View>
    );
  }

  const manejarPresionDosis = (item: VacunaConRegistro) => {
    if (onVerDetalle) {
      onVerDetalle(item);
      return;
    }
    if (onSeleccionarVacuna) {
      onSeleccionarVacuna(item);
      return;
    }
    if (item.estado === 'Pendiente') {
      onRegistrarVacuna?.(item);
    }
  };

  return (
    <View style={[sharedStyles.root, { backgroundColor: colors.background }]}>
      <AdsHeader
        title="Vacunación"
        subtitle={`Esquema de ${infanteActivo.nombreCompleto}`}
        actionLabel={onCambiarInfante ? 'Cambiar infante' : undefined}
        onActionPress={onCambiarInfante}
      />

      <ScrollView
        contentContainerStyle={sharedStyles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {error ? (
          <AdsNotice variant="peach" icon="alert" title="No se pudo cargar el esquema" body={error}>
            <AdsButton
              title="Reintentar"
              variant="secondary"
              onPress={() => void recargar()}
              style={styles.retryBtn}
            />
          </AdsNotice>
        ) : null}

        {/* Tarjeta de avance con barra peachInk */}
        <AdsCard style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <View style={styles.progressTitleWrap}>
              <Text style={[AdsTypography.section, { color: colors.ink }]}>
                Avance del esquema
              </Text>
              <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                {avance.pendientes === 0
                  ? 'Esquema completo registrado'
                  : `${avance.pendientes} dosis pendientes`}
              </Text>
            </View>
            <View style={[styles.percentPill, { backgroundColor: colors.peach }]}>
              <Text style={[AdsTypography.label, { color: colors.peachInk }]}>
                {avance.porcentaje}%
              </Text>
            </View>
          </View>

          <AdsProgressBar
            current={avance.completados}
            total={avance.total}
            tone="vacunas"
            label="Dosis aplicadas"
            valueLabel={`${avance.completados} de ${avance.total}`}
            testID="vacunacion-progress-bar"
          />
        </AdsCard>

        {/* Recordatorio local de próxima vacuna */}
        <AdsCard style={styles.reminderCard} testID="vacuna-recordatorio-card">
          <View style={styles.reminderHeader}>
            <View style={[styles.reminderIconWrap, { backgroundColor: colors.soft }]}>
              <AdsIcon name="calendar" size={18} color={colors.primary} />
            </View>
            <View style={styles.progressTitleWrap}>
              <Text style={[AdsTypography.section, { color: colors.ink }]}>
                Recordatorio de próxima vacuna
              </Text>
              <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                {recordatorio?.proximaVacuna
                  ? `${recordatorio.proximaVacuna.vacuna.nombreVacuna} (Dosis ${recordatorio.proximaVacuna.vacuna.numeroDosis}) · Sugerida: ${formatearFechaClinica(recordatorio.proximaVacuna.fechaObjetivoIso)}`
                  : 'No hay dosis pendientes por programar'}
              </Text>
            </View>
            <Switch
              value={Boolean(recordatorio?.habilitado)}
              onValueChange={(valor) => void alternarRecordatorio(valor)}
              disabled={recordatorioCargando || !recordatorio?.proximaVacuna}
              trackColor={{ false: colors.border, true: colors.soft }}
              thumbColor={recordatorio?.habilitado ? colors.primary : colors.muted}
              accessibilityLabel="Activar recordatorio local de próxima vacuna"
              testID="vacuna-recordatorio-switch"
            />
          </View>

          {recordatorio?.habilitado && recordatorio.proximaVacuna ? (
            <View style={styles.reminderOptionsWrap}>
              <View style={styles.reminderChipRow}>
                {OPCIONES_ANTICIPACION.map((opc) => (
                  <AdsChip
                    key={opc.dias}
                    label={opc.etiqueta}
                    selected={recordatorio.diasAntes === opc.dias}
                    onPress={() => void cambiarAnticipacionRecordatorio(opc.dias)}
                    testID={`vacuna-recordatorio-dias-${opc.dias}`}
                  />
                ))}
              </View>
              {recordatorio.fechaProgramadaIso ? (
                <Text style={[AdsTypography.caption, { color: colors.primary }]}>
                  Aviso programado para el {formatearFechaClinica(recordatorio.fechaProgramadaIso)} a las 09:00 h
                </Text>
              ) : null}
            </View>
          ) : null}

          {errorRecordatorio ? (
            <Text style={[AdsTypography.caption, { color: colors.danger }]}>
              {errorRecordatorio}
            </Text>
          ) : null}
        </AdsCard>

        {/* Chips de etapa */}
        <View style={styles.filterBlock}>
          <Text style={[AdsTypography.label, { color: colors.muted }]}>ETAPA DEL ESQUEMA</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {OPCIONES_ETAPA_VACUNA.map((etapa) => (
              <AdsChip
                key={etapa}
                label={etapa}
                selected={etapaSeleccionada === etapa}
                onPress={() => setEtapaSeleccionada(etapa)}
                testID={`vacuna-etapa-${etapa}`}
              />
            ))}
          </ScrollView>
        </View>

        {/* Chips de estado */}
        <View style={styles.filterBlock}>
          <Text style={[AdsTypography.label, { color: colors.muted }]}>ESTADO DE DOSIS</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {OPCIONES_ESTADO_VACUNA.map((estado) => (
              <AdsChip
                key={estado}
                label={estado}
                selected={estadoSeleccionado === estado}
                onPress={() => setEstadoSeleccionado(estado)}
                testID={`vacuna-estado-${estado}`}
              />
            ))}
          </ScrollView>
        </View>

        {/* Lista de dosis */}
        {cargando && dosisFiltradas.length === 0 ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[AdsTypography.body, { color: colors.muted }]}>
              Cargando dosis del esquema...
            </Text>
          </View>
        ) : dosisFiltradas.length === 0 ? (
          <AdsCard style={styles.emptyCard}>
            <AdsIcon name="syringe" size={28} color={colors.muted} />
            <Text style={[AdsTypography.section, { color: colors.ink, textAlign: 'center' }]}>
              Sin dosis en este filtro
            </Text>
            <Text style={[AdsTypography.body, { color: colors.muted, textAlign: 'center' }]}>
              Prueba seleccionando otra etapa o cambiando el filtro de estado.
            </Text>
            <AdsButton
              title="Restablecer filtros"
              variant="secondary"
              onPress={limpiarFiltros}
              testID="vacuna-restablecer-filtros-btn"
            />
          </AdsCard>
        ) : (
          <View style={styles.listGroup}>
            {dosisFiltradas.map((item) => {
              const aplicada = item.estado === 'Aplicada';
              const restricciones = !aplicada
                ? vacunacionViewModel.obtenerRestriccionesOrdenDosis(item, esquemaCompleto)
                : null;
              const bloqueadaPorDosisPrevia = Boolean(
                restricciones?.bloqueadoPorDosisPreviaPendiente
              );
              return (
                <AdsCard
                  key={item.idRegistroVacuna}
                  onPress={() => manejarPresionDosis(item)}
                  accessibilityLabel={`${item.nombreVacuna} dosis ${item.numeroDosis}, ${item.estado}`}
                  testID={`vacuna-item-${item.idRegistroVacuna}`}
                  style={styles.doseCard}
                >
                  <View style={sharedStyles.headerRow}>
                    <View
                      style={[
                        sharedStyles.iconBubble,
                        { backgroundColor: aplicada ? colors.mint : colors.peach },
                      ]}
                    >
                      <AdsIcon
                        name="syringe"
                        size={19}
                        color={aplicada ? colors.ink : colors.peachInk}
                      />
                    </View>

                    <View style={sharedStyles.titleWrap}>
                      <Text style={[AdsTypography.section, { color: colors.ink }]}>
                        {item.nombreVacuna}
                      </Text>
                      <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                        Dosis {item.numeroDosis} · {formatearEdadRecomendada(item.edadRecomendadaMeses)} ({item.etapaEtiqueta})
                      </Text>
                    </View>

                    <VacunaEstadoBadge estado={item.estado} />
                  </View>

                  {item.descripcion ? (
                    <Text
                      style={[AdsTypography.body, { color: colors.muted, fontSize: 13 }]}
                      numberOfLines={2}
                    >
                      {item.descripcion}
                    </Text>
                  ) : null}

                  <View style={[styles.doseFooter, { borderTopColor: colors.border }]}>
                    <Text style={[AdsTypography.caption, { color: colors.muted, flex: 1 }]}>
                      {aplicada
                        ? `Aplicada el ${formatearFechaClinica(item.fechaAplicacion)}${item.lote ? ` · Lote ${item.lote}` : ''}`
                        : bloqueadaPorDosisPrevia && restricciones?.dosisPreviaPendienteNumero
                        ? `Requiere completar Dosis ${restricciones.dosisPreviaPendienteNumero} primero`
                        : 'Aún no registrada'}
                    </Text>

                    {!aplicada && onRegistrarVacuna && !bloqueadaPorDosisPrevia ? (
                      <TouchableOpacity
                        onPress={(e) => {
                          e.stopPropagation?.();
                          onRegistrarVacuna(item);
                        }}
                        accessibilityRole="button"
                        style={[styles.quickRegisterPill, { backgroundColor: colors.soft }]}
                      >
                        <Text style={[AdsTypography.label, { color: colors.primary }]}>
                          Registrar
                        </Text>
                      </TouchableOpacity>
                    ) : !aplicada && bloqueadaPorDosisPrevia ? (
                      <View
                        style={[
                          styles.quickRegisterPill,
                          { backgroundColor: colors.soft },
                        ]}
                      >
                        <Text style={[AdsTypography.label, { color: colors.muted }]}>
                          Requiere Dosis {restricciones?.dosisPreviaPendienteNumero}
                        </Text>
                      </View>
                    ) : (
                      <AdsIcon name="right" size={18} color={colors.muted} />
                    )}
                  </View>
                </AdsCard>
              );
            })}
          </View>
        )}

        <AdsNotice
          variant="soft"
          icon="info"
          title="Referencia preventiva"
          body="El catálogo sigue el Esquema Nacional de Vacunación de México (0 a 5 años) como apoyo organizativo."
        />
      </ScrollView>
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
  reminderCard: {
    gap: AdsSpacing.sm,
  },
  reminderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.sm,
  },
  reminderIconWrap: {
    width: 36,
    height: 36,
    borderRadius: AdsRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderOptionsWrap: {
    gap: AdsSpacing.xs + 2,
    paddingTop: AdsSpacing.xs,
  },
  reminderChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: AdsSpacing.xs + 2,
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
  doseCard: {
    gap: AdsSpacing.sm,
  },
  doseFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: AdsSpacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: AdsSpacing.sm,
  },
  quickRegisterPill: {
    minHeight: AdsTouchTarget.minIOS,
    paddingHorizontal: AdsSpacing.lg,
    paddingVertical: AdsSpacing.sm,
    borderRadius: AdsRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
