import React, { useState } from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useAdsTheme } from '../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTouchTarget, AdsTypography } from '../theme/tokens';
import { AdsIcon } from './AdsIcon';
import { AdsIconName } from './iconRegistry';

export interface AdsFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  required?: boolean;
  unit?: string;
  numeric?: boolean;
  error?: string | null;
  helperText?: string;
  showCounter?: boolean;
  showPasswordToggle?: boolean;
  leftIcon?: AdsIconName;
  rightAccessory?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}

/**
 * Campo de formulario reutilizable con soporte para etiqueta requerida (*),
 * teclado numérico/texto, sufijo de unidad (kg/cm) y error inline conservando el valor.
 */
export function AdsField({
  label,
  required = false,
  unit,
  numeric = false,
  error,
  helperText,
  showCounter,
  showPasswordToggle,
  leftIcon,
  rightAccessory,
  containerStyle,
  inputStyle,
  keyboardType,
  editable = true,
  onFocus,
  onBlur,
  multiline = false,
  maxLength,
  value,
  secureTextEntry,
  ...rest
}: AdsFieldProps) {
  const { colors } = useAdsTheme();
  const [focused, setFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);

  const isSecureField = Boolean(secureTextEntry);
  const canTogglePassword = isSecureField && (showPasswordToggle ?? true);
  const resolvedSecureTextEntry = isSecureField && !passwordVisible;

  const hasError = Boolean(error && error.trim().length > 0);
  const mostrarContador =
    typeof maxLength === 'number' &&
    maxLength > 0 &&
    (showCounter ?? (!numeric && !secureTextEntry));
  const longitudActual = typeof value === 'string' ? value.length : 0;
  const borderColor = hasError
    ? colors.danger
    : focused
      ? colors.primary
      : colors.border;

  const resolvedKeyboardType = keyboardType ?? (numeric ? 'decimal-pad' : 'default');

  return (
    <View style={[styles.container, containerStyle]}>
      <Text style={[AdsTypography.label, { color: colors.ink }]}>
        {label}
        {required ? <Text style={{ color: colors.danger }}> *</Text> : null}
      </Text>

      <View
        style={[
          styles.inputWrapper,
          {
            backgroundColor: editable ? colors.surface : colors.soft,
            borderColor,
            minHeight: multiline ? 92 : AdsTouchTarget.minAndroid,
            alignItems: multiline ? 'flex-start' : 'center',
          },
        ]}
      >
        {leftIcon ? (
          <View style={multiline ? styles.iconMultiline : undefined}>
            <AdsIcon name={leftIcon} size={18} color={hasError ? colors.danger : colors.muted} />
          </View>
        ) : null}

        <TextInput
          {...rest}
          value={value}
          maxLength={maxLength}
          secureTextEntry={resolvedSecureTextEntry}
          editable={editable}
          multiline={multiline}
          keyboardType={resolvedKeyboardType}
          placeholderTextColor={colors.muted}
          selectionColor={colors.primary}
          accessibilityLabel={label}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            {
              color: colors.ink,
              textAlignVertical: multiline ? 'top' : 'center',
              paddingVertical: multiline ? AdsSpacing.sm : 0,
            },
            inputStyle,
          ]}
        />

        {unit ? (
          <View style={[styles.unitBadge, { backgroundColor: colors.soft }]}>
            <Text style={[AdsTypography.label, { color: colors.muted }]}>{unit}</Text>
          </View>
        ) : null}

        {canTogglePassword ? (
          <TouchableOpacity
            onPress={() => setPasswordVisible((prev) => !prev)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={
              passwordVisible ? `Ocultar ${label}` : `Mostrar ${label}`
            }
            accessibilityState={{ checked: passwordVisible }}
            testID={rest.testID ? `${rest.testID}-toggle` : undefined}
            style={styles.passwordToggle}
          >
            <AdsIcon
              name={passwordVisible ? 'eye-off' : 'eye'}
              size={20}
              color={colors.muted}
            />
          </TouchableOpacity>
        ) : null}

        {rightAccessory}
      </View>

      {hasError || helperText || mostrarContador ? (
        <View style={styles.footerRow}>
          <View style={styles.footerMessageWrap}>
            {hasError ? (
              <Text
                accessibilityRole="alert"
                style={[styles.feedbackText, { color: colors.danger }]}
              >
                {error}
              </Text>
            ) : helperText ? (
              <Text style={[styles.feedbackText, { color: colors.muted }]}>{helperText}</Text>
            ) : null}
          </View>
          {mostrarContador ? (
            <Text style={[styles.counterText, { color: colors.muted }]}>
              {longitudActual}/{maxLength}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  inputWrapper: {
    borderRadius: AdsRadius.md,
    borderWidth: 1.5,
    paddingHorizontal: AdsSpacing.md,
    flexDirection: 'row',
    gap: AdsSpacing.sm,
  },
  input: {
    ...AdsTypography.body,
    flex: 1,
    minHeight: AdsTouchTarget.minIOS,
  },
  iconMultiline: {
    paddingTop: AdsSpacing.sm,
  },
  unitBadge: {
    paddingHorizontal: AdsSpacing.sm,
    paddingVertical: AdsSpacing.xs,
    borderRadius: 10,
  },
  passwordToggle: {
    minWidth: AdsTouchTarget.minIOS,
    minHeight: AdsTouchTarget.minIOS,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -AdsSpacing.xs,
  },
  feedbackText: {
    ...AdsTypography.label,
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 17,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: AdsSpacing.sm,
  },
  footerMessageWrap: {
    flex: 1,
  },
  counterText: {
    ...AdsTypography.caption,
    fontSize: 11,
  },
});
