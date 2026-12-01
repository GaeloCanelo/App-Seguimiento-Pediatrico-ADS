import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAdsTheme } from '../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTouchTarget, AdsTypography } from '../theme/tokens';
import { AdsButton } from './AdsButton';
import { AdsIcon } from './AdsIcon';
import { AdsIconName } from './iconRegistry';

export type AdsDialogVariant = 'info' | 'confirm' | 'destructive' | 'options' | 'loading';

export interface AdsDialogOption<T extends string = string> {
  value: T;
  label: string;
  subtitle?: string;
  icon?: AdsIconName;
}

export interface AdsDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  variant?: AdsDialogVariant;
  icon?: AdsIconName;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
  onClose?: () => void;
  options?: AdsDialogOption[];
  selectedOption?: string;
  onSelectOption?: (value: string) => void;
  loading?: boolean;
  dismissible?: boolean;
  testID?: string;
}

/**
 * Modal reutilizable para avisos informativos, confirmaciones destructivas/sensibles,
 * selector de opciones y estados de carga.
 */
export function AdsDialog({
  visible,
  title,
  message,
  variant = 'info',
  icon,
  confirmLabel,
  cancelLabel = 'Cancelar',
  onConfirm,
  onCancel,
  onClose,
  options = [],
  selectedOption,
  onSelectOption,
  loading = false,
  dismissible,
  testID,
}: AdsDialogProps) {
  const { colors } = useAdsTheme();

  const isBusy = loading || variant === 'loading';
  const canDismiss = dismissible ?? !isBusy;
  const handleDismiss = () => {
    if (!canDismiss) {
      return;
    }
    if (onCancel) {
      onCancel();
      return;
    }
    onClose?.();
  };

  const defaultIconByVariant: Record<AdsDialogVariant, AdsIconName> = {
    info: 'info',
    confirm: 'info',
    destructive: 'alert',
    options: 'menu',
    loading: 'info',
  };

  const resolvedIcon = icon ?? defaultIconByVariant[variant];
  const isDestructive = variant === 'destructive';
  const iconBg = isDestructive ? colors.peach : colors.soft;
  const iconColor = isDestructive ? colors.danger : colors.primary;

  const resolvedConfirmLabel =
    confirmLabel ??
    (variant === 'info'
      ? 'Entendido'
      : variant === 'destructive'
        ? 'Eliminar'
        : 'Confirmar');

  const showCancelButton =
    variant === 'confirm' ||
    variant === 'destructive' ||
    (variant === 'options' && Boolean(onCancel || onClose));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleDismiss}
      statusBarTranslucent
    >
      <Pressable
        style={styles.backdrop}
        onPress={handleDismiss}
        accessibilityRole="none"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          testID={testID}
          style={[
            styles.dialog,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          {isBusy ? (
            <View style={styles.loadingState}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[AdsTypography.section, styles.centeredText, { color: colors.ink }]}>
                {title}
              </Text>
              {message ? (
                <Text style={[AdsTypography.body, styles.centeredText, { color: colors.muted }]}>
                  {message}
                </Text>
              ) : null}
            </View>
          ) : (
            <>
              <View style={styles.header}>
                <View style={[styles.iconBadge, { backgroundColor: iconBg }]}>
                  <AdsIcon name={resolvedIcon} size={22} color={iconColor} />
                </View>
                <View style={styles.headerText}>
                  <Text style={[AdsTypography.section, { color: colors.ink }]}>{title}</Text>
                  {message ? (
                    <Text style={[AdsTypography.body, { color: colors.muted }]}>{message}</Text>
                  ) : null}
                </View>
              </View>

              {variant === 'options' ? (
                <ScrollView
                  style={styles.optionsScroll}
                  contentContainerStyle={styles.optionsList}
                  showsVerticalScrollIndicator={false}
                >
                  {options.map((option) => {
                    const isSelected = option.value === selectedOption;
                    return (
                      <TouchableOpacity
                        key={option.value}
                        activeOpacity={0.8}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: isSelected }}
                        onPress={() => onSelectOption?.(option.value)}
                        style={[
                          styles.optionRow,
                          {
                            backgroundColor: isSelected ? colors.soft : colors.background,
                            borderColor: isSelected ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        {option.icon ? (
                          <AdsIcon
                            name={option.icon}
                            size={20}
                            color={isSelected ? colors.primary : colors.muted}
                          />
                        ) : null}
                        <View style={styles.optionText}>
                          <Text style={[AdsTypography.label, { color: colors.ink }]}>
                            {option.label}
                          </Text>
                          {option.subtitle ? (
                            <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                              {option.subtitle}
                            </Text>
                          ) : null}
                        </View>
                        {isSelected ? (
                          <AdsIcon name="check" size={18} color={colors.primary} />
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              ) : null}

              <View style={styles.actions}>
                {showCancelButton ? (
                  <AdsButton
                    title={cancelLabel}
                    variant="secondary"
                    onPress={onCancel ?? onClose}
                    style={styles.actionButton}
                  />
                ) : null}

                {variant !== 'options' || onConfirm ? (
                  <AdsButton
                    title={resolvedConfirmLabel}
                    variant={isDestructive ? 'danger' : 'primary'}
                    onPress={onConfirm ?? onClose}
                    style={styles.actionButton}
                  />
                ) : null}
              </View>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 18, 32, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: AdsSpacing.xl,
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    borderRadius: AdsRadius.lg,
    borderWidth: 1,
    padding: AdsSpacing.xl,
    gap: AdsSpacing.lg,
  },
  loadingState: {
    alignItems: 'center',
    paddingVertical: AdsSpacing.lg,
    gap: AdsSpacing.md,
  },
  centeredText: {
    textAlign: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: AdsSpacing.md,
  },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  optionsScroll: {
    maxHeight: 280,
  },
  optionsList: {
    gap: AdsSpacing.sm,
  },
  optionRow: {
    minHeight: AdsTouchTarget.minAndroid,
    borderRadius: AdsRadius.md,
    borderWidth: 1,
    paddingHorizontal: AdsSpacing.md,
    paddingVertical: AdsSpacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.md,
  },
  optionText: {
    flex: 1,
    gap: 2,
  },
  actions: {
    flexDirection: 'row',
    gap: AdsSpacing.sm,
  },
  actionButton: {
    flex: 1,
  },
});
