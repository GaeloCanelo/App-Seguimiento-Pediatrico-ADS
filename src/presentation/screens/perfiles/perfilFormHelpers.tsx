import React from 'react';
import { KeyboardTypeOptions, StyleSheet, Text, View } from 'react-native';
import { AdsChip } from '../../components/AdsChip';
import { AdsField } from '../../components/AdsField';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsSpacing, AdsTypography } from '../../theme/tokens';

interface CampoFormularioProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  obligatorio?: boolean;
  error?: string;
  helperText?: string;
  multiline?: boolean;
  keyboardType?: KeyboardTypeOptions;
  maxLength?: number;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  testID?: string;
}

export function CampoFormulario({
  label,
  value,
  onChangeText,
  placeholder,
  obligatorio = false,
  error,
  helperText,
  multiline = false,
  keyboardType = 'default',
  maxLength,
  autoCapitalize = 'sentences',
  testID,
}: CampoFormularioProps) {
  return (
    <AdsField
      label={label}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      required={obligatorio}
      error={error}
      helperText={helperText}
      multiline={multiline}
      keyboardType={keyboardType}
      maxLength={maxLength}
      showCounter={typeof maxLength === 'number' && maxLength > 10}
      autoCapitalize={autoCapitalize}
      testID={testID}
    />
  );
}

interface SelectorOpcionesProps<T extends string> {
  label: string;
  opciones: readonly T[];
  valorSeleccionado: T | '';
  onSeleccionar: (opcion: T) => void;
  obligatorio?: boolean;
  error?: string;
}

export function useSolidContrastColor(): string {
  const { colors, resolvedTheme } = useAdsTheme();
  return resolvedTheme === 'dark' ? colors.background : colors.white;
}

export function SelectorOpciones<T extends string>({
  label,
  opciones,
  valorSeleccionado,
  onSeleccionar,
  obligatorio = false,
  error,
}: SelectorOpcionesProps<T>) {
  const { colors } = useAdsTheme();

  return (
    <View style={styles.fieldGroup}>
      <Text style={[AdsTypography.label, { color: colors.ink }]}>
        {label}
        {obligatorio ? <Text style={{ color: colors.danger }}> *</Text> : null}
      </Text>
      <View style={styles.chipRow}>
        {opciones.map((opcion) => {
          const activo = valorSeleccionado === opcion;
          return (
            <AdsChip
              key={opcion}
              label={opcion}
              selected={activo}
              onPress={() => onSeleccionar(opcion)}
              style={!activo && error ? { borderColor: colors.danger } : undefined}
            />
          );
        })}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={[styles.errorText, { color: colors.danger }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export const perfilSharedStyles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: {
    padding: AdsSpacing.xl,
    gap: AdsSpacing.lg,
    paddingBottom: AdsSpacing.xxl * 2,
  },
  cardContent: {
    gap: AdsSpacing.md,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: AdsSpacing.md,
  },
  rowButton: {
    flex: 1,
  },
});

const styles = StyleSheet.create({
  fieldGroup: {
    gap: 6,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: AdsSpacing.sm,
  },
  errorText: {
    ...AdsTypography.caption,
    fontSize: 12,
    lineHeight: 17,
  },
});
