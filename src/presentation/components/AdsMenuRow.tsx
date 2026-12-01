import React from 'react';
import {
  AccessibilityRole,
  AccessibilityState,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useAdsTheme } from '../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTouchTarget, AdsTypography } from '../theme/tokens';
import { AdsIcon } from './AdsIcon';
import { AdsIconName } from './iconRegistry';

export interface AdsMenuRowProps {
  icon: AdsIconName;
  title: string;
  subtitle?: string;
  onPress: () => void;
  iconColor?: string;
  iconBackgroundColor?: string;
  rightAccessory?: React.ReactNode;
  showChevron?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  accessibilityRole?: AccessibilityRole;
  accessibilityState?: AccessibilityState;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Fila de menú con contenedor de icono 48x48 (soft), título, subtítulo y chevron derecho.
 */
export function AdsMenuRow({
  icon,
  title,
  subtitle,
  onPress,
  iconColor,
  iconBackgroundColor,
  rightAccessory,
  showChevron = true,
  destructive = false,
  disabled = false,
  accessibilityRole = 'button',
  accessibilityState,
  style,
  testID,
}: AdsMenuRowProps) {
  const { colors } = useAdsTheme();

  const resolvedIconBg = iconBackgroundColor ?? (destructive ? colors.peach : colors.soft);
  const resolvedIconColor = iconColor ?? (destructive ? colors.danger : colors.primary);
  const titleColor = destructive ? colors.danger : colors.ink;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.8}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      accessibilityState={{ disabled, ...accessibilityState }}
      testID={testID}
      style={[
        styles.row,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: disabled ? 0.6 : 1,
        },
        style,
      ]}
    >
      <View style={[styles.iconTile, { backgroundColor: resolvedIconBg }]}>
        <AdsIcon name={icon} size={22} color={resolvedIconColor} />
      </View>

      <View style={styles.textColumn}>
        <Text style={[styles.title, { color: titleColor }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: colors.muted }]} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {rightAccessory ?? (
        showChevron ? <AdsIcon name="right" size={20} color={colors.muted} /> : null
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: AdsTouchTarget.minAndroid + 16,
    borderRadius: AdsRadius.lg,
    borderWidth: 1,
    paddingHorizontal: AdsSpacing.lg,
    paddingVertical: AdsSpacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.md,
  },
  iconTile: {
    width: 48,
    height: 48,
    borderRadius: AdsRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textColumn: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...AdsTypography.body,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
  },
  subtitle: {
    ...AdsTypography.label,
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 17,
  },
});
