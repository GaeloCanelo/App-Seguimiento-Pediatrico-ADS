import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  AdsHeader,
  AdsIcon,
  AdsIconName,
  AdsMenuRow,
  AdsNotice,
} from '../components';
import { useAdsTheme } from '../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTypography } from '../theme/tokens';
import { ThemeMode } from '../theme/tokens';

export interface AparienciaScreenProps {
  onBack?: () => void;
}

interface ThemeOptionItem {
  mode: ThemeMode;
  title: string;
  subtitle: string;
  icon: AdsIconName;
}

const THEME_OPTIONS: ThemeOptionItem[] = [
  {
    mode: 'system',
    title: 'Según el sistema',
    subtitle: 'Se adapta automáticamente a la configuración de tu dispositivo.',
    icon: 'settings',
  },
  {
    mode: 'light',
    title: 'Claro',
    subtitle: 'Superficies luminosas y contraste pensado para lectura diurna.',
    icon: 'sun',
  },
  {
    mode: 'dark',
    title: 'Oscuro',
    subtitle: 'Colores suaves nocturnos para descansar la vista con poca luz.',
    icon: 'moon',
  },
];

/**
 * Pantalla 26 · Apariencia: permite elegir entre tema Según el sistema, Claro u Oscuro
 * y conserva la preferencia localmente en el dispositivo.
 */
export function AparienciaScreen({ onBack }: AparienciaScreenProps) {
  const { mode, resolvedTheme, colors, setMode } = useAdsTheme();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdsHeader
        title="Apariencia"
        subtitle="Personaliza el tema visual de la app"
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <AdsNotice
          variant="lavender"
          icon="moon"
          title="El mismo contenido, a tu gusto"
          body="El modo claro y el modo oscuro conservan exactamente los mismos datos, gráficas y controles con el contraste adecuado."
        />

        <View style={styles.section}>
          <Text style={[AdsTypography.label, { color: colors.muted }]}>
            MODO DE PANTALLA
          </Text>

          <View style={styles.optionsGroup}>
            {THEME_OPTIONS.map((option) => {
              const isSelected = mode === option.mode;
              const subtitle =
                option.mode === 'system' && isSelected
                  ? `${option.subtitle} (Activo: ${resolvedTheme === 'dark' ? 'Oscuro' : 'Claro'})`
                  : option.subtitle;

              return (
                <AdsMenuRow
                  key={option.mode}
                  icon={option.icon}
                  title={option.title}
                  subtitle={subtitle}
                  onPress={() => setMode(option.mode)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  iconBackgroundColor={isSelected ? colors.primary : colors.soft}
                  iconColor={
                    isSelected
                      ? resolvedTheme === 'dark'
                        ? colors.background
                        : colors.white
                      : colors.primary
                  }
                  style={{
                    borderColor: isSelected ? colors.primary : colors.border,
                    borderWidth: isSelected ? 2 : 1,
                  }}
                  rightAccessory={
                    <View
                      style={[
                        styles.radioCircle,
                        {
                          borderColor: isSelected ? colors.primary : colors.border,
                          backgroundColor: isSelected ? colors.soft : 'transparent',
                        },
                      ]}
                    >
                      {isSelected ? (
                        <AdsIcon name="check" size={16} color={colors.primary} />
                      ) : null}
                    </View>
                  }
                  testID={`theme-option-${option.mode}`}
                />
              );
            })}
          </View>
        </View>

        <Text style={[styles.footerNote, { color: colors.muted }]}>
          La preferencia se conserva en este dispositivo.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    padding: AdsSpacing.xl,
    gap: AdsSpacing.lg,
  },
  section: {
    gap: AdsSpacing.sm,
  },
  optionsGroup: {
    gap: AdsSpacing.md,
  },
  radioCircle: {
    width: 28,
    height: 28,
    borderRadius: AdsRadius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerNote: {
    ...AdsTypography.label,
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    paddingTop: AdsSpacing.xs,
  },
});
