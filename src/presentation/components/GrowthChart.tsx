/**
 * Capa 1: Gráfica vectorial interactiva de crecimiento descriptivo (CU-03 / RF-02).
 * Renderiza ejes legibles, puntos tocables, estado vacío (0 mediciones),
 * punto único de referencia (1 medición) y curva descriptiva propia (>= 2 mediciones).
 * SIN curvas OMS, percentiles ni Z-score.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutChangeEvent,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient as SvgLinearGradient,
  Path,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import {
  PuntoGraficaCrecimiento,
  SerieGraficaCrecimiento,
} from '../../domain/services/CrecimientoService';
import { useAdsTheme } from '../theme/ThemeContext';
import { AdsRadius, AdsSpacing, AdsTouchTarget, AdsTypography } from '../theme/tokens';
import {
  formatearFechaMedicion,
  formatearNumeroMedicion,
} from '../viewmodels/CrecimientoViewModel';
import { AdsButton } from './AdsButton';
import { AdsCard } from './AdsCard';
import { AdsIcon } from './AdsIcon';

export interface GrowthChartProps {
  serie: SerieGraficaCrecimiento;
  selectedPointId?: number | null;
  onSelectPoint?: (punto: PuntoGraficaCrecimiento) => void;
  onVerDetalle?: (punto: PuntoGraficaCrecimiento) => void;
  tieneMedicionesEnOtroPeriodo?: boolean;
  onLimpiarFiltro?: () => void;
  onRegistrarPrimera?: () => void;
  height?: number;
}

interface CoordPoint {
  x: number;
  y: number;
  punto: PuntoGraficaCrecimiento;
}

const CHART_PADDING = {
  top: 20,
  right: 18,
  bottom: 34,
  left: 46,
} as const;

function calcularRangoEjeY(valores: number[]): { minY: number; maxY: number; ticks: number[] } {
  const minRaw = Math.min(...valores);
  const maxRaw = Math.max(...valores);
  const span = maxRaw - minRaw;

  let padding = span * 0.22;
  if (span === 0) {
    padding = Math.max(Math.abs(minRaw) * 0.12, 1);
  } else if (padding < 0.3) {
    padding = 0.3;
  }

  const minY = Math.max(0, minRaw - padding);
  const maxY = maxRaw + padding;
  const rango = maxY - minY || 1;

  const ticks = [0, 1, 2, 3].map((idx) => {
    const ratio = idx / 3;
    return minY + rango * ratio;
  });

  return { minY, maxY, ticks };
}

/**
 * Traza una curva suave sin sobreoscilación usando tangentes acotadas (estilo monótono).
 */
