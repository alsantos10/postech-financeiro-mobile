import { useEffect, useState } from 'react';
import { SymbolView } from 'expo-symbols';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { InvestmentOverview } from '@/features/transactions/application/GetInvestmentOverview';
import { InvestmentProgressChart } from '@/features/transactions/presentation/InvestmentProgressChart';
import {
  AnalyticsChart,
  type AnalyticsChartRow,
} from '@/features/transactions/presentation/AnalyticsChart';
import { useAuth } from '@/shared/contexts/AuthContext';
import { useTransactionActions } from '@/shared/contexts/TransactionActionsContext';
import { colors } from '@/shared/theme/colors';

const EMPTY_OVERVIEW_STATE = {
  queryKey: '',
  data: null,
  error: null,
};

const CHART_COLORS = ['#004D61', '#2E7D32', '#D97706', '#7C3AED'] as const;

interface OverviewState {
  queryKey: string;
  data: InvestmentOverview | null;
  error: string | null;
}

function formatCurrency(amountCents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    amountCents / 100,
  );
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Não foi possível carregar os investimentos.';
}

function sumOperation(
  data: InvestmentOverview | null,
  operation: 'contributionCents' | 'redemptionCents' | 'yieldCents' | 'unclassifiedCents',
): number {
  return data?.rows.reduce((total, row) => total + row[operation], 0) ?? 0;
}

export default function InvestmentsScreen() {
  const { user } = useAuth();
  const { getInvestmentOverview, transactionCache } = useTransactionActions();
  const [overviewState, setOverviewState] = useState<OverviewState>(EMPTY_OVERVIEW_STATE);
  const [retryCount, setRetryCount] = useState(0);
  const queryKey = JSON.stringify([user?.uid, retryCount]);
  const currentOverview =
    overviewState.queryKey === queryKey ? overviewState : EMPTY_OVERVIEW_STATE;
  const loading = Boolean(user?.uid) && overviewState.queryKey !== queryKey;
  const lastUpdatedAt = user?.uid
    ? transactionCache.getLastUpdatedAt(user.uid, 'transactions')
    : null;

  const refreshOverview = () => {
    if (!user?.uid || loading) return;
    transactionCache.refresh(user.uid);
    setRetryCount((current) => current + 1);
  };

  useEffect(() => {
    if (!user?.uid) return;

    let active = true;
    getInvestmentOverview
      .execute(user.uid)
      .then((data) => {
        if (active) setOverviewState({ queryKey, data, error: null });
      })
      .catch((error: unknown) => {
        if (active) {
          setOverviewState({ queryKey, data: null, error: getErrorMessage(error) });
        }
      });

    return () => {
      active = false;
    };
  }, [getInvestmentOverview, queryKey, user?.uid]);

  const chartRows: AnalyticsChartRow[] =
    currentOverview.data?.rows
      .filter((row) => row.volumeCents > 0)
      .map((row, index) => ({
        key: row.subtype,
        label: row.subtype,
        series: [
          {
            key: 'volume',
            label: 'Volume movimentado',
            amountCents: row.volumeCents,
            color: CHART_COLORS[index % CHART_COLORS.length],
          },
        ],
      })) ?? [];
  const monthlyProgression = currentOverview.data?.monthlyProgression.slice(-12) ?? [];

  return (
    <SafeAreaView edges={['bottom']} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Investimentos</Text>
          <Pressable
            accessibilityLabel={loading ? 'Atualizando investimentos' : 'Atualizar investimentos'}
            accessibilityRole="button"
            accessibilityState={{ busy: loading, disabled: loading }}
            disabled={loading}
            onPress={refreshOverview}
            style={styles.refreshButton}>
            {loading ? (
              <ActivityIndicator
                accessibilityLabel="Atualizando investimentos"
                color={colors.primary}
                size="small"
              />
            ) : (
              <SymbolView
                name={{ ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' }}
                size={20}
                tintColor={colors.primary}
              />
            )}
          </Pressable>
        </View>
        <Text style={styles.subtitle}>Resumo das movimentações de investimento registradas.</Text>
        {lastUpdatedAt ? (
          <Text style={styles.lastUpdated}>
            Atualizado às{' '}
            {lastUpdatedAt.toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Volume movimentado</Text>
          {loading ? (
            <ActivityIndicator
              accessibilityLabel="Carregando investimentos"
              color={colors.primary}
              size="large"
              style={styles.loading}
            />
          ) : currentOverview.error ? (
            <View style={styles.errorState}>
              <Text accessibilityRole="alert" style={styles.error}>
                {currentOverview.error}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={refreshOverview}
                style={styles.retryButton}>
                <Text style={styles.retryText}>Tentar novamente</Text>
              </Pressable>
            </View>
          ) : currentOverview.data ? (
            <>
              <Text style={styles.total}>{formatCurrency(currentOverview.data.totalVolumeCents)}</Text>
              <View style={styles.operationTotals}>
                <OperationTotal
                  label="Aplicações"
                  value={sumOperation(currentOverview.data, 'contributionCents')}
                />
                <OperationTotal
                  label="Resgates"
                  value={sumOperation(currentOverview.data, 'redemptionCents')}
                />
                <OperationTotal
                  label="Rendimentos"
                  value={sumOperation(currentOverview.data, 'yieldCents')}
                />
                {sumOperation(currentOverview.data, 'unclassifiedCents') > 0 ? (
                  <OperationTotal
                    label="Histórico sem operação"
                    value={sumOperation(currentOverview.data, 'unclassifiedCents')}
                  />
                ) : null}
              </View>
              <Text style={styles.disclaimer}>
                Aplicações, resgates e rendimentos são somados; este volume não representa o valor
                atual da carteira.
              </Text>
            </>
          ) : (
            <Text style={styles.empty}>Entre na sua conta para visualizar os investimentos.</Text>
          )}
        </View>

        {!loading && !currentOverview.error && currentOverview.data ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Evolução líquida acumulada — últimos 12 meses</Text>
            <Text style={styles.disclaimer}>
              Aplicações e rendimentos aumentam o acumulado; resgates reduzem. O cálculo considera
              o histórico disponível e não representa a cotação ou o valor de mercado.
            </Text>
            <InvestmentProgressChart
              formatCurrency={formatCurrency}
              points={monthlyProgression}
            />
          </View>
        ) : null}

        {!loading && !currentOverview.error && currentOverview.data ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Movimentação por modalidade</Text>
            {chartRows.length > 0 ? (
              <AnalyticsChart rows={chartRows} formatCurrency={formatCurrency} />
            ) : (
              <Text style={styles.empty}>Nenhuma movimentação de investimento registrada.</Text>
            )}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function OperationTotal({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.operationRow}>
      <Text style={styles.operationLabel}>{label}</Text>
      <Text style={styles.operationValue}>{formatCurrency(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: 16,
    padding: 20,
    paddingBottom: 36,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  titleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  title: {
    color: colors.primary,
    fontSize: 24,
    fontWeight: '700',
  },
  refreshButton: {
    alignItems: 'center',
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  lastUpdated: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    elevation: 2,
    gap: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  total: {
    color: colors.primary,
    fontSize: 26,
    fontWeight: '700',
  },
  operationTotals: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    gap: 10,
    paddingTop: 12,
  },
  operationRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  operationLabel: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  operationValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  disclaimer: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  loading: {
    paddingVertical: 24,
  },
  errorState: {
    gap: 12,
  },
  error: {
    color: colors.error,
    fontSize: 14,
  },
  retryButton: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  retryText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  empty: {
    color: colors.textSecondary,
    fontSize: 14,
    paddingVertical: 12,
  },
});
