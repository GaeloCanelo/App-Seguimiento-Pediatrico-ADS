/**
 * Pantallas 21 / 21b · Generar reporte PDF (CU-06 / RF-05).
 * Permite elegir Todo el historial o Rango de fechas (inicio <= fin <= hoy),
 * muestra el resumen de contenido clínico, gestiona el estado vacío E06,
 * e incluye interruptor opcional para proteger el reporte con contraseña (.adspdf).
 */

import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  AdsButton,
  AdsCard,
  AdsChip,
  AdsDatePickerField,
  AdsField,
  AdsHeader,
  AdsNotice,
} from '../../components';
import {
  ADVERTENCIA_PDF_SIN_CONTRASENA,
  LEYENDA_DESLINDE_MEDICO,
  ResultadoGeneracionReporte,
} from '../../../domain/services/ReporteService';
import { hoyIso, LIMITES_TEXTO } from '../../../domain/services/ValidacionService';
import { useOnScreenFocus } from '../../hooks/useOnScreenFocus';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTypography } from '../../theme/tokens';
import { useReporteViewModel } from '../../viewmodels/ReporteViewModel';

export interface ReportePdfScreenProps {
  onBack?: () => void;
  onGenerado?: (resultado: ResultadoGeneracionReporte) => void;
}

export function ReportePdfScreen({ onBack, onGenerado }: ReportePdfScreenProps) {
  const { colors, resolvedTheme } = useAdsTheme();
  const vm = useReporteViewModel();
  const hoy = hoyIso();

  useOnScreenFocus(() => {
    void vm.refrescarResumen();
  });

  const handleGenerar = async () => {
    const generado = await vm.generarReporte();
    if (generado) {
      vm.setContrasena('');
      vm.setConfirmacionContrasena('');
      onGenerado?.(generado);
    }
  };

  const puedeGenerar =
    vm.hayInfanteActivo &&
    !vm.cargandoResumen &&
    !vm.generando &&
    !vm.errorRango &&
    Boolean(vm.resumen?.tieneDatosSuficientes);

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <AdsHeader
        title="Reporte PDF"
        subtitle={
          vm.hayInfanteActivo
            ? `Expediente de ${vm.infanteActivoNombre}`
            : 'Sin perfil activo seleccionado'
        }
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {!vm.hayInfanteActivo ? (
          <AdsNotice
            variant="peach"
            icon="user"
            title="No hay un infante activo"
            body="Crea o selecciona un perfil en Inicio para poder recopilar mediciones, vacunas e hitos en un reporte."
          >
            {onBack ? (
              <AdsButton
                title="Volver"
                variant="secondary"
                onPress={onBack}
                style={styles.emptyBackBtn}
              />
            ) : null}
          </AdsNotice>
        ) : (
          <>
            {/* Selector de período (21 / 21b) */}
            <AdsCard style={styles.card}>
              <Text style={[AdsTypography.section, { color: colors.ink }]}>
                Período del historial
              </Text>
              <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                Elige si deseas incluir todo el seguimiento o acotar por fechas.
              </Text>

              <View style={styles.chipRow}>
                <AdsChip
                  label="Todo el historial"
                  selected={vm.modoRango === 'todo'}
                  onPress={() => vm.setModoRango('todo')}
                  style={styles.chipFlex}
                  testID="reporte-modo-todo"
                />
                <AdsChip
                  label="Rango de fechas"
                  icon="calendar"
                  selected={vm.modoRango === 'rango'}
                  onPress={() => vm.setModoRango('rango')}
                  style={styles.chipFlex}
                  testID="reporte-modo-rango"
                />
              </View>

              {vm.modoRango === 'rango' ? (
                <View style={styles.dateRangeBox}>
                  <AdsDatePickerField
                    label="Fecha de inicio"
                    required
                    value={vm.fechaInicio}
                    onChange={vm.setFechaInicio}
                    minDate={vm.fechaNacimientoInfante}
                    maxDate={hoy}
                    testID="reporte-fecha-inicio"
                  />
                  <AdsDatePickerField
                    label="Fecha de fin"
                    required
                    value={vm.fechaFin}
                    onChange={vm.setFechaFin}
                    minDate={vm.fechaInicio || vm.fechaNacimientoInfante}
                    maxDate={hoy}
                    error={vm.errorRango}
                    testID="reporte-fecha-fin"
                  />
                </View>
              ) : null}
            </AdsCard>

            {/* Resumen de contenido / Estado vacío E06 */}
            <AdsCard style={styles.card}>
              <Text style={[AdsTypography.section, { color: colors.ink }]}>
                Contenido a incluir
              </Text>

              {vm.cargandoResumen ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={[AdsTypography.body, { color: colors.muted }]}>
                    Recopilando registros del período...
                  </Text>
                </View>
              ) : vm.resumen ? (
                <>
                  <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                    {vm.resumen.rangoEtiqueta} · Se genera siempre en apariencia clara con tablas y
                    gráficas de evolución.
                  </Text>

                  <View style={styles.kpiRow}>
                    <View
                      style={[
                        styles.kpiBox,
                        { backgroundColor: colors.soft, borderColor: colors.border },
                      ]}
                    >
                      <Text style={[AdsTypography.title, { color: colors.primary }]}>
                        {vm.resumen.mediciones}
                      </Text>
                      <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                        Mediciones
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.kpiBox,
                        { backgroundColor: colors.soft, borderColor: colors.border },
                      ]}
                    >
                      <Text style={[AdsTypography.title, { color: colors.primary }]}>
                        {vm.resumen.vacunasAplicadas}
                      </Text>
                      <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                        Vacunas aplic.
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.kpiBox,
                        { backgroundColor: colors.soft, borderColor: colors.border },
                      ]}
                    >
                      <Text style={[AdsTypography.title, { color: colors.primary }]}>
                        {vm.resumen.hitosAlcanzados}
                      </Text>
                      <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                        Hitos logrados
                      </Text>
                    </View>
                  </View>

                  {!vm.resumen.tieneDatosSuficientes ? (
                    <AdsNotice
                      variant="peach"
                      icon="info"
                      title="Sin registros para generar el reporte (E06)"
                      body="Aún no hay mediciones, vacunas aplicadas ni hitos alcanzados en el período seleccionado. Captura al menos un registro o amplía el rango de fechas."
                      testID="reporte-estado-vacio-e06"
                    />
                  ) : null}
                </>
              ) : null}
            </AdsCard>

            {/* Interruptor opcional de protección con contraseña */}
            <AdsCard style={styles.card}>
              <View style={styles.switchRow}>
                <View style={styles.switchTextWrap}>
                  <Text style={[AdsTypography.section, { color: colors.ink }]}>
                    Proteger con contraseña
                  </Text>
                  <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                    Opcional · Envuelve el documento en un paquete cifrado (.adspdf) con AES-256.
                  </Text>
                </View>
                <Switch
                  value={vm.protegerConContrasena}
                  onValueChange={vm.setProtegerConContrasena}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor={
                    resolvedTheme === 'dark' && vm.protegerConContrasena
                      ? colors.background
                      : colors.white
                  }
                  accessibilityLabel="Proteger reporte con contraseña"
                  testID="reporte-switch-password"
                />
              </View>

              {vm.protegerConContrasena ? (
                <View style={styles.passwordFields}>
                  <AdsField
                    label="Contraseña del reporte"
                    required
                    secureTextEntry
                    leftIcon="lock"
                    placeholder="Mín. 8 caracteres (letra y número)"
                    maxLength={LIMITES_TEXTO.contrasena}
                    value={vm.contrasena}
                    onChangeText={vm.setContrasena}
                    error={vm.errorContrasena}
                    helperText="Mínimo 8 caracteres incluyendo al menos una letra y un número."
                    testID="reporte-password-input"
                  />
                  <AdsField
                    label="Confirmar contraseña"
                    required
                    secureTextEntry
                    leftIcon="lock"
                    placeholder="Repite la contraseña"
                    maxLength={LIMITES_TEXTO.contrasena}
                    value={vm.confirmacionContrasena}
                    onChangeText={vm.setConfirmacionContrasena}
                    error={vm.errorConfirmacion}
                    testID="reporte-password-confirm"
                  />
                  <AdsNotice
                    variant="mint"
                    icon="lock"
                    title="Exportación cifrada (.adspdf)"
                    body="El archivo protegido solo podrá desbloquearse con la contraseña definida mediante AES-256-GCM."
                  />
                </View>
              ) : (
                <AdsNotice
                  variant="amber"
                  icon="alert"
                  title="Advertencia de datos sensibles"
                  body={ADVERTENCIA_PDF_SIN_CONTRASENA}
                />
              )}
            </AdsCard>

            <AdsNotice
              variant="soft"
              icon="info"
              title="Deslinde médico obligatorio"
              body={LEYENDA_DESLINDE_MEDICO}
            />

            {vm.errorRango ? (
              <AdsNotice
                variant="peach"
                icon="alert"
                title="Rango de fechas inválido"
                body={vm.errorRango}
              />
            ) : null}

            {vm.errorGlobal ? (
              <AdsNotice
                variant="peach"
                icon="alert"
                title="No se pudo generar el reporte"
                body={vm.errorGlobal}
              />
            ) : null}

            <AdsButton
              title={
                vm.protegerConContrasena
                  ? 'Generar reporte cifrado (.adspdf)'
                  : 'Generar reporte PDF'
              }
              leftIcon={vm.protegerConContrasena ? 'lock' : 'file'}
              loading={vm.generando}
              disabled={!puedeGenerar}
              onPress={handleGenerar}
              testID="reporte-btn-generar"
            />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    padding: AdsSpacing.xl,
    gap: AdsSpacing.lg,
    paddingBottom: AdsSpacing.xxl,
  },
  card: {
    gap: AdsSpacing.md,
  },
  chipRow: {
    flexDirection: 'row',
    gap: AdsSpacing.sm,
  },
  chipFlex: {
    flex: 1,
  },
  dateRangeBox: {
    gap: AdsSpacing.md,
    paddingTop: AdsSpacing.xs,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.sm,
    paddingVertical: AdsSpacing.sm,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: AdsSpacing.sm,
  },
  kpiBox: {
    flex: 1,
    borderRadius: AdsRadius.md,
    borderWidth: 1,
    paddingVertical: AdsSpacing.md,
    paddingHorizontal: AdsSpacing.sm,
    alignItems: 'center',
    gap: 2,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.md,
  },
  switchTextWrap: {
    flex: 1,
    gap: 2,
  },
  passwordFields: {
    gap: AdsSpacing.md,
    paddingTop: AdsSpacing.xs,
  },
  emptyBackBtn: {
    marginTop: AdsSpacing.sm,
    alignSelf: 'flex-start',
  },
});
