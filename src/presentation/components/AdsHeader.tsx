import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAdsTheme } from '../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTouchTarget, AdsTypography } from '../theme/tokens';
import { AdsIcon } from './AdsIcon';

export interface AdsHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  actionLabel?: string;
  onActionPress?: () => void;
  large?: boolean;
}

export function AdsHeader({
  title,
  subtitle,
  onBack,
  actionLabel,
  onActionPress,
  large = false,
}: AdsHeaderProps) {
  const { colors } = useAdsTheme();
  const insets = useSafeAreaInsets();

  return (
    <LinearGradient
      colors={[colors.headerStart, colors.headerEnd]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.container,
        {
          paddingTop: insets.top + AdsSpacing.md,
          paddingBottom: large ? AdsSpacing.xl : AdsSpacing.lg,
        },
      ]}
    >
      <View style={styles.halo} pointerEvents="none" />
      <View style={styles.titleRow}>
        {onBack && (
          <TouchableOpacity
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Regresar"
            style={styles.backButton}
          >
            <AdsIcon name="back-white" size={22} color={colors.white} />
          </TouchableOpacity>
        )}
        <Text
          style={[
            large ? AdsTypography.display : AdsTypography.title,
            { color: colors.white, flex: 1, flexShrink: 1 },
          ]}
          numberOfLines={2}
        >
          {title}
        </Text>
        {actionLabel && onActionPress ? (
          <TouchableOpacity
            onPress={onActionPress}
            activeOpacity={0.82}
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            style={styles.actionPill}
          >
            <Text
              style={[AdsTypography.label, styles.actionPillText, { color: colors.white }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              {actionLabel}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {subtitle ? (
        <Text style={[AdsTypography.caption, styles.subtitle, { color: colors.white }]}>
          {subtitle}
        </Text>
      ) : null}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: AdsSpacing.xl,
    borderBottomLeftRadius: AdsRadius.header,
    borderBottomRightRadius: AdsRadius.header,
    overflow: 'hidden',
    gap: 8,
  },
  halo: {
    position: 'absolute',
    right: -50,
    top: -42,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backButton: {
    width: AdsTouchTarget.minIOS,
    height: AdsTouchTarget.minIOS,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    opacity: 0.88,
  },
  actionPill: {
    minHeight: AdsTouchTarget.minIOS,
    paddingHorizontal: AdsSpacing.md,
    paddingVertical: AdsSpacing.sm,
    borderRadius: AdsRadius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    maxWidth: '48%',
  },
  actionPillText: {
    textAlign: 'center',
  },
});