function construirRutaCurva(coords: CoordPoint[]): string {
  if (coords.length === 0) {
    return '';
  }
  if (coords.length === 1) {
    return `M ${coords[0].x} ${coords[0].y}`;
  }
  if (coords.length === 2) {
    return `M ${coords[0].x} ${coords[0].y} L ${coords[1].x} ${coords[1].y}`;
  }

  const n = coords.length;
  const slopes: number[] = new Array(n).fill(0);

  for (let i = 0; i < n - 1; i += 1) {
    const dx = coords[i + 1].x - coords[i].x;
    const dy = coords[i + 1].y - coords[i].y;
    slopes[i] = dx !== 0 ? dy / dx : 0;
  }

  const tangents: number[] = new Array(n).fill(0);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];

  for (let i = 1; i < n - 1; i += 1) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      tangents[i] = 0;
    } else {
      tangents[i] = (slopes[i - 1] + slopes[i]) / 2;
    }
  }

  let path = `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const dx = (p1.x - p0.x) / 3;
    const c1x = p0.x + dx;
    const c1y = p0.y + tangents[i] * dx;
    const c2x = p1.x - dx;
    const c2y = p1.y - tangents[i + 1] * dx;
    path += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }

  return path;
}

function seleccionarIndicesEtiquetasX(total: number): number[] {
  if (total <= 1) {
    return total === 1 ? [0] : [];
  }
  if (total <= 4) {
    return Array.from({ length: total }, (_, idx) => idx);
  }
  const ultimo = total - 1;
  const mid1 = Math.round(ultimo / 3);
  const mid2 = Math.round((ultimo * 2) / 3);
  return Array.from(new Set([0, mid1, mid2, ultimo]));
}

export function GrowthChart({
  serie,
  selectedPointId,
  onSelectPoint,
  onVerDetalle,
  tieneMedicionesEnOtroPeriodo = false,
  onLimpiarFiltro,
  onRegistrarPrimera,
  height = 232,
}: GrowthChartProps) {
  const { colors, resolvedTheme } = useAdsTheme();
  const [chartWidth, setChartWidth] = useState<number>(320);
  const [internalSelectedId, setInternalSelectedId] = useState<number | null>(
    serie.ultimoPunto?.idMedicion ?? null
  );

  useEffect(() => {
    if (selectedPointId !== undefined) {
      return;
    }
    const existeActual = serie.puntos.some(
      (p) => p.idMedicion === internalSelectedId
    );
    if (!existeActual) {
      setInternalSelectedId(serie.ultimoPunto?.idMedicion ?? null);
    }
  }, [serie.puntos, serie.ultimoPunto, selectedPointId, internalSelectedId]);

  const activePointId =
    selectedPointId !== undefined ? selectedPointId : internalSelectedId;

  const selectedPoint = useMemo(() => {
    if (serie.puntos.length === 0) {
      return null;
    }
    return (
      serie.puntos.find((p) => p.idMedicion === activePointId) ??
      serie.ultimoPunto ??
      serie.puntos[serie.puntos.length - 1]
    );
  }, [serie.puntos, serie.ultimoPunto, activePointId]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const width = Math.round(event.nativeEvent.layout.width);
    if (width > 120 && width !== chartWidth) {
      setChartWidth(width);
    }
  };

  const handleSelectPoint = (punto: PuntoGraficaCrecimiento) => {
    if (selectedPointId === undefined) {
      setInternalSelectedId(punto.idMedicion);
    }
    onSelectPoint?.(punto);
  };

  const geometry = useMemo(() => {
    if (serie.puntos.length === 0) {
      return null;
    }

    const plotWidth = Math.max(
      chartWidth - CHART_PADDING.left - CHART_PADDING.right,
      100
    );
    const plotHeight = Math.max(
      height - CHART_PADDING.top - CHART_PADDING.bottom,
      100
    );

    const valores = serie.puntos.map((p) => p.valor);
    const { minY, maxY, ticks } = calcularRangoEjeY(valores);
    const rangoY = maxY - minY || 1;

    const coords: CoordPoint[] = serie.puntos.map((punto, index) => {
      const x =
        serie.puntos.length === 1
          ? CHART_PADDING.left + plotWidth / 2
          : CHART_PADDING.left +
            (index / (serie.puntos.length - 1)) * plotWidth;
      const ratioY = (punto.valor - minY) / rangoY;
      const y = CHART_PADDING.top + plotHeight - ratioY * plotHeight;
      return { x, y, punto };
    });

    const linePath = construirRutaCurva(coords);
    const baselineY = CHART_PADDING.top + plotHeight;
    const areaPath =
      coords.length >= 2
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(2)} ${baselineY.toFixed(2)} L ${coords[0].x.toFixed(2)} ${baselineY.toFixed(2)} Z`
        : '';

    const yTicks = ticks.map((valorTick) => {
      const ratio = (valorTick - minY) / rangoY;
      const y = CHART_PADDING.top + plotHeight - ratio * plotHeight;
      return {
        y,
        label: formatearNumeroMedicion(valorTick, serie.metrica === 'peso' ? 1 : 1),
      };
    });

    const xLabelIndices = seleccionarIndicesEtiquetasX(coords.length);

    return {
      plotWidth,
      plotHeight,
      baselineY,
      coords,
      linePath,
      areaPath,
      yTicks,
      xLabelIndices,
    };
  }, [serie.puntos, serie.metrica, chartWidth, height]);

  // Estado vacío (0 mediciones)
  if (serie.puntos.length === 0 || !geometry) {
    return (
      <AdsCard style={styles.card}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[AdsTypography.section, { color: colors.ink }]}>
              {serie.etiquetaMetrica} ({serie.unidad})
            </Text>
            <Text style={[AdsTypography.caption, { color: colors.muted }]}>
              Curva de evolución descriptiva
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.emptyBox,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          <View style={[styles.emptyIcon, { backgroundColor: colors.soft }]}>
            <AdsIcon name="chart" size={26} color={colors.primary} />
          </View>
          <Text
            style={[AdsTypography.section, { color: colors.ink, textAlign: 'center' }]}
          >
            {tieneMedicionesEnOtroPeriodo
              ? 'Sin mediciones en este periodo'
              : 'Aún no hay mediciones'}
          </Text>
          <Text
            style={[AdsTypography.body, { color: colors.muted, textAlign: 'center' }]}
          >
            {tieneMedicionesEnOtroPeriodo
              ? 'Amplía el periodo seleccionado para visualizar las mediciones registradas.'
              : 'Registra la primera medición somatométrica para comenzar a visualizar el crecimiento del infante.'}
          </Text>
          {tieneMedicionesEnOtroPeriodo && onLimpiarFiltro ? (
            <AdsButton
              title="Ver todo el historial"
              variant="secondary"
              onPress={onLimpiarFiltro}
              style={styles.emptyActionBtn}
            />
          ) : onRegistrarPrimera ? (
            <AdsButton
              title="Registrar medición"
              leftIcon="plus"
              onPress={onRegistrarPrimera}
              style={styles.emptyActionBtn}
            />
          ) : null}
        </View>

        <Text style={[AdsTypography.caption, styles.legendText, { color: colors.muted }]}>
          Gráfica descriptiva. No sustituye una valoración médica.
        </Text>
      </AdsCard>
    );
  }

  const singlePoint = serie.puntos.length === 1;
  const dotFill = resolvedTheme === 'dark' ? colors.background : colors.white;

  return (
    <AdsCard style={styles.card}>
      {/* Cabecera de la gráfica */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[AdsTypography.section, { color: colors.ink }]}>
            {serie.etiquetaMetrica} ({serie.unidad})
          </Text>
          <Text style={[AdsTypography.caption, { color: colors.muted }]}>
            {singlePoint
              ? '1 medición registrada · punto de referencia'
              : `${serie.puntos.length} mediciones registradas · toca un punto para ver detalle`}
          </Text>
        </View>
        {serie.minValor !== null && serie.maxValor !== null ? (
          <View style={[styles.rangeBadge, { backgroundColor: colors.soft }]}>
            <Text style={[AdsTypography.caption, { color: colors.primary, fontWeight: '600' }]}>
              {formatearNumeroMedicion(serie.minValor, 2)}–
              {formatearNumeroMedicion(serie.maxValor, 2)} {serie.unidad}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Lienzo SVG responsivo */}
      <View style={styles.svgContainer} onLayout={handleLayout}>
        <Svg width={chartWidth} height={height}>
          <Defs>
            <SvgLinearGradient id="adsGrowthArea" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={colors.primary} stopOpacity={0.28} />
              <Stop offset="100%" stopColor={colors.primary} stopOpacity={0.02} />
            </SvgLinearGradient>
          </Defs>

          {/* Rejilla horizontal y eje Y */}
          {geometry.yTicks.map((tick, idx) => (
            <G key={`y-tick-${idx}`}>
              <Line
                x1={CHART_PADDING.left}
                y1={tick.y}
                x2={chartWidth - CHART_PADDING.right}
                y2={tick.y}
                stroke={colors.border}
                strokeWidth={1}
                strokeDasharray={idx === 0 ? undefined : '4,4'}
              />
              <SvgText
                x={CHART_PADDING.left - 8}
                y={tick.y + 4}
                fill={colors.muted}
                fontSize={11}
                textAnchor="end"
              >
                {tick.label}
              </SvgText>
            </G>
          ))}

          {/* Línea de referencia horizontal para el estado de 1 solo punto */}
          {singlePoint ? (
            <Line
              x1={CHART_PADDING.left}
              y1={geometry.coords[0].y}
              x2={chartWidth - CHART_PADDING.right}
              y2={geometry.coords[0].y}
              stroke={colors.primary}
              strokeWidth={1.5}
              strokeDasharray="6,4"
              strokeOpacity={0.55}
            />
          ) : null}

          {/* Área bajo la curva y curva descriptiva (>= 2 mediciones) */}
          {!singlePoint && geometry.areaPath ? (
            <Path d={geometry.areaPath} fill="url(#adsGrowthArea)" />
          ) : null}
          {!singlePoint && geometry.linePath ? (
            <Path
              d={geometry.linePath}
              fill="none"
              stroke={colors.primary}
              strokeWidth={2.75}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          {/* Etiquetas del eje X */}
          {geometry.xLabelIndices.map((idx) => {
            const coord = geometry.coords[idx];
            if (!coord) {
              return null;
            }
            const textAnchor =
              geometry.coords.length === 1
                ? 'middle'
                : idx === 0
                  ? 'start'
                  : idx === geometry.coords.length - 1
                    ? 'end'
                    : 'middle';
            return (
              <SvgText
                key={`x-label-${coord.punto.idMedicion}`}
                x={coord.x}
                y={height - 10}
                fill={colors.muted}
                fontSize={10}
                textAnchor={textAnchor}
              >
                {coord.punto.etiquetaFecha}
              </SvgText>
            );
          })}

          {/* Puntos tocables */}
          {geometry.coords.map((coord) => {
            const isSelected = coord.punto.idMedicion === selectedPoint?.idMedicion;
            const nearRightEdge = !singlePoint && coord.x > chartWidth - CHART_PADDING.right - 28;
            const nearLeftEdge = !singlePoint && coord.x < CHART_PADDING.left + 28;
            const valueTextAnchor = nearRightEdge
              ? 'end'
              : nearLeftEdge
                ? 'start'
                : 'middle';
            const valueTextX = nearRightEdge
              ? Math.min(coord.x + 4, chartWidth - 6)
              : nearLeftEdge
                ? Math.max(coord.x - 4, CHART_PADDING.left)
                : coord.x;

            return (
              <G key={`pt-${coord.punto.idMedicion}`}>
                {isSelected ? (
                  <Circle
                    cx={coord.x}
                    cy={coord.y}
                    r={12}
                    fill={colors.primary}
                    fillOpacity={0.18}
                  />
                ) : null}
                <Circle
                  cx={coord.x}
                  cy={coord.y}
                  r={isSelected ? 6.5 : 4.5}
                  fill={isSelected ? colors.primary : dotFill}
                  stroke={colors.primary}
                  strokeWidth={2.5}
                />
                {singlePoint || isSelected ? (
                  <SvgText
                    x={valueTextX}
                    y={Math.max(coord.y - 12, 13)}
                    fill={colors.ink}
                    fontSize={11}
                    fontWeight="700"
                    textAnchor={valueTextAnchor}
                  >
                    {`${formatearNumeroMedicion(coord.punto.valor, 2)} ${serie.unidad}`}
                  </SvgText>
                ) : null}
                {/* Área táctil amplia para facilitar el toque */}
                <Circle
                  cx={coord.x}
                  cy={coord.y}
                  r={20}
                  fill="transparent"
                  onPress={() => handleSelectPoint(coord.punto)}
                />
              </G>
            );
          })}
        </Svg>
      </View>

      {/* Nota informativa cuando solo existe 1 medición */}
      {singlePoint ? (
        <View style={[styles.singlePointHint, { backgroundColor: colors.soft }]}>
          <AdsIcon name="info" size={16} color={colors.primary} />
          <Text style={[AdsTypography.caption, { color: colors.ink, flex: 1 }]}>
            Registra al menos 2 mediciones para trazar la línea descriptiva de evolución.
          </Text>
        </View>
      ) : null}

      {/* Tarjeta interactiva del punto seleccionado */}
      {selectedPoint ? (
        <View
          style={[
            styles.selectedCard,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          <View style={styles.selectedInfo}>
            <Text style={[AdsTypography.caption, { color: colors.muted }]}>
              {formatearFechaMedicion(selectedPoint.fechaMedicion)}
            </Text>
            <Text style={[AdsTypography.section, { color: colors.ink }]}>
              {formatearNumeroMedicion(selectedPoint.valor, 2)} {serie.unidad}
            </Text>
            <Text style={[AdsTypography.caption, { color: colors.muted }]}>
              Peso {formatearNumeroMedicion(selectedPoint.pesoKg, 2)} kg · Talla{' '}
              {formatearNumeroMedicion(selectedPoint.tallaCm, 2)} cm · P. cef.{' '}
              {formatearNumeroMedicion(selectedPoint.perimetroCefalicoCm, 2)} cm
            </Text>
          </View>

          {onVerDetalle ? (
            <TouchableOpacity
              onPress={() => onVerDetalle(selectedPoint)}
              accessibilityRole="button"
              accessibilityLabel={`Ver detalle de la medición del ${selectedPoint.fechaMedicion}`}
              style={[styles.detailPill, { backgroundColor: colors.soft }]}
            >
              <Text style={[AdsTypography.label, { color: colors.primary }]}>
                Detalle
              </Text>
              <AdsIcon name="right" size={16} color={colors.primary} />
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {/* Leyenda obligatoria */}
      <Text style={[AdsTypography.caption, styles.legendText, { color: colors.muted }]}>
        Gráfica descriptiva. No sustituye una valoración médica.
      </Text>
    </AdsCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: AdsSpacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: AdsSpacing.sm,
  },
  rangeBadge: {
    paddingHorizontal: AdsSpacing.sm,
    paddingVertical: AdsSpacing.xs,
    borderRadius: AdsRadius.pill,
  },
  svgContainer: {
    width: '100%',
    alignItems: 'center',
    overflow: 'hidden',
  },
  emptyBox: {
    borderRadius: AdsRadius.md,
    borderWidth: 1,
    padding: AdsSpacing.xl,
    alignItems: 'center',
    gap: AdsSpacing.sm,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: AdsSpacing.xs,
  },
  emptyActionBtn: {
    marginTop: AdsSpacing.xs,
  },
  singlePointHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.sm,
    padding: AdsSpacing.md,
    borderRadius: AdsRadius.md,
  },
  selectedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.md,
    padding: AdsSpacing.md,
    borderRadius: AdsRadius.md,
    borderWidth: 1,
  },
  selectedInfo: {
    flex: 1,
    gap: 2,
  },
  detailPill: {
    minHeight: AdsTouchTarget.minIOS,
    paddingHorizontal: AdsSpacing.md,
    borderRadius: AdsRadius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  legendText: {
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
