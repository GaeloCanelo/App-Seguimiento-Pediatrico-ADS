/**
 * Helpers compartidos para los formularios de NuevaMedicionScreen y EditarMedicionScreen.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { hoyIso, LIMITES_TEXTO } from '../../../domain/services/ValidacionService';
import { AdsCard } from '../../components/AdsCard';
import { AdsDatePickerField } from '../../components/AdsDatePickerField';
import { AdsField } from '../../components/AdsField';
import { AdsNotice } from '../../components/AdsNotice';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsSpacing, AdsTypography } from '../../theme/tokens';

export interface MedicionFormFieldsProps {
  fechaMedicion: string;
  pesoTexto: string;
  tallaTexto: string;
  perimetroTexto: string;
  fechaNacimientoInfante?: string;
  errores: Record<string, string>;
  advertencias: string[];
  mensajeGeneral?: string | null;
  disabled?: boolean;
  onChangeFecha: (iso: string) => void;
  onChangePeso: (text: string) => void;
  onChangeTalla: (text: string) => void;
  onChangePerimetro: (text: string) => void;
  onBlurCampo?: () => void;
}

export function limpiarEntradaDecimal(texto: string): string {
  return texto.replace(/[^0-9.,]/g, '');
}

export function MedicionFormFields({
  fechaMedicion,
  pesoTexto,
  tallaTexto,
  perimetroTexto,
  fechaNacimientoInfante,
  errores,
  advertencias,
  mensajeGeneral,
  disabled = false,
  onChangeFecha,
  onChangePeso,
  onChangeTalla,
  onChangePerimetro,
  onBlurCampo,
}: MedicionFormFieldsProps) {
  const { colors } = useAdsTheme();

  return (
    <>
      {mensajeGeneral ? (
        <AdsNotice
          variant="peach"
          icon="alert"
          title="Revisa los datos capturados"
          body={mensajeGeneral}
        />
      ) : null}

      {advertencias.length > 0 ? (
        <AdsNotice
          variant="amber"
          icon="alert"
          title="Aviso preventivo (no bloqueante)"
          body={advertencias.join(' ')}
        />
      ) : null}

      <AdsCard style={styles.formCard}>
        <Text style={[AdsTypography.section, { color: colors.ink }]}>
          Datos somatométricos
        </Text>

        <AdsDatePickerField
          label="Fecha de medición"
          value={fechaMedicion}
          onChange={onChangeFecha}
          required
          minDate={fechaNacimientoInfante || undefined}
          maxDate={hoyIso()}
          disabled={disabled}
          error={errores.fechaMedicion || undefined}
          testID="medicion-fecha-picker"
        />

        <AdsField
          label="Peso"
          value={pesoTexto}
          onChangeText={(txt) => onChangePeso(limpiarEntradaDecimal(txt))}
          onBlur={onBlurCampo}
          placeholder="Ej. 8.45"
          required
          numeric
          unit="kg"
          leftIcon="scale"
          maxLength={LIMITES_TEXTO.pesoTexto}
          editable={!disabled}
          error={errores.pesoKg || undefined}
          helperText="Entre 0.5 y 45 kg (hasta 2 decimales)."
          testID="medicion-peso-input"
        />

        <AdsField
          label="Talla / Longitud"
          value={tallaTexto}
          onChangeText={(txt) => onChangeTalla(limpiarEntradaDecimal(txt))}
          onBlur={onBlurCampo}
          placeholder="Ej. 71.5"
          required
          numeric
          unit="cm"
          leftIcon="ruler"
          maxLength={LIMITES_TEXTO.tallaTexto}
          editable={!disabled}
          error={errores.tallaCm || undefined}
          helperText="Entre 30 y 150 cm (hasta 2 decimales)."
          testID="medicion-talla-input"
        />

        <AdsField
          label="Perímetro cefálico"
          value={perimetroTexto}
          onChangeText={(txt) => onChangePerimetro(limpiarEntradaDecimal(txt))}
          onBlur={onBlurCampo}
          placeholder="Ej. 44.2"
          required
          numeric
          unit="cm"
          leftIcon="ruler"
          maxLength={LIMITES_TEXTO.perimetroTexto}
          editable={!disabled}
          error={errores.perimetroCefalicoCm || undefined}
          helperText="Entre 20 y 70 cm (hasta 2 decimales)."
          testID="medicion-perimetro-input"
        />
      </AdsCard>
    </>
  );
}

const styles = StyleSheet.create({
  formCard: {
    gap: AdsSpacing.md,
  },
});
