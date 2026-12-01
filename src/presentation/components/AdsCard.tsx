import React from 'react';
import { StyleProp, StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import { useAdsTheme } from '../theme/ThemeContext';
import { AdsRadius, AdsSpacing } from '../theme/tokens';

export interface AdsCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padding?: number;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * Superficie contenedora estándar de la app ADS (radius 22, padding 16).
 */
export function AdsCard({
  children,
  style,
  padding = AdsSpacing.lg,
  onPress,
  accessibilityLabel,
  testID,
}: AdsCardProps) {
  const { colors, resolvedTheme } = useAdsTheme();

  const cardStyle: StyleProp<ViewStyle> = [
    styles.card,
    {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      padding,
      shadowOpacity: resolvedTheme === 'dark' ? 0 : 0.05,
    },
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        style={cardStyle}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return (
    <View testID={testID} style={cardStyle}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: AdsRadius.lg,
    borderWidth: 1,
    shadowColor: '#1a314d',
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 2,
  },
});
