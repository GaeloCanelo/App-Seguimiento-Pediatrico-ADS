import React, { useEffect, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAdsTheme } from '../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTouchTarget, AdsTypography } from '../theme/tokens';
import { AdsIcon } from './AdsIcon';
import { AdsIconName } from './iconRegistry';

export type AdsToastVariant = 'success' | 'info' | 'warning';

export interface AdsToastProps {
  visible: boolean;
  message: string;
  variant?: AdsToastVariant;
  onDismiss?: () => void;
  testID?: string;
}

const ICON_BY_VARIANT: Record<AdsToastVariant, AdsIconName> = {
  success: 'check',
  info: 'info',
  warning: 'alert',
};

/**
 * Snackbar / Toast global no bloqueante con soporte para SafeArea y temas Claro/Oscuro.
 */
export function AdsToast({
  visible,
  message,
  variant = 'success',
  onDismiss,
  testID,
}: AdsToastProps) {
  const { colors, resolvedTheme } = useAdsTheme();
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-10)).current;

  useEffect(() => {
    if (!visible) {
      opacity.setValue(0);
      translateY.setValue(-10);
      return;
    }

    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
    ]);
    anim.start();

    return () => {
      anim.stop();
    };
  }, [visible, message, variant, opacity, translateY]);

  if (!visible || !message) {
    return null;
  }

  const paletteByVariant: Record<
    AdsToastVariant,
    { backgroundColor: string; borderColor: string; iconColor: string }
  > = {
    success: {
      backgroundColor: colors.mint,
      borderColor: resolvedTheme === 'dark' ? '#2c6b5f' : '#9edbc5',
      iconColor: resolvedTheme === 'dark' ? colors.ink : colors.primary,
    },
    info: {
      backgroundColor: colors.soft,
      borderColor: colors.primary,
      iconColor: colors.primary,
    },
    warning: {
      backgroundColor: colors.amber,
      borderColor: resolvedTheme === 'dark' ? '#7a6336' : '#e5c675',
      iconColor: resolvedTheme === 'dark' ? colors.ink : colors.peachInk,
    },
  };

  const palette = paletteByVariant[variant];

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.overlay,
        {
          top: insets.top + AdsSpacing.sm,
        },
      ]}
    >
      <Animated.View
        style={[
          styles.animatedWrap,
          {
            opacity,
            transform: [{ translateY }],
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={onDismiss}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          testID={testID ?? 'ads-toast'}
          style={[
            styles.toast,
            {
              backgroundColor: palette.backgroundColor,
              borderColor: palette.borderColor,
            },
          ]}
        >
          <View style={styles.iconWrap}>
            <AdsIcon
              name={ICON_BY_VARIANT[variant]}
              size={18}
              color={palette.iconColor}
            />
          </View>
          <Text style={[AdsTypography.label, styles.message, { color: colors.ink }]}>
            {message}
          </Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: AdsSpacing.lg,
    right: AdsSpacing.lg,
    zIndex: 1000,
    elevation: 10,
    alignItems: 'center',
  },
  animatedWrap: {
    width: '100%',
    maxWidth: 460,
  },
  toast: {
    minHeight: AdsTouchTarget.minIOS,
    borderRadius: AdsRadius.md,
    borderWidth: 1,
    paddingHorizontal: AdsSpacing.md,
    paddingVertical: AdsSpacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.sm,
    shadowColor: '#0c182c',
    shadowOpacity: 0.14,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    flex: 1,
  },
});
