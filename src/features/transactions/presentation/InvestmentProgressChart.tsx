import Svg, {
  Circle,
  Line,
  Polyline,
  Text as SvgText,
} from 'react-native-svg';
import { StyleSheet, Text, View } from 'react-native';

import type { InvestmentMonthlyProgressionPoint } from '@/features/transactions/application/GetInvestmentOverview';
import { colors } from '@/shared/theme/colors';

interface InvestmentProgressChartProps {
  points: InvestmentMonthlyProgressionPoint[];
  formatCurrency: (amountCents: number) => string;
}

const CHART_WIDTH = 320;
const CHART_HEIGHT = 190;
const PLOT_LEFT = 10;
const PLOT_RIGHT = 10;
const PLOT_TOP = 14;
const PLOT_BOTTOM = 30;
const PLOT_WIDTH = CHART_WIDTH - PLOT_LEFT - PLOT_RIGHT;
const PLOT_HEIGHT = CHART_HEIGHT - PLOT_TOP - PLOT_BOTTOM;

function getLabelIndexes(length: number): number[] {
  if (length <= 4) return Array.from({ length }, (_, index) => index);

  const indexes = [0];
  const step = Math.max(1, Math.floor((length - 1) / 3));
  for (let index = step; index < length - 1; index += step) {
    indexes.push(index);
  }
  indexes.push(length - 1);
  return indexes;
}

export function InvestmentProgressChart({
  points,
  formatCurrency,
}: InvestmentProgressChartProps) {
  if (points.length === 0) {
    return (
      <Text style={styles.empty}>
        Não há aplicações, resgates ou rendimentos classificados para traçar a evolução.
      </Text>
    );
  }

  const values = points.map(({ cumulativeNetCents }) => cumulativeNetCents);
  let minimum = Math.min(0, ...values);
  let maximum = Math.max(0, ...values);
  if (minimum === maximum) {
    minimum = -1;
    maximum = 1;
  }

  const range = maximum - minimum;
  const coordinates = points.map((point, index) => {
    const x =
      points.length === 1
        ? PLOT_LEFT + PLOT_WIDTH / 2
        : PLOT_LEFT + (index / (points.length - 1)) * PLOT_WIDTH;
    const y = PLOT_TOP + ((maximum - point.cumulativeNetCents) / range) * PLOT_HEIGHT;
    return { x, y };
  });
  const linePoints = coordinates.map(({ x, y }) => `${x},${y}`).join(' ');
  const zeroY = PLOT_TOP + (maximum / range) * PLOT_HEIGHT;
  const labels = getLabelIndexes(points.length);
  const accessibilityLabel = points
    .map(({ label, cumulativeNetCents }) => `${label}: ${formatCurrency(cumulativeNetCents)}`)
    .join('; ');

  return (
    <View style={styles.container}>
      <View style={styles.summaryRow}>
        <View>
          <Text style={styles.summaryLabel}>Primeiro mês</Text>
          <Text style={styles.summaryValue}>
            {formatCurrency(points[0].cumulativeNetCents)}
          </Text>
        </View>
        <View style={styles.currentSummary}>
          <Text style={styles.summaryLabel}>Mês atual</Text>
          <Text style={styles.summaryValue}>
            {formatCurrency(points[points.length - 1].cumulativeNetCents)}
          </Text>
        </View>
      </View>
      <View
        accessible
        accessibilityLabel={`Evolução líquida acumulada mensal: ${accessibilityLabel}`}
        accessibilityRole="image">
        <Svg height={CHART_HEIGHT} viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} width="100%">
          <Line
            stroke={colors.border}
            strokeWidth={1}
            x1={PLOT_LEFT}
            x2={CHART_WIDTH - PLOT_RIGHT}
            y1={zeroY}
            y2={zeroY}
          />
          {coordinates.length > 1 ? (
            <Polyline
              fill="none"
              points={linePoints}
              stroke={colors.primary}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={3}
            />
          ) : null}
          {coordinates.map(({ x, y }, index) => (
            <Circle
              key={points[index].key}
              cx={x}
              cy={y}
              fill={colors.accent}
              r={4}
            />
          ))}
          {labels.map((index) => {
            const anchor =
              index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle';
            return (
              <SvgText
                key={points[index].key}
                fill={colors.textSecondary}
                fontSize={10}
                textAnchor={anchor}
                x={coordinates[index].x}
                y={CHART_HEIGHT - 6}>
                {points[index].label}
              </SvgText>
            );
          })}
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  currentSummary: {
    alignItems: 'flex-end',
  },
  summaryLabel: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  summaryValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  empty: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
});
