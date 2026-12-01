import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useAdsTheme } from '../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTypography } from '../theme/tokens';
import { AdsIcon } from './AdsIcon';
import { AdsIconName } from './iconRegistry';

export type AdsNoticeVariant = 'soft' | 'mint' | 'peach' | 'lavender' | 'amber';

export interface AdsNoticeProps {
  title: string;
  body?: string;
  variant?: AdsNoticeVariant;
  icon?: AdsIconName;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const DEFAULT_ICON_BY_VARIANT: Record<AdsNoticeVariant, AdsIconName> = {
  soft: 'info',
  mint: 'lock',
  peach: 'alert',
  lavender: 'moon',
  amber: 'alert',
};

/**
 * Tarjeta informativa de aviso con variantes semánticas (soft, mint, peach, lavender, amber).
 */
export function AdsNotice({
  title,
  body,
  variant = 'soft',
  icon,
  children,
  style,
  testID,
}: AdsNoticeProps) {
  const { colors, resolvedTheme } = useAdsTheme();

  const variantColors: Record<AdsNoticeVariant, { background: string; iconColor: string }> = {
    soft: { background: colors.soft, iconColor: colors.primary },
    mint: { background: colors.mint, iconColor: colors.primary },
    peach: { background: colors.peach, iconColor: colors.peachInk },
    lavender: { background: colors.lavender, iconColor: colors.lavenderInk },
    amber: {
      background: colors.amber,
      iconColor: resolvedTheme === 'dark' ? colors.ink : colors.peachInk,
    },
  };

  const palette = variantColors[variant];
  const resolvedIcon = icon ?? DEFAULT_ICON_BY_VARIANT[variant];

  return (
    <View
      testID={testID}
      style={[
        styles.container,
        { backgroundColor: palette.background },
        style,
      ]}
    >
      <View style={styles.iconWrap}>
        <AdsIcon name={resolvedIcon} size={20} color={palette.iconColor} />
      </View>
      <View style={styles.content}>
        <Text style={[AdsTypography.label, { color: colors.ink }]}>{title}</Text>
        {body ? (
          <Text style={[styles.bodyText, { color: colors.muted }]}>{body}</Text>
        ) : null}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: AdsSpacing.lg,
    borderRadius: AdsRadius.md,
    gap: AdsSpacing.md,
  },
  iconWrap: {
    paddingTop: 2,
  },
  content: {
    flex: 1,
    gap: 4,
  },
  bodyText: {
    ...AdsTypography.body,
    fontSize: 13,
    lineHeight: 19,
  },
});
