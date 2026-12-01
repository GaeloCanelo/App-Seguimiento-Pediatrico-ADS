import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useAdsTheme } from '../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTouchTarget, AdsTypography } from '../theme/tokens';
import { AdsButton } from './AdsButton';
import { AdsIcon } from './AdsIcon';

export interface AdsDatePickerFieldProps {
  label: string;
  value: string; // ISO YYYY-MM-DD o ''
  onChange: (isoDate: string) => void;
  required?: boolean;
  placeholder?: string;
  error?: string | null;
  helperText?: string;
  minDate?: string; // ISO YYYY-MM-DD
  maxDate?: string; // ISO YYYY-MM-DD
  disabled?: boolean;
  compact?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const MONTH_SHORT = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

const WEEKDAYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa', 'Do'];

function formatIso(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function parseIsoParts(iso: string): { year: number; monthIndex: number; day: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return null;
  }
  const [y, m, d] = iso.split('-').map(Number);
  const check = new Date(y, m - 1, d);
  if (
    check.getFullYear() !== y ||
    check.getMonth() !== m - 1 ||
    check.getDate() !== d
  ) {
    return null;
  }
  return { year: y, monthIndex: m - 1, day: d };
}

function getTodayIso(): string {
  const now = new Date();
  return formatIso(now.getFullYear(), now.getMonth(), now.getDate());
}

function formatReadableDate(iso: string): string {
  const parts = parseIsoParts(iso);
  if (!parts) {
    return '';
  }
  return `${parts.day} ${MONTH_SHORT[parts.monthIndex]} ${parts.year}`;
}

function clampIsoToBounds(iso: string, minDate?: string, maxDate?: string): string {
  if (minDate && iso < minDate) {
    return minDate;
  }
  if (maxDate && iso > maxDate) {
    return maxDate;
  }
  return iso;
}

/**
 * Selector de fecha ligero en puro React Native (compatible con Expo Go)
 * que muestra un calendario modal y emite fechas en formato ISO YYYY-MM-DD.
 */
export function AdsDatePickerField({
  label,
  value,
  onChange,
  required = false,
  placeholder = 'Seleccionar fecha',
  error,
  helperText,
  minDate,
  maxDate,
  disabled = false,
  compact = false,
  containerStyle,
  testID,
}: AdsDatePickerFieldProps) {
  const { colors, resolvedTheme } = useAdsTheme();
  const [modalVisible, setModalVisible] = useState(false);
  const [showYearSelector, setShowYearSelector] = useState(false);

  const todayIso = getTodayIso();
  const initialDraft = useMemo(() => {
    if (parseIsoParts(value)) {
      return value;
    }
    return clampIsoToBounds(todayIso, minDate, maxDate);
  }, [value, todayIso, minDate, maxDate]);

  const [draftIso, setDraftIso] = useState<string>(initialDraft);
  const [viewYear, setViewYear] = useState<number>(() => {
    return (parseIsoParts(initialDraft) ?? parseIsoParts(todayIso)!).year;
  });
  const [viewMonth, setViewMonth] = useState<number>(() => {
    return (parseIsoParts(initialDraft) ?? parseIsoParts(todayIso)!).monthIndex;
  });

  const openPicker = () => {
    if (disabled) {
      return;
    }
    const baseIso = parseIsoParts(value)
      ? value
      : clampIsoToBounds(getTodayIso(), minDate, maxDate);
    const parts = parseIsoParts(baseIso) ?? parseIsoParts(getTodayIso())!;
    setDraftIso(baseIso);
    setViewYear(parts.year);
    setViewMonth(parts.monthIndex);
    setShowYearSelector(false);
    setModalVisible(true);
  };

  const minBoundParts = useMemo(
    () => (minDate ? parseIsoParts(minDate) : null),
    [minDate]
  );

  const maxBoundParts = useMemo(
    () => (maxDate ? parseIsoParts(maxDate) : null),
    [maxDate]
  );

  const minYear = useMemo(() => {
    return minBoundParts ? minBoundParts.year : new Date().getFullYear() - 10;
  }, [minBoundParts]);

  const maxYear = useMemo(() => {
    return maxBoundParts ? maxBoundParts.year : new Date().getFullYear() + 1;
  }, [maxBoundParts]);

  const minMonthSerial = minYear * 12 + (minBoundParts?.monthIndex ?? 0);
  const maxMonthSerial = maxYear * 12 + (maxBoundParts?.monthIndex ?? 11);
  const currentMonthSerial = viewYear * 12 + viewMonth;
  const canGoPrevMonth = currentMonthSerial > minMonthSerial;
  const canGoNextMonth = currentMonthSerial < maxMonthSerial;

  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = maxYear; y >= minYear; y -= 1) {
      list.push(y);
    }
    return list;
  }, [minYear, maxYear]);

  const calendarCells = useMemo(() => {
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const firstDaySundayBased = new Date(viewYear, viewMonth, 1).getDay();
    const leadingEmpty = (firstDaySundayBased + 6) % 7; // Lunes = 0

    const cells: Array<{ key: string; day: number | null; iso: string | null }> = [];
    for (let i = 0; i < leadingEmpty; i += 1) {
      cells.push({ key: `empty-${i}`, day: null, iso: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = formatIso(viewYear, viewMonth, day);
      cells.push({ key: iso, day, iso });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const isIsoOutOfRange = (iso: string): boolean => {
    if (minDate && iso < minDate) {
      return true;
    }
    if (maxDate && iso > maxDate) {
      return true;
    }
    return false;
  };

  const changeMonth = (delta: number) => {
    const nextSerial = viewYear * 12 + viewMonth + delta;
    const clampedSerial = Math.max(minMonthSerial, Math.min(maxMonthSerial, nextSerial));
    setViewYear(Math.floor(clampedSerial / 12));
    setViewMonth(clampedSerial % 12);
  };

  const handleConfirm = () => {
    const validDraft = isIsoOutOfRange(draftIso)
      ? clampIsoToBounds(draftIso, minDate, maxDate)
      : draftIso;
    onChange(validDraft);
    setModalVisible(false);
  };

  const hasError = Boolean(error && error.trim().length > 0);
  const displayText = value ? formatReadableDate(value) : placeholder;
  const isPlaceholder = !value || !displayText;
  const canPickToday = !isIsoOutOfRange(todayIso);
  const selectedDayTextColor = resolvedTheme === 'dark' ? colors.background : colors.white;

  return (
    <View style={[styles.container, containerStyle]}>
      <Text style={[AdsTypography.label, { color: colors.ink }]}>
        {label}
        {required ? <Text style={{ color: colors.danger }}> *</Text> : null}
      </Text>

      <TouchableOpacity
        onPress={openPicker}
        disabled={disabled}
        activeOpacity={0.82}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${displayText}`}
        accessibilityState={{ disabled }}
        testID={testID}
        style={[
          styles.fieldButton,
          {
            backgroundColor: disabled ? colors.soft : colors.surface,
            borderColor: hasError ? colors.danger : colors.border,
          },
        ]}
      >
        <AdsIcon name="calendar" size={18} color={hasError ? colors.danger : colors.primary} />
        <Text
          style={[
            AdsTypography.body,
            styles.valueText,
            { color: isPlaceholder ? colors.muted : colors.ink },
          ]}
          numberOfLines={1}
        >
          {displayText || placeholder}
        </Text>
        {value && !compact ? (
          <Text style={[AdsTypography.caption, { color: colors.muted }]}>{value}</Text>
        ) : null}
      </TouchableOpacity>

      {hasError ? (
        <Text accessibilityRole="alert" style={[styles.errorText, { color: colors.danger }]}>
          {error}
        </Text>
      ) : helperText ? (
        <Text style={[styles.errorText, { color: colors.muted }]}>{helperText}</Text>
      ) : null}

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
        statusBarTranslucent
      >
        <Pressable style={styles.backdrop} onPress={() => setModalVisible(false)}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[AdsTypography.section, { color: colors.ink, flex: 1 }]}>
                {label}
              </Text>
              {canPickToday ? (
                <TouchableOpacity
                  onPress={() => {
                    const parts = parseIsoParts(todayIso)!;
                    setDraftIso(todayIso);
                    setViewYear(parts.year);
                    setViewMonth(parts.monthIndex);
                    setShowYearSelector(false);
                  }}
                  style={[styles.todayPill, { backgroundColor: colors.soft }]}
                >
                  <Text style={[AdsTypography.label, { color: colors.primary }]}>Hoy</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <View style={styles.monthBar}>
              <TouchableOpacity
                onPress={() => changeMonth(-1)}
                disabled={!canGoPrevMonth}
                accessibilityRole="button"
                accessibilityLabel="Mes anterior"
                accessibilityState={{ disabled: !canGoPrevMonth }}
                style={[
                  styles.navArrow,
                  { backgroundColor: colors.soft, opacity: canGoPrevMonth ? 1 : 0.35 },
                ]}
              >
                <AdsIcon
                  name="back"
                  size={18}
                  color={canGoPrevMonth ? colors.primary : colors.muted}
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setShowYearSelector((prev) => !prev)}
                accessibilityRole="button"
                accessibilityLabel="Cambiar año"
                style={styles.monthYearButton}
              >
                <Text style={[AdsTypography.section, { color: colors.ink }]}>
                  {MONTH_NAMES[viewMonth]} {viewYear}
                </Text>
                <Text style={[AdsTypography.caption, { color: colors.primary }]}>
                  {showYearSelector ? 'Ver calendario' : 'Cambiar año'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => changeMonth(1)}
                disabled={!canGoNextMonth}
                accessibilityRole="button"
                accessibilityLabel="Mes siguiente"
                accessibilityState={{ disabled: !canGoNextMonth }}
                style={[
                  styles.navArrow,
                  { backgroundColor: colors.soft, opacity: canGoNextMonth ? 1 : 0.35 },
                ]}
              >
                <AdsIcon
                  name="right"
                  size={18}
                  color={canGoNextMonth ? colors.primary : colors.muted}
                />
              </TouchableOpacity>
            </View>

            {showYearSelector ? (
              <ScrollView
                style={styles.yearScroll}
                contentContainerStyle={styles.yearGrid}
                showsVerticalScrollIndicator={false}
              >
                {years.map((yearItem) => {
                  const selected = yearItem === viewYear;
                  return (
                    <TouchableOpacity
                      key={yearItem}
                      onPress={() => {
                        let nextMonth = viewMonth;
                        if (
                          minBoundParts &&
                          yearItem === minBoundParts.year &&
                          nextMonth < minBoundParts.monthIndex
                        ) {
                          nextMonth = minBoundParts.monthIndex;
                        }
                        if (
                          maxBoundParts &&
                          yearItem === maxBoundParts.year &&
                          nextMonth > maxBoundParts.monthIndex
                        ) {
                          nextMonth = maxBoundParts.monthIndex;
                        }
                        setViewYear(yearItem);
                        setViewMonth(nextMonth);
                        setShowYearSelector(false);
                      }}
                      style={[
                        styles.yearCell,
                        {
                          backgroundColor: selected ? colors.primary : colors.soft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          AdsTypography.label,
                          { color: selected ? selectedDayTextColor : colors.ink },
                        ]}
                      >
                        {yearItem}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : (
              <View style={styles.calendarGridWrap}>
                <View style={styles.weekRow}>
                  {WEEKDAYS.map((dayName) => (
                    <Text
                      key={dayName}
                      style={[AdsTypography.caption, styles.weekLabel, { color: colors.muted }]}
                    >
                      {dayName}
                    </Text>
                  ))}
                </View>

                <View style={styles.daysGrid}>
                  {calendarCells.map((cell) => {
                    if (!cell.day || !cell.iso) {
                      return <View key={cell.key} style={styles.daySlot} />;
                    }
                    const disabledDay = isIsoOutOfRange(cell.iso);
                    const isSelected = cell.iso === draftIso;
                    const isToday = cell.iso === todayIso;

                    return (
                      <View key={cell.key} style={styles.daySlot}>
                        <TouchableOpacity
                          disabled={disabledDay}
                          onPress={() => setDraftIso(cell.iso!)}
                          accessibilityRole="button"
                          accessibilityLabel={`${cell.day} de ${MONTH_NAMES[viewMonth]} de ${viewYear}`}
                          accessibilityState={{ selected: isSelected, disabled: disabledDay }}
                          style={[
                            styles.dayButton,
                            {
                              backgroundColor: isSelected
                                ? colors.primary
                                : isToday
                                  ? colors.soft
                                  : 'transparent',
                              opacity: disabledDay ? 0.3 : 1,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              AdsTypography.label,
                              {
                                color: isSelected
                                  ? selectedDayTextColor
                                  : isToday
                                    ? colors.primary
                                    : colors.ink,
                              },
                            ]}
                          >
                            {cell.day}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}

            <View style={styles.modalActions}>
              <AdsButton
                title="Cancelar"
                variant="secondary"
                onPress={() => setModalVisible(false)}
                style={styles.modalActionBtn}
              />
              <AdsButton
                title="Confirmar"
                variant="primary"
                onPress={handleConfirm}
                style={styles.modalActionBtn}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  fieldButton: {
    minHeight: AdsTouchTarget.minAndroid,
    borderRadius: AdsRadius.md,
    borderWidth: 1.5,
    paddingHorizontal: AdsSpacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.sm,
  },
  valueText: {
    flex: 1,
  },
  errorText: {
    ...AdsTypography.label,
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 17,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 18, 32, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: AdsSpacing.sm,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: AdsRadius.lg,
    borderWidth: 1,
    paddingHorizontal: AdsSpacing.md,
    paddingVertical: AdsSpacing.lg,
    gap: AdsSpacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.sm,
  },
  todayPill: {
    minWidth: AdsTouchTarget.minIOS,
    minHeight: AdsTouchTarget.minIOS,
    paddingHorizontal: AdsSpacing.md,
    borderRadius: AdsRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: AdsSpacing.sm,
  },
  navArrow: {
    width: AdsTouchTarget.minIOS,
    height: AdsTouchTarget.minIOS,
    borderRadius: AdsRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthYearButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: AdsTouchTarget.minIOS,
  },
  calendarGridWrap: {
    gap: AdsSpacing.xs,
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekLabel: {
    width: '14.2857%',
    textAlign: 'center',
    fontWeight: '600',
    paddingVertical: 4,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  daySlot: {
    width: '14.2857%',
    alignItems: 'center',
    paddingVertical: 2,
  },
  dayButton: {
    minWidth: AdsTouchTarget.minIOS,
    minHeight: AdsTouchTarget.minIOS,
    width: AdsTouchTarget.minIOS,
    height: AdsTouchTarget.minIOS,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearScroll: {
    maxHeight: 220,
  },
  yearGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: AdsSpacing.sm,
    justifyContent: 'center',
    paddingVertical: AdsSpacing.xs,
  },
  yearCell: {
    minWidth: 76,
    minHeight: AdsTouchTarget.minIOS,
    borderRadius: AdsRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: AdsSpacing.md,
  },
  modalActions: {
    flexDirection: 'row',
    gap: AdsSpacing.sm,
    marginTop: AdsSpacing.xs,
  },
  modalActionBtn: {
    flex: 1,
  },
});
