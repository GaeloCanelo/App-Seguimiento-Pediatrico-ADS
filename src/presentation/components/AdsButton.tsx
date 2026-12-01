import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  TouchableOpacity,
  useWindowDimensions,
  ViewStyle,
} from 'react-native';
import { useAdsTheme } from '../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTouchTarget, AdsTypography } from '../theme/tokens';
import { AdsIcon } from './AdsIcon';
import { AdsIconName } from './iconRegistry';

export type AdsButtonVariant = 'primary' | 'secondary' | 'danger' | 'disabled' | 'loading';

export interface AdsButtonProps {
  title: string;
  onPress?: () => void;
  variant?: AdsButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  leftIcon?: AdsIconName;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * Botón reutilizable del sistema de diseño ADS con soporte de tema claro/oscuro
 * y área táctil mínima accesible (>= 48dp).
 */
export function AdsButton({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  compact = false,
  leftIcon,
  style,
  textStyle,
  accessibilityLabel,
  testID,
}: AdsButtonProps) {
  const { colors, resolvedTheme } = useAdsTheme();
  const { width: windowWidth } = useWindowDimensions();
  const isCompactLayout = compact || windowWidth < 390;

  const isLoading = loading || variant === 'loading';
  const isDisabled = disabled || variant === 'disabled' || isLoading;
  const effectiveVariant: 'primary' | 'secondary' | 'danger' | 'disabled' =
    variant === 'disabled' || disabled
      ? 'disabled'
      : variant === 'loading'
        ? 'primary'
        : variant;

  const solidContrastText = resolvedTheme === 'dark' ? colors.background : colors.white;

  const paletteByVariant = {
    primary: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
      textColor: solidContrastText,
    },
    secondary: {
      backgroundColor: colors.soft,
      borderColor: colors.border,
      textColor: colors.primary,
    },
    danger: {
      backgroundColor: colors.danger,
      borderColor: colors.danger,
      textColor: solidContrastText,
    },
    disabled: {
      backgroundColor: colors.border,
      borderColor: colors.border,
      textColor: colors.muted,
    },
  } as const;

  const currentPalette = paletteByVariant[effectiveVariant];

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.82}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: isLoading }}
      testID={testID}
      style={[
        styles.button,
        {
          backgroundColor: currentPalette.backgroundColor,
          borderColor: currentPalette.borderColor,
          paddingHorizontal: isCompactLayout ? AdsSpacing.md : AdsSpacing.xl,
          gap: isCompactLayout ? 6 : AdsSpacing.sm,
          opacity: isLoading ? 0.85 : effectiveVariant === 'disabled' ? 0.75 : 1,
        },
        style,
      ]}
    >
      {isLoading ? (
        <ActivityIndicator size="small" color={currentPalette.textColor} />
      ) : leftIcon ? (
        <AdsIcon name={leftIcon} size={18} color={currentPalette.textColor} />
      ) : null}
      <Text
        style={[
          styles.label,
          { color: currentPalette.textColor },
          textStyle,
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
      >
        {title}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: AdsTouchTarget.minAndroid,
    borderRadius: AdsRadius.md,
    borderWidth: 1,
    paddingHorizontal: AdsSpacing.xl,
    paddingVertical: AdsSpacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: AdsSpacing.sm,
  },
  label: {
    ...AdsTypography.body,
    fontWeight: '700',
    textAlign: 'center',
    flexShrink: 1,
  },
});
