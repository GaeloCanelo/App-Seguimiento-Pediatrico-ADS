import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { VacunaConRegistro } from '../../../domain/services/VacunacionService';
import {
  AdsCard,
  AdsDatePickerField,
  AdsField,
  AdsIcon,
  AdsNotice,
} from '../../components';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTypography } from '../../theme/tokens';
import { hoyIso, LIMITES_TEXTO } from '../../../domain/services/ValidacionService';
import { formatearEdadRecomendada } from '../../viewmodels/VacunacionViewModel';

export function VacunaEstadoBadge({ estado }: { estado: VacunaConRegistro['estado'] }) {
  const { colors } = useAdsTheme();
  const aplicada = estado === 'Aplicada';

  return (
    <View
      style={[
        sharedStyles.badge,
        {
          backgroundColor: aplicada ? colors.mint : colors.peach,
        },
      ]}
    >
      <AdsIcon
        name={aplicada ? 'check' : 'calendar'}
        size={13}
        color={aplicada ? colors.ink : colors.peachInk}
      />
      <Text
        style={[
          AdsTypography.caption,
          sharedStyles.badgeText,
          { color: aplicada ? colors.ink : colors.peachInk },
        ]}
      >
        {aplicada ? 'Aplicada' : 'Pendiente'}
      </Text>
    </View>
  );
}

export function VacunaResumenCard({ vacuna }: { vacuna: VacunaConRegistro }) {
  const { colors } = useAdsTheme();
  const aplicada = vacuna.estado === 'Aplicada';

  return (
    <AdsCard>
      <View style={sharedStyles.headerRow}>
        <View
          style={[
            sharedStyles.iconBubble,
            { backgroundColor: aplicada ? colors.mint : colors.peach },
          ]}
        >
          <AdsIcon
            name="syringe"
            size={20}
            color={aplicada ? colors.ink : colors.peachInk}
          />
        </View>
        <View style={sharedStyles.titleWrap}>
          <Text style={[AdsTypography.section, { color: colors.ink }]}>
            {vacuna.nombreVacuna}
          </Text>
          <Text style={[AdsTypography.caption, { color: colors.muted }]}>
            Dosis {vacuna.numeroDosis} · {formatearEdadRecomendada(vacuna.edadRecomendadaMeses)} ({vacuna.etapaEtiqueta})
          </Text>
        </View>
        <VacunaEstadoBadge estado={vacuna.estado} />
      </View>

      {vacuna.descripcion ? (
        <Text style={[AdsTypography.body, { color: colors.muted, marginTop: AdsSpacing.sm }]}>
          {vacuna.descripcion}
        </Text>
      ) : null}
    </AdsCard>
  );
}

export interface VacunaFormFieldsProps {
  fechaAplicacion: string;
  onChangeFecha: (iso: string) => void;
  lote: string;
  onChangeLote: (texto: string) => void;
  lugarAplicacion: string;
  onChangeLugar: (texto: string) => void;
  observaciones: string;
  onChangeObservaciones: (texto: string) => void;
  fechaNacimientoInfante?: string;
  fechaMinimaPermitida?: string;
  fechaMaximaPermitida?: string;
  advertenciaEdad?: string | null;
  errorFecha?: string | null;
  errorGeneral?: string | null;
  disabled?: boolean;
}

export function VacunaFormFields({
  fechaAplicacion,
  onChangeFecha,
  lote,
  onChangeLote,
  lugarAplicacion,
  onChangeLugar,
  observaciones,
  onChangeObservaciones,
  fechaNacimientoInfante,
  fechaMinimaPermitida,
  fechaMaximaPermitida,
  advertenciaEdad,
  errorFecha,
  errorGeneral,
  disabled = false,
}: VacunaFormFieldsProps) {
  const hoy = hoyIso();
  const minDateResolved =
    fechaMinimaPermitida && (!fechaNacimientoInfante || fechaMinimaPermitida > fechaNacimientoInfante)
      ? fechaMinimaPermitida
      : fechaNacimientoInfante;
  const maxDateResolved =
    fechaMaximaPermitida && fechaMaximaPermitida < hoy
      ? fechaMaximaPermitida
      : hoy;

  return (
    <>
      {errorGeneral ? (
        <AdsNotice variant="peach" icon="alert" title="Revisa la información" body={errorGeneral} />
      ) : null}

      {advertenciaEdad ? (
        <AdsNotice
          variant="amber"
          icon="alert"
          title="Aplicación antes de la edad recomendada"
          body={advertenciaEdad}
          testID="vacuna-advertencia-edad"
        />
      ) : null}

      <AdsCard style={sharedStyles.formCard}>
        <AdsDatePickerField
          label="Fecha de aplicación"
          value={fechaAplicacion}
          onChange={onChangeFecha}
          required
          minDate={minDateResolved}
          maxDate={maxDateResolved}
          disabled={disabled}
          error={errorFecha}
          helperText={
            fechaMinimaPermitida || fechaMaximaPermitida
              ? `Acotada por el orden cronológico de dosis (${fechaMinimaPermitida ?? 'nacimiento'} a ${maxDateResolved}).`
              : undefined
          }
          testID="vacuna-fecha-input"
        />

        <AdsField
          label="Lote (opcional)"
          value={lote}
          onChangeText={onChangeLote}
          placeholder="Ej. AB1234X"
          autoCapitalize="characters"
          maxLength={LIMITES_TEXTO.loteVacuna}
          editable={!disabled}
          testID="vacuna-lote-input"
        />

        <AdsField
          label="Lugar de aplicación (opcional)"
          value={lugarAplicacion}
          onChangeText={onChangeLugar}
          placeholder="Ej. Centro de Salud / Brazo derecho"
          maxLength={LIMITES_TEXTO.lugarVacuna}
          editable={!disabled}
          testID="vacuna-lugar-input"
        />

        <AdsField
          label="Observaciones (opcional)"
          value={observaciones}
          onChangeText={onChangeObservaciones}
          placeholder="Reacciones leves, indicaciones médicas o notas"
          multiline
          maxLength={LIMITES_TEXTO.observaciones}
          editable={!disabled}
          testID="vacuna-observaciones-input"
        />
      </AdsCard>
    </>
  );
}

export const sharedStyles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    padding: AdsSpacing.xl,
    gap: AdsSpacing.md,
    paddingBottom: AdsSpacing.xxl * 2,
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
