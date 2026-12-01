import React from 'react';
import {
  KeyboardTypeOptions,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTouchTarget, AdsTypography } from '../../theme/tokens';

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
}: CampoFormularioProps) {
  const { colors } = useAdsTheme();

  return (
    <View style={styles.fieldGroup}>
      <Text style={[AdsTypography.label, { color: colors.ink }]}>
        {label}
        {obligatorio ? <Text style={{ color: colors.danger }}> *</Text> : null}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        multiline={multiline}
        keyboardType={keyboardType}
        maxLength={maxLength}
        autoCapitalize={autoCapitalize}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[
          AdsTypography.body,
          styles.input,
          multiline ? styles.inputMultiline : null,
          {
            backgroundColor: colors.background,
            borderColor: error ? colors.danger : colors.border,
            color: colors.ink,
          },
        ]}
      />
      {error || helperText || (typeof maxLength === 'number' && maxLength > 10) ? (
        <View style={styles.footerRow}>
          <View style={{ flex: 1 }}>
            {error ? (
              <Text style={[AdsTypography.caption, { color: colors.danger }]}>{error}</Text>
            ) : helperText ? (
              <Text style={[AdsTypography.caption, { color: colors.muted }]}>{helperText}</Text>
            ) : null}
          </View>
          {typeof maxLength === 'number' && maxLength > 10 ? (
            <Text style={[AdsTypography.caption, { color: colors.muted }]}>
              {value.length}/{maxLength}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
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
  const solidContrastText = useSolidContrastColor();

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
            <TouchableOpacity
              key={opcion}
              onPress={() => onSeleccionar(opcion)}
              accessibilityRole="button"
              accessibilityState={{ selected: activo }}
              style={[
                styles.chip,
                {
                  backgroundColor: activo ? colors.primary : colors.soft,
                  borderColor: activo ? colors.primary : error ? colors.danger : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  AdsTypography.label,
                  { color: activo ? solidContrastText : colors.ink },
                ]}
              >
                {opcion}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {error ? (
        <Text style={[AdsTypography.caption, { color: colors.danger }]}>{error}</Text>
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
  card: {
    borderRadius: AdsRadius.lg,
    padding: AdsSpacing.lg,
    gap: AdsSpacing.md,
    borderWidth: 1,
  },
  primaryButton: {
    minHeight: AdsTouchTarget.minAndroid,
    borderRadius: AdsRadius.md,
    paddingHorizontal: AdsSpacing.lg,
    paddingVertical: AdsSpacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: AdsSpacing.sm,
  },
  secondaryButton: {
    minHeight: AdsTouchTarget.minAndroid,
    borderRadius: AdsRadius.md,
    paddingHorizontal: AdsSpacing.lg,
    paddingVertical: AdsSpacing.md,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: AdsSpacing.sm,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: AdsSpacing.md,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: AdsSpacing.lg,
    borderRadius: AdsRadius.md,
    gap: AdsSpacing.md,
  },
});

const styles = StyleSheet.create({
  fieldGroup: {
    gap: 6,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: AdsSpacing.sm,
  },
  input: {
    minHeight: AdsTouchTarget.minAndroid,
    borderWidth: 1,
    borderRadius: AdsRadius.md,
    paddingHorizontal: AdsSpacing.md,
    paddingVertical: AdsSpacing.sm,
  },
  inputMultiline: {
    minHeight: 84,
    paddingTop: AdsSpacing.md,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: AdsSpacing.sm,
  },
  chip: {
    minHeight: AdsTouchTarget.minIOS,
    paddingHorizontal: AdsSpacing.lg,
    paddingVertical: AdsSpacing.sm,
    borderRadius: AdsRadius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
