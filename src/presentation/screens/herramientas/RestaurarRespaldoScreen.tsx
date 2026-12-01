/**
 * Pantallas 25 / 25b · Restaurar respaldo cifrado (CU-07 / RF-06).
 * Permite elegir archivo .adsdb / .db, ingresar contraseña, validar integridad (E07),
 * confirmar con AdsDialog antes de sobrescribir y ejecutar reemplazo atómico ACID.
 */

import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  AdsButton,
  AdsCard,
  AdsDialog,
  AdsField,
  AdsHeader,
  AdsIcon,
  AdsNotice,
} from '../../components';
import { formatearTamanoArchivo } from '../../../data/files/GestorArchivos';
import { LIMITES_TEXTO } from '../../../domain/services/ValidacionService';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTypography } from '../../theme/tokens';
import { useRespaldoViewModel } from '../../viewmodels/RespaldoViewModel';

export interface RestaurarRespaldoScreenProps {
  onBack?: () => void;
  onRestaurado?: () => void;
}

export function RestaurarRespaldoScreen({
  onBack,
  onRestaurado,
}: RestaurarRespaldoScreenProps) {
  const { colors } = useAdsTheme();
  const vm = useRespaldoViewModel();

  const mensajeConfirmacion = vm.paqueteVerificado
    ? `El archivo es válido y contiene ${vm.paqueteVerificado.resumen.infantes} infante(s), ${vm.paqueteVerificado.resumen.mediciones} medición(es), ${vm.paqueteVerificado.resumen.registrosVacunacion} registro(s) de vacuna y ${vm.paqueteVerificado.resumen.registrosHito} registro(s) de hitos.\n\nAl confirmar, se reemplazarán todos los datos actuales del dispositivo.`
    : '';

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <AdsHeader
        title="Restaurar respaldo"
        subtitle="Importación cifrada con verificación ACID"
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {!vm.resultadoRestauracion ? (
          <>
            <AdsNotice
              variant="peach"
              icon="alert"
              title="Advertencia: reemplazo completo de datos"
              body="Restaurar un respaldo sobrescribirá todos los perfiles, mediciones, vacunas e hitos actuales en este dispositivo. Si ocurre algún fallo, se hará rollback automático para conservar tus datos intactos."
              testID="restaurar-advertencia-reemplazo"
            />

            {/* Paso 1: Elegir archivo (.adsdb / .db) */}
            <AdsCard style={styles.card}>
              <Text style={[AdsTypography.section, { color: colors.ink }]}>
                1. Archivo de respaldo (.adsdb / .db)
              </Text>

              {vm.archivoSeleccionado ? (
                <View
                  style={[
                    styles.selectedFileBox,
                    { backgroundColor: colors.soft, borderColor: colors.primary },
                  ]}
                  testID="restaurar-archivo-elegido"
                >
                  <View style={[styles.fileIconTile, { backgroundColor: colors.surface }]}>
                    <AdsIcon name="file" size={20} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[AdsTypography.label, { color: colors.ink }]} numberOfLines={2}>
                      {vm.archivoSeleccionado.nombre}
                    </Text>
                    <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                      {vm.archivoSeleccionado.tamanoBytes !== null
                        ? formatearTamanoArchivo(vm.archivoSeleccionado.tamanoBytes)
                        : 'Archivo listo para validar'}
                    </Text>
                  </View>
                </View>
              ) : (
                <Text style={[AdsTypography.body, { color: colors.muted }]}>
                  Ningún archivo seleccionado todavía.
                </Text>
              )}

              {vm.errorArchivo ? (
                <Text accessibilityRole="alert" style={[AdsTypography.caption, { color: colors.danger }]}>
                  {vm.errorArchivo}
                </Text>
              ) : null}

              <AdsButton
                title={vm.archivoSeleccionado ? 'Cambiar archivo' : 'Elegir archivo de respaldo'}
                variant="secondary"
                leftIcon="upload"
                disabled={vm.validandoArchivo || vm.restaurando}
                onPress={vm.elegirArchivo}
                testID="restaurar-btn-elegir-archivo"
              />
            </AdsCard>

            {/* Paso 2: Contraseña */}
            <AdsCard style={styles.card}>
              <Text style={[AdsTypography.section, { color: colors.ink }]}>
                2. Contraseña del respaldo
              </Text>

              <AdsField
                label="Contraseña"
                required
                secureTextEntry
                leftIcon="lock"
                placeholder="Ingresa la contraseña del archivo"
                maxLength={LIMITES_TEXTO.contrasena}
                value={vm.contrasenaRestaurar}
                onChangeText={vm.setContrasenaRestaurar}
                error={vm.errorContrasenaRestaurar}
                editable={!vm.validandoArchivo && !vm.restaurando}
                testID="restaurar-password"
              />
            </AdsCard>

            {/* Manejo de archivo inválido / dañado / contraseña incorrecta (E07) */}
            {vm.errorRestauracion ? (
              <AdsNotice
                variant="peach"
                icon="alert"
                title="Archivo inválido o contraseña incorrecta (E07)"
                body={vm.errorRestauracion}
                testID="restaurar-error-e07"
              />
            ) : null}

            <AdsButton
              title="Validar y restaurar respaldo"
              variant="danger"
              leftIcon="download"
              loading={vm.validandoArchivo || vm.restaurando}
              onPress={vm.validarAntesDeConfirmar}
              testID="restaurar-btn-validar"
            />
          </>
        ) : (
          <>
            <AdsNotice
              variant="mint"
              icon="check"
              title="Restauración completada"
              body="El respaldo fue verificado y aplicado correctamente dentro de una transacción ACID. Los datos ya están disponibles."
              testID="restaurar-exito"
            />

            <AdsCard style={styles.card}>
              <Text style={[AdsTypography.section, { color: colors.ink }]}>
                Resumen restaurado
              </Text>
              <View style={styles.summaryRow}>
                <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                  Cuidadores / Infantes
                </Text>
                <Text style={[AdsTypography.label, { color: colors.ink }]}>
                  {vm.resultadoRestauracion.resumen.cuidadores} /{' '}
                  {vm.resultadoRestauracion.resumen.infantes}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                  Mediciones somatométricas
                </Text>
                <Text style={[AdsTypography.label, { color: colors.ink }]}>
                  {vm.resultadoRestauracion.resumen.mediciones}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                  Vacunas / Hitos restaurados
                </Text>
                <Text style={[AdsTypography.label, { color: colors.ink }]}>
                  {vm.resultadoRestauracion.resumen.registrosVacunacion} /{' '}
                  {vm.resultadoRestauracion.resumen.registrosHito}
                </Text>
              </View>
            </AdsCard>

            <AdsButton
              title="Listo"
              onPress={onRestaurado ?? onBack}
              testID="restaurar-btn-listo"
            />
          </>
        )}
      </ScrollView>

      <AdsDialog
        visible={Boolean(vm.paqueteVerificado)}
        variant="destructive"
        title="¿Reemplazar datos actuales?"
        message={mensajeConfirmacion}
        confirmLabel="Sí, restaurar"
        cancelLabel="Cancelar"
        loading={vm.restaurando}
        onConfirm={vm.confirmarYRestaurar}
        onCancel={vm.cancelarConfirmacion}
        testID="restaurar-dialog-confirmacion"
      />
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
  selectedFileBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.md,
    borderWidth: 1.5,
    borderRadius: AdsRadius.md,
    padding: AdsSpacing.md,
  },
  fileIconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
