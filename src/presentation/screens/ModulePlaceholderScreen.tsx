import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AdsHeader } from '../components/AdsHeader';
import { AdsIcon } from '../components/AdsIcon';
import { useAdsTheme } from '../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTypography } from '../theme/tokens';

interface ModulePlaceholderScreenProps {
  title: string;
  subtitle: string;
  description: string;
}

export function ModulePlaceholderScreen({
  title,
  subtitle,
  description,
}: ModulePlaceholderScreenProps) {
  const { colors } = useAdsTheme();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdsHeader title={title} subtitle={subtitle} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={[AdsTypography.section, { color: colors.ink }]}>{title}</Text>
          <Text style={[AdsTypography.body, { color: colors.muted }]}>{description}</Text>
        </View>
        <View style={[styles.notice, { backgroundColor: colors.mint }]}>
          <AdsIcon name="lock" size={20} color={colors.primary} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[AdsTypography.label, { color: colors.ink }]}>Protección local</Text>
            <Text style={[AdsTypography.caption, { color: colors.muted }]}>
              Datos 100 % locales y cifrados con AES-256. No emite diagnósticos médicos.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    padding: AdsSpacing.xl,
    gap: AdsSpacing.lg,
  },
  card: {
    padding: AdsSpacing.lg,
    borderRadius: AdsRadius.lg,
    gap: AdsSpacing.sm,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: AdsSpacing.lg,
    borderRadius: AdsRadius.md,
    gap: AdsSpacing.md,
  },
});
