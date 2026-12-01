/**
 * Pantalla 05 · Consultar perfil del infante y cuidador (CU-01 / RF-01).
 */

import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AdsHeader } from '../../components/AdsHeader';
import { AdsIcon } from '../../components/AdsIcon';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTypography } from '../../theme/tokens';
import {
  formatearFechaLegible,
  obtenerIniciales,
  usePerfilViewModel,
} from '../../viewmodels/PerfilViewModel';
import { perfilSharedStyles, useSolidContrastColor } from './perfilFormHelpers';

export interface ConsultarPerfilScreenProps {
  idInfante?: number;
  onBack?: () => void;
  onEditar?: (idInfante: number) => void;
  onCambiarInfante?: () => void;
}

function FilaDetalle({ label, valor }: { label: string; valor: string }) {
  const { colors } = useAdsTheme();
  return (
    <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
      <Text style={[AdsTypography.caption, { color: colors.muted }]}>{label}</Text>
      <Text style={[AdsTypography.body, { color: colors.ink, fontWeight: '500' }]}>{valor}</Text>
    </View>
  );
}

export function ConsultarPerfilScreen({
  idInfante,
  onBack,
  onEditar,
  onCambiarInfante,
}: ConsultarPerfilScreenProps) {
  const { colors } = useAdsTheme();
  const solidContrastText = useSolidContrastColor();
  const { perfiles, resumenActivo } = usePerfilViewModel();

  const resumen =
    (idInfante !== undefined
      ? perfiles.find((p) => p.infante.idInfante === idInfante)
      : undefined) ?? resumenActivo;

  if (!resumen) {
    return (
      <View style={[perfilSharedStyles.root, { backgroundColor: colors.background }]}>
        <AdsHeader title="Consultar perfil" subtitle="Sin expediente seleccionado" onBack={onBack} />
        <ScrollView contentContainerStyle={perfilSharedStyles.scrollContent}>
          <View
            style={[
              perfilSharedStyles.card,
              { backgroundColor: colors.surface, borderColor: colors.border, alignItems: 'center' },
            ]}
          >
            <AdsIcon name="user" size={32} color={colors.primary} />
            <Text style={[AdsTypography.section, { color: colors.ink }]}>
              No hay perfil activo
            </Text>
            {onCambiarInfante ? (
              <TouchableOpacity
                onPress={onCambiarInfante}
                style={[perfilSharedStyles.primaryButton, { backgroundColor: colors.primary }]}
              >
                <Text style={[AdsTypography.label, { color: solidContrastText }]}>Elegir infante</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </ScrollView>
      </View>
    );
  }

  const { infante, cuidador, edad, vacunacion, hitos, ultimaMedicion } = resumen;

  return (
    <View style={[perfilSharedStyles.root, { backgroundColor: colors.background }]}>
      <AdsHeader
        title="Consultar perfil"
        subtitle="Expediente cifrado en tu dispositivo"
        onBack={onBack}
        actionLabel={onEditar ? 'Editar' : undefined}
        onActionPress={onEditar ? () => onEditar(infante.idInfante) : undefined}
      />

      <ScrollView contentContainerStyle={perfilSharedStyles.scrollContent}>
        {/* Tarjeta cabecera del infante */}
        <View
          style={[
            perfilSharedStyles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.headerRow}>
            <View style={[styles.avatar, { backgroundColor: colors.soft }]}>
              <Text style={[AdsTypography.title, { color: colors.primary }]}>
                {obtenerIniciales(infante.nombreCompleto)}
              </Text>
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[AdsTypography.title, { color: colors.ink }]}>
                {infante.nombreCompleto}
              </Text>
              <Text style={[AdsTypography.body, { color: colors.muted }]}>
                {edad.etiqueta} · {infante.sexo}
              </Text>
            </View>
          </View>

          <FilaDetalle
            label="Fecha de nacimiento"
            valor={`${formatearFechaLegible(infante.fechaNacimiento)} (${infante.fechaNacimiento})`}
          />
          <FilaDetalle
            label="Alergias conocidas"
            valor={infante.alergias || 'Ninguna registrada'}
          />
          <FilaDetalle
            label="Antecedentes médicos relevantes"
            valor={infante.antecedentesMedicos || 'Sin antecedentes registrados'}
          />
        </View>

        {/* Tarjeta del cuidador */}
        <View
          style={[
            perfilSharedStyles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[AdsTypography.section, { color: colors.ink }]}>
            Cuidador responsable
          </Text>
          <FilaDetalle label="Nombre completo" valor={cuidador.nombreCompleto} />
          <FilaDetalle label="Parentesco" valor={cuidador.parentesco} />
          <FilaDetalle
            label="Teléfono de contacto"
            valor={cuidador.telefonoContacto || 'No registrado'}
          />
        </View>

        {/* Resumen rápido del historial */}
        <View
          style={[
            perfilSharedStyles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[AdsTypography.section, { color: colors.ink }]}>
            Estado del expediente
          </Text>
          <FilaDetalle
            label="Última medición"
            valor={
              ultimaMedicion
                ? `${formatearFechaLegible(ultimaMedicion.fechaMedicion)} · ${ultimaMedicion.pesoKg} kg / ${ultimaMedicion.tallaCm} cm`
                : 'Sin mediciones registradas'
            }
          />
          <FilaDetalle
            label="Vacunación"
            valor={`${vacunacion.completados} de ${vacunacion.total} dosis aplicadas (${vacunacion.porcentaje}%)`}
          />
          <FilaDetalle
            label="Hitos del desarrollo (EDI)"
            valor={`${hitos.completados} de ${hitos.total} hitos alcanzados (${hitos.porcentaje}%)`}
          />
        </View>

        <View style={perfilSharedStyles.buttonRow}>
          {onCambiarInfante ? (
            <TouchableOpacity
              onPress={onCambiarInfante}
              accessibilityRole="button"
              style={[
                perfilSharedStyles.secondaryButton,
                { flex: 1, borderColor: colors.border, backgroundColor: colors.surface },
              ]}
            >
              <Text style={[AdsTypography.label, { color: colors.ink }]}>Cambiar infante</Text>
            </TouchableOpacity>
          ) : null}

          {onEditar ? (
            <TouchableOpacity
              onPress={() => onEditar(infante.idInfante)}
              accessibilityRole="button"
              style={[
                perfilSharedStyles.primaryButton,
                { flex: 1, backgroundColor: colors.primary },
              ]}
            >
              <AdsIcon name="edit" size={18} color={solidContrastText} />
              <Text style={[AdsTypography.label, { color: solidContrastText }]}>Editar perfil</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.md,
    marginBottom: AdsSpacing.xs,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailRow: {
    paddingVertical: AdsSpacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
});
