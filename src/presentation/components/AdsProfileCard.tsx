import React from 'react';
import { StyleProp, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { useAdsTheme } from '../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTypography } from '../theme/tokens';
import { AdsIcon } from './AdsIcon';

export interface AdsProfileCardProps {
  name: string;
  ageLabel: string;
  progressText: string;
  onPress?: () => void;
  active?: boolean;
  badgeLabel?: string;
  avatarText?: string;
  avatarBackgroundColor?: string;
  avatarTextColor?: string;
  showChevron?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return 'IN';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

/**
 * Tarjeta de perfil infantil con avatar circular de 54px, nombre, edad,
 * resumen de progreso (vacunas/hitos) y chevron derecho.
 */
export function AdsProfileCard({
  name,
  ageLabel,
  progressText,
  onPress,
  active = false,
  badgeLabel,
  avatarText,
  avatarBackgroundColor,
  avatarTextColor,
  showChevron = true,
  style,
  testID,
}: AdsProfileCardProps) {
  const { colors } = useAdsTheme();

  const initials = avatarText ?? getInitials(name);
  const resolvedAvatarBg = avatarBackgroundColor ?? colors.soft;
  const resolvedAvatarText = avatarTextColor ?? colors.primary;

  const content = (
    <>
      <View style={[styles.avatar, { backgroundColor: resolvedAvatarBg }]}>
        <Text style={[AdsTypography.section, { color: resolvedAvatarText }]}>{initials}</Text>
      </View>

      <View style={styles.infoColumn}>
        <View style={styles.nameRow}>
          <Text style={[AdsTypography.section, styles.nameText, { color: colors.ink }]} numberOfLines={1}>
            {name}
          </Text>
          {badgeLabel ? (
            <View style={[styles.badge, { backgroundColor: colors.mint }]}>
              <Text style={[AdsTypography.caption, styles.badgeText, { color: colors.ink }]}>
                {badgeLabel}
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={[AdsTypography.label, { color: colors.muted }]} numberOfLines={1}>
          {ageLabel}
        </Text>
        <Text style={[styles.progressText, { color: colors.primary }]} numberOfLines={2}>
          {progressText}
        </Text>
      </View>

      {showChevron ? <AdsIcon name="right" size={20} color={colors.muted} /> : null}
    </>
  );

  const containerStyles: StyleProp<ViewStyle> = [
    styles.card,
    {
      backgroundColor: colors.surface,
      borderColor: active ? colors.primary : colors.border,
      borderWidth: active ? 2 : 1,
    },
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.82}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${ageLabel}. ${progressText}`}
        accessibilityState={{ selected: active }}
        testID={testID}
        style={containerStyles}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return (
    <View testID={testID} style={containerStyles}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 84,
    borderRadius: AdsRadius.lg,
    padding: AdsSpacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.md,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoColumn: {
    flex: 1,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.sm,
  },
  nameText: {
    flexShrink: 1,
  },
  badge: {
    paddingHorizontal: AdsSpacing.sm,
    paddingVertical: 2,
    borderRadius: AdsRadius.pill,
  },
  badgeText: {
    fontWeight: '600',
  },
  progressText: {
    ...AdsTypography.label,
    fontWeight: '500',
    fontSize: 12,
    lineHeight: 17,
  },
});
