import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { HitoConRegistro } from '../../../domain/services/HitoService';
import { hoyIso, LIMITES_TEXTO } from '../../../domain/services/ValidacionService';
import {
  AdsCard,
  AdsDatePickerField,
  AdsField,
  AdsIcon,
  AdsNotice,
} from '../../components';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTypography } from '../../theme/tokens';

export function HitoEstadoBadge({ estado }: { estado: HitoConRegistro['estado'] }) {
  const { colors } = useAdsTheme();
  const alcanzado = estado === 'Alcanzado';

  return (
    <View
      style={[
        hitoSharedStyles.badge,
        {
          backgroundColor: alcanzado ? colors.mint : colors.lavender,
        },
      ]}
    >
      <AdsIcon
        name={alcanzado ? 'check' : 'star'}
        size={13}
        color={alcanzado ? colors.ink : colors.lavenderInk}
      />
      <Text
        style={[
          AdsTypography.caption,
          hitoSharedStyles.badgeText,
          { color: alcanzado ? colors.ink : colors.lavenderInk },
        ]}
      >
        {alcanzado ? 'Alcanzado' : 'Pendiente'}
      </Text>
    </View>
  );
}

export function HitoResumenCard({ hito }: { hito: HitoConRegistro }) {
  const { colors } = useAdsTheme();

  return (
    <AdsCard style={hitoSharedStyles.summaryCard}>
      <View style={hitoSharedStyles.headerRow}>
        <View style={[hitoSharedStyles.iconBubble, { backgroundColor: colors.lavender }]}>
          <AdsIcon name="star" size={20} color={colors.lavenderInk} />
        </View>
        <View style={hitoSharedStyles.titleWrap}>
          <Text style={[AdsTypography.label, { color: colors.lavenderInk }]}>
            {hito.categoria}
          </Text>
          <Text style={[AdsTypography.caption, { color: colors.muted }]}>
            Etapa EDI · {hito.rangoEdadEtapa}
          </Text>
        </View>
        <HitoEstadoBadge estado={hito.estado} />
      </View>

      <Text style={[AdsTypography.body, { color: colors.ink, fontWeight: '500' }]}>
        {hito.descripcionHabilidad}
      </Text>
    </AdsCard>
  );
}

export interface HitoFormFieldsProps {
  fechaConsecucion: string;
  onChangeFecha: (iso: string) => void;
  observaciones: string;
  onChangeObservaciones: (texto: string) => void;
  fechaNacimientoInfante?: string;
  errorFecha?: string | null;
  errorGeneral?: string | null;
  disabled?: boolean;
}

export function HitoFormFields({
  fechaConsecucion,
  onChangeFecha,
  observaciones,
  onChangeObservaciones,
  fechaNacimientoInfante,
  errorFecha,
  errorGeneral,
  disabled = false,
}: HitoFormFieldsProps) {
  return (
    <>
      {errorGeneral ? (
        <AdsNotice variant="peach" icon="alert" title="Revisa la información" body={errorGeneral} />
      ) : null}

      <AdsCard style={hitoSharedStyles.formCard}>
        <AdsDatePickerField
          label="Fecha en que se observó el hito"
          value={fechaConsecucion}
          onChange={onChangeFecha}
          required
          minDate={fechaNacimientoInfante}
          maxDate={hoyIso()}
          disabled={disabled}
          error={errorFecha}
          testID="hito-fecha-input"
        />

        <AdsField
          label="Notas u observaciones (opcional)"
          value={observaciones}
          onChangeText={onChangeObservaciones}
          placeholder="Contexto en que logró la habilidad o comentarios para consulta"
          multiline
          maxLength={LIMITES_TEXTO.observaciones}
          editable={!disabled}
          testID="hito-observaciones-input"
        />
      </AdsCard>
    </>
  );
}

export const hitoSharedStyles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    padding: AdsSpacing.xl,
    gap: AdsSpacing.lg,
    paddingBottom: AdsSpacing.xxl * 2,
  },
  summaryCard: {
    gap: AdsSpacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.md,
  },
  iconBubble: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
    gap: 2,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: AdsSpacing.sm + 2,
    paddingVertical: AdsSpacing.xs,
    borderRadius: AdsRadius.pill,
  },
  badgeText: {
    fontWeight: '700',
  },
  formCard: {
    gap: AdsSpacing.md,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: AdsSpacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
});
