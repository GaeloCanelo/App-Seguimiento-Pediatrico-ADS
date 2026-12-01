/**
 * Pantalla 20 · Más herramientas y ajustes locales.
 * Centraliza el acceso a Perfil del infante, Reporte PDF (CU-06),
 * Respaldo y restauración cifrado (CU-07) y Apariencia (Claro/Oscuro).
 */

import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  AdsHeader,
  AdsMenuRow,
  AdsNotice,
  AdsProfileCard,
} from '../../components';
import { LEYENDA_DESLINDE_MEDICO } from '../../../domain/services/ReporteService';
import { useActiveInfant } from '../../context/ActiveInfantContext';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsSpacing, AdsTypography } from '../../theme/tokens';
import { obtenerIniciales } from '../../viewmodels/PerfilViewModel';

export interface MasScreenProps {
  onOpenPerfil?: () => void;
  onOpenReportePdf?: () => void;
  onOpenRespaldo?: () => void;
  onOpenApariencia?: () => void;
}

const ETIQUETA_TEMA = {
  system: 'Según el sistema',
  light: 'Claro',
  dark: 'Oscuro',
} as const;

export function MasScreen({
  onOpenPerfil,
  onOpenReportePdf,
  onOpenRespaldo,
  onOpenApariencia,
}: MasScreenProps) {
  const { colors, mode } = useAdsTheme();
  const { resumenActivo } = useActiveInfant();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdsHeader
        title="Más herramientas"
        subtitle="Expediente, reportes, respaldos y apariencia"
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {resumenActivo ? (
          <AdsProfileCard
            name={resumenActivo.infante.nombreCompleto}
            ageLabel={`${resumenActivo.edad.etiqueta} · ${resumenActivo.infante.sexo}`}
            progressText={`Cuidador: ${resumenActivo.cuidador.nombreCompleto} (${resumenActivo.cuidador.parentesco})`}
            avatarText={obtenerIniciales(resumenActivo.infante.nombreCompleto)}
            badgeLabel="Activo"
            active
            onPress={onOpenPerfil}
          />
        ) : (
          <AdsNotice
            variant="soft"
            icon="user"
            title="Sin perfil activo"
            body="Crea o selecciona un perfil de infante para habilitar la exportación de reportes."
          />
        )}

        <View style={styles.section}>
          <Text style={[AdsTypography.label, { color: colors.muted }]}>
            HERRAMIENTAS DEL EXPEDIENTE
          </Text>

          <View style={styles.menuList}>
            <AdsMenuRow
              icon="user"
              title="Perfil del infante"
              subtitle={
                resumenActivo
                  ? `Consultar o editar expediente de ${resumenActivo.infante.nombreCompleto}`
                  : 'Gestionar perfiles de cuidador e infante'
              }
              onPress={() => onOpenPerfil?.()}
              testID="mas-menu-perfil"
            />

            <AdsMenuRow
              icon="file"
              title="Reporte PDF"
              subtitle="Exportar historial completo o por rango de fechas"
              onPress={() => onOpenReportePdf?.()}
              testID="mas-menu-reporte-pdf"
            />

            <AdsMenuRow
              icon="database"
              title="Respaldo y restauración"
              subtitle="Copia cifrada (.adsdb) protegida con contraseña"
              onPress={() => onOpenRespaldo?.()}
              testID="mas-menu-respaldo"
            />

            <AdsMenuRow
              icon={mode === 'dark' ? 'moon' : mode === 'light' ? 'sun' : 'settings'}
              title="Apariencia"
              subtitle={`Tema actual: ${ETIQUETA_TEMA[mode]}`}
              onPress={() => onOpenApariencia?.()}
              testID="mas-menu-apariencia"
            />
          </View>
        </View>

        <AdsNotice
          variant="mint"
          icon="lock"
          title="Privacidad 100 % local"
          body="Toda la información clínica se almacena cifrada en este dispositivo con AES-256 y no se transmite a servidores externos."
        />

        <AdsNotice
          variant="amber"
          icon="info"
          title="Deslinde médico"
          body={LEYENDA_DESLINDE_MEDICO}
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
