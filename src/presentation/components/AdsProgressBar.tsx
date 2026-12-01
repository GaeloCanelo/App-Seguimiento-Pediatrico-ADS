import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useAdsTheme } from '../theme/ThemeContext';
import { AdsRadius, AdsTypography } from '../theme/tokens';

export type AdsProgressTone = 'vacunas' | 'hitos' | 'primary';

export interface AdsProgressBarProps {
  current?: number;
  total?: number;
  progress?: number;
  tone?: AdsProgressTone;
  label?: string;
  valueLabel?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Barra de progreso proporcional con colores semánticos:
 * peachInk para vacunas, lavenderInk para hitos y primary por defecto.
 */
export function AdsProgressBar({
  current,
  total,
  progress,
  tone = 'primary',
  label,
  valueLabel,
  height = 10,
  style,
  testID,
}: AdsProgressBarProps) {
  const { colors } = useAdsTheme();

  const rawRatio =
    typeof progress === 'number'
      ? progress
      : typeof current === 'number' && typeof total === 'number' && total > 0
        ? current / total
        : 0;

  const clampedRatio = Math.max(0, Math.min(1, Number.isFinite(rawRatio) ? rawRatio : 0));
  const percent = Math.round(clampedRatio * 100);

  const tonePalette: Record<AdsProgressTone, { fill: string; track: string }> = {
    vacunas: { fill: colors.peachInk, track: colors.peach },
    hitos: { fill: colors.lavenderInk, track: colors.lavender },
    primary: { fill: colors.primary, track: colors.soft },
  };

  const { fill, track } = tonePalette[tone];

  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={[styles.container, style]}
    >
      {label || valueLabel ? (
        <View style={styles.headerRow}>
          {label ? (
            <Text style={[AdsTypography.label, { color: colors.ink }]}>{label}</Text>
          ) : (
            <View />
          )}
          {valueLabel ? (
            <Text style={[AdsTypography.label, { color: colors.muted }]}>{valueLabel}</Text>
          ) : null}
        </View>
      ) : null}

      <View
        style={[
          styles.track,
          {
            backgroundColor: track,
            height,
            borderRadius: AdsRadius.pill,
          },
        ]}
      >
        <View
          style={[
            styles.fill,
            {
              backgroundColor: fill,
              width: `${percent}%`,
              height,
              borderRadius: AdsRadius.pill,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  track: {
    width: '100%',
    overflow: 'hidden',
  },
  fill: {
    minWidth: 0,
  },
});
