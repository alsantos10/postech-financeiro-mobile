import Svg, { Rect } from 'react-native-svg';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/shared/theme/colors';

export interface AnalyticsChartSeries {
  key: string;
  label: string;
  amountCents: number;
  color: string;
}

export interface AnalyticsChartRow {
  key: string;
  label: string;
  series: AnalyticsChartSeries[];
}

interface AnalyticsChartProps {
  rows: AnalyticsChartRow[];
  formatCurrency: (amountCents: number) => string;
}

const CHART_WIDTH = 300;
const BAR_HEIGHT = 18;

export function AnalyticsChart({ rows, formatCurrency }: AnalyticsChartProps) {
  const maximumTotal = Math.max(
    1,
    ...rows.map((row) => row.series.reduce((total, series) => total + series.amountCents, 0)),
  );

  if (!rows.length) {
    return <Text style={styles.empty}>Nenhuma movimentação no período selecionado.</Text>;
  }

  return (
    <View style={styles.chart}>
      {rows.map((row) => {
        const total = row.series.reduce((sum, series) => sum + series.amountCents, 0);
        let offset = 0;

        return (
          <View
            key={row.key}
            accessible
            accessibilityLabel={`${row.label}: ${formatCurrency(total)}`}
            style={styles.row}>
            <View style={styles.rowHeader}>
              <Text numberOfLines={1} style={styles.label}>
                {row.label}
              </Text>
              <Text style={styles.amount}>{formatCurrency(total)}</Text>
            </View>
            <Svg height={BAR_HEIGHT} viewBox={`0 0 ${CHART_WIDTH} ${BAR_HEIGHT}`} width="100%">
              <Rect
                fill={colors.border}
                height={BAR_HEIGHT}
                rx={BAR_HEIGHT / 2}
                width={CHART_WIDTH}
                x={0}
                y={0}
              />
              {row.series.map((series) => {
                const width = (series.amountCents / maximumTotal) * CHART_WIDTH;
                const rect = (
                  <Rect
                    key={series.key}
                    fill={series.color}
                    height={BAR_HEIGHT}
                    rx={BAR_HEIGHT / 2}
                    width={width}
                    x={offset}
                    y={0}
                  />
                );
                offset += width;
                return rect;
              })}
            </Svg>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: {
    gap: 16,
  },
  row: {
    gap: 7,
  },
  rowHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    color: colors.text,
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    marginRight: 12,
  },
  amount: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  empty: {
    color: colors.textSecondary,
    fontSize: 14,
    paddingVertical: 24,
    textAlign: 'center',
  },
});
