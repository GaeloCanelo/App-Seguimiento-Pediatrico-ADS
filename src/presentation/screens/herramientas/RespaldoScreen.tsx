/**
 * Pantalla 23 · Menú de Respaldo y restauración cifrado (CU-07 / RF-06).
 */

import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AdsHeader, AdsMenuRow, AdsNotice } from '../../components';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsSpacing, AdsTypography } from '../../theme/tokens';

export interface RespaldoScreenProps {
  onBack?: () => void;
  onCrearRespaldo?: () => void;
  onRestaurarRespaldo?: () => void;
}

export function RespaldoScreen({
  onBack,
  onCrearRespaldo,
  onRestaurarRespaldo,
}: RespaldoScreenProps) {
  const { colors } = useAdsTheme();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdsHeader
        title="Respaldo y restauración"
        subtitle="Copias cifradas con AES-256-GCM (.adsdb)"
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <AdsNotice
          variant="mint"
          icon="lock"
          title="Respaldos portables y cifrados"
          body="Tu respaldo incluye cuidadores, infantes, mediciones, catálogos y seguimientos cifrados con PBKDF2-SHA256 + AES-256-GCM mediante una contraseña que solo tú conoces."
        />

        <View style={styles.section}>
          <Text style={[AdsTypography.label, { color: colors.muted }]}>
            OPERACIONES DISPONIBLES
          </Text>

          <View style={styles.menuList}>
            <AdsMenuRow
              icon="upload"
              title="Crear respaldo cifrado"
              subtitle="Exporta las 7 tablas locales a un archivo .adsdb protegido"
              onPress={() => onCrearRespaldo?.()}
              testID="respaldo-menu-crear"
            />

            <AdsMenuRow
              icon="download"
              title="Restaurar desde respaldo"
              subtitle="Selecciona un archivo .adsdb o .db y reemplaza tus datos tras validarlo"
              onPress={() => onRestaurarRespaldo?.()}
              testID="respaldo-menu-restaurar"
            />
          </View>
        </View>

        <AdsNotice
          variant="soft"
          icon="info"
          title="Validación e integridad ACID"
          body="Antes de sobrescribir información, la aplicación verifica la contraseña, la integridad criptográfica y la estructura exacta de las 7 tablas dentro de una transacción con rollback automático."
        />
      </ScrollView>
    </View>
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
  section: {
    gap: AdsSpacing.sm,
  },
  menuList: {
    gap: AdsSpacing.md,
  },
});
