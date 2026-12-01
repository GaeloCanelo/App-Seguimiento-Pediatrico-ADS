/**
 * Pantalla 24 · Crear respaldo cifrado (CU-07 / RF-06).
 * Solicita contraseña (>= 8 caracteres) y confirmación, cifra las 7 tablas
 * con AES-256-GCM + PBKDF2-SHA256 en un archivo .adsdb y permite compartirlo.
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
import { LIMITES_TEXTO } from '../../../domain/services/ValidacionService';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTypography } from '../../theme/tokens';
import { useRespaldoViewModel } from '../../viewmodels/RespaldoViewModel';

export interface CrearRespaldoScreenProps {
  onBack?: () => void;
  onFinalizado?: () => void;
}

export function CrearRespaldoScreen({ onBack, onFinalizado }: CrearRespaldoScreenProps) {
  const { colors } = useAdsTheme();
  const vm = useRespaldoViewModel();

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <AdsHeader
        title="Crear respaldo"
        subtitle="Exportación cifrada AES-256 (.adsdb)"
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {!vm.resultadoExportacion ? (
          <>
            <AdsNotice
              variant="soft"
              icon="lock"
              title="Contraseña obligatoria del respaldo"
              body="La contraseña debe tener al menos 8 caracteres e incluir letras y números. Guárdala en un lugar seguro: no puede recuperarse si se olvida."
            />

            <AdsCard style={styles.card}>
              <Text style={[AdsTypography.section, { color: colors.ink }]}>
                Proteger archivo de respaldo
              </Text>

              <AdsField
                label="Contraseña del respaldo"
                required
                secureTextEntry
                leftIcon="lock"
                placeholder="Mín. 8 caracteres (letra y número)"
                maxLength={LIMITES_TEXTO.contrasena}
                value={vm.contrasenaCrear}
                onChangeText={vm.setContrasenaCrear}
                error={vm.errorContrasenaCrear}
                helperText="Mínimo 8 caracteres con al menos una letra y un número."
                editable={!vm.exportando}
                testID="crear-respaldo-password"
              />

              <AdsField
                label="Confirmar contraseña"
                required
                secureTextEntry
                leftIcon="lock"
                placeholder="Repite la contraseña"
                maxLength={LIMITES_TEXTO.contrasena}
                value={vm.confirmacionCrear}
                onChangeText={vm.setConfirmacionCrear}
                error={vm.errorConfirmacionCrear}
                editable={!vm.exportando}
                testID="crear-respaldo-confirm"
              />
            </AdsCard>

            {vm.errorExportacion ? (
              <AdsNotice
                variant="peach"
                icon="alert"
                title="Error al crear respaldo"
                body={vm.errorExportacion}
              />
            ) : null}

            <AdsButton
              title="Generar respaldo cifrado"
              leftIcon="database"
              loading={vm.exportando}
              onPress={vm.exportarRespaldo}
              testID="crear-respaldo-btn-exportar"
            />
          </>
        ) : (
          <>
            <AdsNotice
              variant="mint"
              icon="check"
              title="Respaldo cifrado creado"
              body="Todas las tablas locales se exportaron y cifraron correctamente en este dispositivo."
              testID="crear-respaldo-exito"
            />

            <AdsCard style={styles.card}>
              <View style={styles.fileRow}>
                <View style={[styles.fileIconTile, { backgroundColor: colors.soft }]}>
                  <AdsIcon name="database" size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[AdsTypography.label, { color: colors.ink }]}>
                    {vm.resultadoExportacion.nombreArchivo}
                  </Text>
                  <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                    Tamaño: {vm.resultadoExportacion.tamanoLegible}
                  </Text>
                </View>
              </View>

              <View style={[styles.summaryGrid, { borderTopColor: colors.border }]}>
                <View style={styles.summaryRow}>
                  <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                    Cuidadores / Infantes
                  </Text>
                  <Text style={[AdsTypography.label, { color: colors.ink }]}>
                    {vm.resultadoExportacion.resumen.cuidadores} /{' '}
                    {vm.resultadoExportacion.resumen.infantes}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                    Mediciones somatométricas
                  </Text>
                  <Text style={[AdsTypography.label, { color: colors.ink }]}>
                    {vm.resultadoExportacion.resumen.mediciones}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                    Registros de vacunación / hitos
                  </Text>
                  <Text style={[AdsTypography.label, { color: colors.ink }]}>
                    {vm.resultadoExportacion.resumen.registrosVacunacion} /{' '}
                    {vm.resultadoExportacion.resumen.registrosHito}
                  </Text>
                </View>
              </View>
            </AdsCard>

            {vm.errorExportacion ? (
              <AdsNotice
                variant="peach"
                icon="alert"
                title="No se pudo compartir"
                body={vm.errorExportacion}
              />
            ) : null}

            <View style={styles.actions}>
              <AdsButton
                title="Compartir / Guardar copia externa"
                leftIcon="share"
                loading={vm.compartiendo}
                onPress={vm.compartirRespaldoExportado}
                testID="crear-respaldo-btn-compartir"
              />

              <AdsButton
                title="Crear otro respaldo"
                variant="secondary"
                onPress={vm.reiniciarCrear}
              />

              {onFinalizado ? (
                <AdsButton
                  title="Volver a respaldo"
                  variant="secondary"
                  onPress={onFinalizado}
                />
              ) : null}
            </View>
          </>
        )}
      </ScrollView>

      <AdsDialog
        visible={vm.exportando}
        variant="loading"
        title="Cifrando respaldo..."
        message="Extrayendo las 7 tablas y aplicando AES-256-GCM. No cierres la aplicación."
        dismissible={false}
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
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.md,
  },
  fileIconTile: {
    width: 44,
    height: 44,
    borderRadius: AdsRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryGrid: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: AdsSpacing.md,
    gap: AdsSpacing.xs,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  actions: {
    gap: AdsSpacing.sm,
  },
});
