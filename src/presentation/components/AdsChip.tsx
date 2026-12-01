import React from 'react';
import { StyleProp, StyleSheet, Text, TouchableOpacity, ViewStyle } from 'react-native';
import { useAdsTheme } from '../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTouchTarget, AdsTypography } from '../theme/tokens';
import { AdsIcon } from './AdsIcon';
import { AdsIconName } from './iconRegistry';

export type AdsChipVariant = 'default' | 'selected';

export interface AdsChipProps {
  label: string;
  onPress?: () => void;
  variant?: AdsChipVariant;
  selected?: boolean;
  icon?: AdsIconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Chip selector accesible (>= 48dp de altura táctil) con variantes default y selected.
 */
export function AdsChip({
  label,
  onPress,
  variant = 'default',
  selected = false,
  icon,
  disabled = false,
  style,
  testID,
}: AdsChipProps) {
  const { colors, resolvedTheme } = useAdsTheme();
  const isSelected = selected || variant === 'selected';

  const backgroundColor = isSelected ? colors.primary : colors.surface;
  const borderColor = isSelected ? colors.primary : colors.border;
  const textColor = isSelected
    ? resolvedTheme === 'dark'
      ? colors.background
      : colors.white
    : colors.ink;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || !onPress}
      activeOpacity={0.82}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected, disabled }}
      testID={testID}
      style={[
        styles.chip,
        {
          backgroundColor,
          borderColor,
          opacity: disabled ? 0.55 : 1,
        },
        style,
      ]}
    >
      {icon ? <AdsIcon name={icon} size={16} color={textColor} /> : null}
      <Text style={[AdsTypography.label, { color: textColor }]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: AdsTouchTarget.minAndroid,
    borderRadius: AdsRadius.pill,
    borderWidth: 1,
    paddingHorizontal: AdsSpacing.lg,
    paddingVertical: AdsSpacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: AdsSpacing.xs + 2,
  },
});
