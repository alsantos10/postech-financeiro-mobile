import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type {
  InvestmentAnalyticsRow,
  MonthlyCashFlowAnalyticsRow,
  OutflowCategoryAnalyticsRow,
  TransferAnalyticsRow,
  TransactionAnalytics,
} from '@/features/transactions/application/GetTransactionAnalytics';
import {
  isTransactionCategory,
  TRANSACTION_TYPES,
  type Transaction,
  type TransactionCategory,
} from '@/features/transactions/domain/Transaction';
import {
  DEFAULT_TRANSACTION_PAGE_SIZE,
  type TransactionCursor,
  type TransactionFilters,
} from '@/features/transactions/domain/TransactionQuery';
import {
  formatTransactionDate,
  getTransactionDateBounds,
} from '@/features/transactions/domain/transactionDates';
import {
  AnalyticsChart,
  type AnalyticsChartRow,
  type AnalyticsChartSeries,
} from '@/features/transactions/presentation/AnalyticsChart';
import {
  TRANSACTION_CATEGORY_LABELS,
  TRANSACTION_CATEGORY_OPTIONS,
  TRANSACTION_OPERATION_LABELS,
} from '@/features/transactions/presentation/transactionLabels';
import { StyledPicker } from '@/shared/components/StyledPicker';
import { useAuth } from '@/shared/contexts/AuthContext';
import { useTransactionActions } from '@/shared/contexts/TransactionActionsContext';
import { colors } from '@/shared/theme/colors';

type AnalyticsView = 'transfers' | 'investments' | 'categories' | 'monthly';

const VIEW_OPTIONS: { value: AnalyticsView; label: string }[] = [
  { value: 'transfers', label: 'Transferências por meio' },
  { value: 'investments', label: 'Investimentos por modalidade' },
  { value: 'categories', label: 'Saídas por categoria' },
  { value: 'monthly', label: 'Entradas e saídas mensais' },
];

const PERIOD_OPTIONS = [
  { months: 1, label: '1 mês' },
  { months: 3, label: '3 meses' },
  { months: 6, label: '6 meses' },
  { months: 12, label: '12 meses' },
] as const;

const CHART_COLORS = {
  inflow: '#2E7D32',
  outflow: '#E53935',
  received: '#007A8A',
  yield: '#F59E0B',
  unclassified: '#6B7280',
} as const;

interface AnalyticsState {
  queryKey: string;
  data: TransactionAnalytics | null;
  error: string | null;
}

interface StatementState {
  queryKey: string;
  items: Transaction[];
  cursor: TransactionCursor | null;
  loadingMore: boolean;
  error: string | null;
}

const EMPTY_ANALYTICS: AnalyticsState = {
  queryKey: '',
  data: null,
  error: null,
};

const EMPTY_STATEMENT: StatementState = {
  queryKey: '',
  items: [],
  cursor: null,
  loadingMore: false,
  error: null,
};

function isAnalyticsView(value: string): value is AnalyticsView {
  return VIEW_OPTIONS.some((option) => option.value === value);
}

function createPeriodRange(months: number, referenceDate: Date) {
  const { minimumDate, maximumDate } = getTransactionDateBounds(referenceDate);
  const fromDate = new Date(maximumDate.getFullYear(), maximumDate.getMonth(), 1);
  fromDate.setMonth(fromDate.getMonth() - months + 1);

  return {
    fromDate: fromDate < minimumDate ? minimumDate : fromDate,
    toDate: maximumDate,
  };
}

function formatCurrency(amountCents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    amountCents / 100,
  );
}

function getErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return 'Não foi possível carregar as estatísticas.';

  const code = 'code' in error && typeof error.code === 'string' ? error.code : undefined;
  if (code === 'failed-precondition' && error.message.toLowerCase().includes('index')) {
    return 'Este filtro exige um índice do Firestore. Publique os índices definidos no projeto.';
  }

  return error.message;
}

function createSeries(
  key: string,
  label: string,
  amountCents: number,
  color: string,
): AnalyticsChartSeries {
  return { key, label, amountCents, color };
}

function createChartRows(
  view: AnalyticsView,
  transfers: TransferAnalyticsRow[],
  investments: InvestmentAnalyticsRow[],
  categories: OutflowCategoryAnalyticsRow[],
  monthly: MonthlyCashFlowAnalyticsRow[],
): AnalyticsChartRow[] {
  if (view === 'transfers') {
    return transfers
      .filter((row) => row.sentCents > 0 || row.receivedCents > 0)
      .map((row) => ({
        key: row.subtype,
        label: row.subtype,
        series: [
          createSeries('sent', 'Enviadas', row.sentCents, CHART_COLORS.outflow),
          createSeries('received', 'Recebidas', row.receivedCents, CHART_COLORS.received),
        ],
      }));
  }

  if (view === 'investments') {
    return investments
      .filter(
        (row) =>
          row.contributionCents > 0 ||
          row.redemptionCents > 0 ||
          row.yieldCents > 0 ||
          row.unclassifiedCents > 0,
      )
      .map((row) => ({
        key: row.subtype,
        label: row.subtype,
        series: [
          createSeries(
            'contribution',
            'Aplicações',
            row.contributionCents,
            CHART_COLORS.outflow,
          ),
          createSeries(
            'redemption',
            'Resgates',
            row.redemptionCents,
            CHART_COLORS.inflow,
          ),
          createSeries('yield', 'Rendimentos', row.yieldCents, CHART_COLORS.yield),
          createSeries(
            'unclassified',
            'Histórico sem operação',
            row.unclassifiedCents,
            CHART_COLORS.unclassified,
          ),
        ],
      }));
  }

  if (view === 'categories') {
    return categories.map((row) => ({
      key: row.category ?? 'uncategorized',
      label: row.category ? TRANSACTION_CATEGORY_LABELS[row.category] : 'Sem categoria (histórico)',
      series: [createSeries('outflow', 'Saídas', row.amountCents, CHART_COLORS.outflow)],
    }));
  }

  return monthly
    .filter((row) => row.inflowCents > 0 || row.outflowCents > 0)
    .map((row) => ({
      key: row.key,
      label: row.label,
      series: [
        createSeries('inflow', 'Entradas', row.inflowCents, CHART_COLORS.inflow),
        createSeries('outflow', 'Saídas', row.outflowCents, CHART_COLORS.outflow),
      ],
    }));
}

function getLegend(view: AnalyticsView): Omit<AnalyticsChartSeries, 'amountCents'>[] {
  if (view === 'transfers') {
    return [
      { key: 'sent', label: 'Enviadas', color: CHART_COLORS.outflow },
      { key: 'received', label: 'Recebidas', color: CHART_COLORS.received },
    ];
  }
  if (view === 'investments') {
    return [
      { key: 'contribution', label: 'Aplicações', color: CHART_COLORS.outflow },
      { key: 'redemption', label: 'Resgates', color: CHART_COLORS.inflow },
      { key: 'yield', label: 'Rendimentos', color: CHART_COLORS.yield },
      { key: 'unclassified', label: 'Histórico sem operação', color: CHART_COLORS.unclassified },
    ];
  }
  if (view === 'categories') {
    return [{ key: 'outflow', label: 'Saídas', color: CHART_COLORS.outflow }];
  }
  return [
    { key: 'inflow', label: 'Entradas', color: CHART_COLORS.inflow },
    { key: 'outflow', label: 'Saídas', color: CHART_COLORS.outflow },
  ];
}

function getViewTitle(view: AnalyticsView): string {
  return VIEW_OPTIONS.find((option) => option.value === view)?.label ?? '';
}

function getStatementTitle(
  view: AnalyticsView,
  selectedCategory: TransactionCategory | null,
): string {
  if (view === 'transfers') return 'Extrato de transferências';
  if (view === 'investments') return 'Extrato de investimentos';
  if (view === 'categories') {
    return selectedCategory
      ? `Extrato da categoria: ${TRANSACTION_CATEGORY_LABELS[selectedCategory]}`
      : 'Extrato por categoria';
  }
  return 'Extrato de entradas e saídas mensais';
}

function getTransactionDetails(transaction: Transaction): string {
  const operation = transaction.operation
    ? TRANSACTION_OPERATION_LABELS[transaction.operation]
    : undefined;
  const category = transaction.category
    ? TRANSACTION_CATEGORY_LABELS[transaction.category]
    : undefined;
  const details = [
    transaction.subtype,
    operation,
    category,
    formatTransactionDate(transaction.transactionDate),
  ].filter(Boolean);
  return details.join(' · ');
}

export default function StatisticsScreen() {
  const { user } = useAuth();
  const { getTransactionAnalytics, listTransactions, transactionCache } =
    useTransactionActions();
  const [referenceDate] = useState(() => new Date());
  const [periodMonths, setPeriodMonths] = useState<number>(3);
  const [view, setView] = useState<AnalyticsView>('transfers');
  const [selectedCategory, setSelectedCategory] = useState<TransactionCategory | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [analyticsState, setAnalyticsState] = useState(EMPTY_ANALYTICS);
  const [statementState, setStatementState] = useState(EMPTY_STATEMENT);
  const chartOpacity = useRef(new Animated.Value(1)).current;
  const loadMoreInProgress = useRef<string | null>(null);
  const periodRange = useMemo(
    () => createPeriodRange(periodMonths, referenceDate),
    [periodMonths, referenceDate],
  );
  const analyticsKey = JSON.stringify([
    user?.uid,
    refreshVersion,
    periodRange.fromDate.getTime(),
    periodRange.toDate.getTime(),
  ]);
  const currentAnalytics =
    analyticsState.queryKey === analyticsKey ? analyticsState : EMPTY_ANALYTICS;
  const analyticsLoading = Boolean(user?.uid) && analyticsState.queryKey !== analyticsKey;

  const statementFilters = useMemo<TransactionFilters | null>(() => {
    if (view === 'categories') {
      if (!selectedCategory) return null;
      return { category: selectedCategory, ...periodRange };
    }
    if (view === 'transfers') {
      return { type: TRANSACTION_TYPES.TRANSFER, ...periodRange };
    }
    if (view === 'investments') {
      return { type: TRANSACTION_TYPES.INVESTMENT, ...periodRange };
    }
    return periodRange;
  }, [periodRange, selectedCategory, view]);
  const statementKey = JSON.stringify([
    user?.uid,
    refreshVersion,
    view,
    selectedCategory,
    periodRange.fromDate.getTime(),
    periodRange.toDate.getTime(),
  ]);
  const currentStatement =
    statementState.queryKey === statementKey ? statementState : EMPTY_STATEMENT;
  const statementLoading =
    Boolean(user?.uid) && statementFilters !== null && statementState.queryKey !== statementKey;

  useEffect(() => {
    chartOpacity.setValue(0);
    const animation = Animated.timing(chartOpacity, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [chartOpacity, view]);

  useEffect(() => {
    if (!user?.uid) return;

    let active = true;
    getTransactionAnalytics
      .execute({ userId: user.uid, ...periodRange })
      .then((data) => {
        if (active) setAnalyticsState({ queryKey: analyticsKey, data, error: null });
      })
      .catch((error: unknown) => {
        if (active) {
          setAnalyticsState({
            queryKey: analyticsKey,
            data: null,
            error: getErrorMessage(error),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [analyticsKey, getTransactionAnalytics, periodRange, user?.uid]);

  useEffect(() => {
    if (!user?.uid || !statementFilters) {
      setStatementState({
        queryKey: statementKey,
        items: [],
        cursor: null,
        loadingMore: false,
        error: null,
      });
      return;
    }

    let active = true;
    listTransactions
      .execute({
        userId: user.uid,
        filters: statementFilters,
        pageSize: DEFAULT_TRANSACTION_PAGE_SIZE,
      })
      .then((page) => {
        if (!active) return;
        setStatementState({
          queryKey: statementKey,
          items: page.items,
          cursor: page.nextCursor,
          loadingMore: false,
          error: null,
        });
      })
      .catch((error: unknown) => {
        if (active) {
          setStatementState({
            queryKey: statementKey,
            items: [],
            cursor: null,
            loadingMore: false,
            error: getErrorMessage(error),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [listTransactions, statementFilters, statementKey, user?.uid]);

  const loadMore = async () => {
    if (
      !user?.uid ||
      !statementFilters ||
      !currentStatement.cursor ||
      loadMoreInProgress.current === statementKey
    ) {
      return;
    }

    loadMoreInProgress.current = statementKey;
    setStatementState((current) =>
      current.queryKey === statementKey ? { ...current, loadingMore: true, error: null } : current,
    );
    try {
      const page = await listTransactions.execute({
        userId: user.uid,
        filters: statementFilters,
        pageSize: DEFAULT_TRANSACTION_PAGE_SIZE,
        cursor: currentStatement.cursor,
      });
      setStatementState((current) =>
        current.queryKey === statementKey
          ? {
              queryKey: statementKey,
              items: [...current.items, ...page.items],
              cursor: page.nextCursor,
              loadingMore: false,
              error: null,
            }
          : current,
      );
    } catch (error) {
      setStatementState((current) =>
        current.queryKey === statementKey
          ? { ...current, loadingMore: false, error: getErrorMessage(error) }
          : current,
      );
    } finally {
      loadMoreInProgress.current = null;
    }
  };

  const analytics = currentAnalytics.data;
  const chartRows = analytics
    ? createChartRows(
        view,
        analytics.transfers,
        analytics.investments,
        analytics.outflowsByCategory,
        analytics.monthlyCashFlow,
      )
    : [];
  const legend = getLegend(view);
  const periodLabel = `${formatTransactionDate(periodRange.fromDate)} a ${formatTransactionDate(
    periodRange.toDate,
  )}`;
  const isRefreshing = analyticsLoading || statementLoading;
  const lastUpdatedAt = user?.uid
    ? transactionCache.getLastUpdatedAt(user.uid, 'transactions')
    : null;
  const refreshStatistics = () => {
    if (!user?.uid || isRefreshing) return;
    transactionCache.refresh(user.uid);
    setRefreshVersion((version) => version + 1);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          <Text style={styles.title}>Estatísticas</Text>
          <Pressable
            accessibilityLabel={
              isRefreshing ? 'Atualizando estatísticas' : 'Atualizar estatísticas'
            }
            accessibilityRole="button"
            accessibilityState={{ busy: isRefreshing, disabled: isRefreshing }}
            disabled={isRefreshing}
            onPress={refreshStatistics}
            style={styles.refreshButton}>
            {isRefreshing ? (
              <ActivityIndicator
                accessibilityLabel="Atualizando estatísticas"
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
        <Text style={styles.subtitle}>Explore a movimentação da sua conta por período.</Text>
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
          <Text style={styles.sectionTitle}>Período</Text>
          <View accessibilityRole="radiogroup" style={styles.periodOptions}>
            {PERIOD_OPTIONS.map((option) => (
              <Pressable
                key={option.months}
                accessibilityRole="radio"
                accessibilityState={{ checked: periodMonths === option.months }}
                onPress={() => setPeriodMonths(option.months)}
                style={[
                  styles.periodButton,
                  periodMonths === option.months && styles.periodButtonSelected,
                ]}>
                <Text
                  style={[
                    styles.periodButtonText,
                    periodMonths === option.months && styles.periodButtonTextSelected,
                  ]}>
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.periodLabel}>{periodLabel}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Visão</Text>
          <View style={styles.pickerContainer}>
            <StyledPicker
              accessibilityLabel="Selecionar gráfico"
              onValueChange={(value: string) => {
                if (isAnalyticsView(value)) setView(value);
              }}
              selectedValue={view}>
              {VIEW_OPTIONS.map((option) => (
                <StyledPicker.Item key={option.value} label={option.label} value={option.value} />
              ))}
            </StyledPicker>
          </View>
          {view === 'categories' ? (
            <View style={styles.categorySelector}>
              <Text style={styles.fieldLabel}>Categoria do extrato</Text>
              <View style={styles.pickerContainer}>
                <StyledPicker
                  accessibilityLabel="Selecionar categoria do extrato"
                  onValueChange={(value: string) => {
                    setSelectedCategory(isTransactionCategory(value) ? value : null);
                  }}
                  selectedValue={selectedCategory ?? ''}>
                  <StyledPicker.Item label="Selecione uma categoria" value="" />
                  {TRANSACTION_CATEGORY_OPTIONS.map((option) => (
                    <StyledPicker.Item key={option.value} label={option.label} value={option.value} />
                  ))}
                </StyledPicker>
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{getViewTitle(view)}</Text>
          <Text style={styles.chartDescription}>
            {view === 'transfers'
              ? 'Transferências enviadas e recebidas aparecem separadas.'
              : view === 'investments'
                ? 'Aplicações, resgates e rendimentos são apresentados sem compensação entre si.'
                : view === 'categories'
                  ? 'Pagamentos e transferências enviadas são agrupados pela categoria. Registros antigos sem categoria aparecem separados.'
                  : 'Entradas e saídas são totais separados, não um saldo líquido.'}
          </Text>
          {analyticsLoading ? (
            <ActivityIndicator
              accessibilityLabel="Carregando estatísticas"
              color={colors.primary}
              size="large"
              style={styles.loading}
            />
          ) : currentAnalytics.error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {currentAnalytics.error}
            </Text>
          ) : analytics ? (
            <Animated.View style={{ opacity: chartOpacity }}>
              <View style={styles.legend}>
                {legend.map((item) => (
                  <View key={item.key} style={styles.legendItem}>
                    <View style={[styles.legendColor, { backgroundColor: item.color }]} />
                    <Text style={styles.legendLabel}>{item.label}</Text>
                  </View>
                ))}
              </View>
              <AnalyticsChart rows={chartRows} formatCurrency={formatCurrency} />
            </Animated.View>
          ) : (
            <Text style={styles.empty}>Nenhum dado disponível.</Text>
          )}
        </View>

        <View style={styles.statementSection}>
          <Text style={styles.sectionTitle}>{getStatementTitle(view, selectedCategory)}</Text>
          {view === 'categories' && !selectedCategory ? (
            <Text style={styles.empty}>Selecione uma categoria para consultar o extrato.</Text>
          ) : statementLoading ? (
            <View style={styles.loading}>
              <ActivityIndicator
                accessibilityLabel="Carregando extrato"
                color={colors.primary}
                size="small"
              />
            </View>
          ) : currentStatement.error && currentStatement.items.length === 0 ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {currentStatement.error}
            </Text>
          ) : currentStatement.items.length === 0 ? (
            <Text style={styles.empty}>Nenhuma movimentação encontrada neste período.</Text>
          ) : (
            <View style={styles.statementCard}>
              {currentStatement.items.map((transaction, index) => (
                <Pressable
                  key={transaction.id}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname: '/(app)/transaction/[id]',
                      params: { id: transaction.id },
                    })
                  }
                  style={[styles.transactionRow, index > 0 && styles.transactionRowSeparated]}>
                  <View style={styles.transactionDetails}>
                    <Text numberOfLines={1} style={styles.transactionDescription}>
                      {transaction.description}
                    </Text>
                    <Text numberOfLines={1} style={styles.transactionSubtitle}>
                      {getTransactionDetails(transaction)}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.transactionAmount,
                      transaction.direction === 'inflow' ? styles.inflow : styles.outflow,
                    ]}>
                    {transaction.direction === 'inflow' ? '+' : '−'}
                    {formatCurrency(transaction.amountCents)}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          {currentStatement.error && currentStatement.items.length > 0 ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {currentStatement.error}
            </Text>
          ) : null}
          {currentStatement.cursor ? (
            <Pressable
              accessibilityRole="button"
              disabled={currentStatement.loadingMore}
              onPress={() => void loadMore()}
              style={styles.loadMoreButton}>
              {currentStatement.loadingMore ? (
                <ActivityIndicator color={colors.primary} size="small" />
              ) : (
                <Text style={styles.loadMoreText}>Carregar mais</Text>
              )}
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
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
  title: {
    color: colors.primary,
    fontSize: 24,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    marginTop: -10,
  },
  heading: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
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
    marginBottom: 12,
  },
  periodOptions: {
    flexDirection: 'row',
    gap: 8,
  },
  periodButton: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    paddingHorizontal: 4,
    paddingVertical: 9,
  },
  periodButtonSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  periodButtonText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  periodButtonTextSelected: {
    color: colors.onPrimary,
  },
  periodLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 10,
  },
  pickerContainer: {
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
  },
  categorySelector: {
    gap: 8,
    marginTop: 12,
  },
  fieldLabel: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  chartDescription: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 16,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 18,
  },
  legendItem: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  legendColor: {
    borderRadius: 4,
    height: 10,
    width: 10,
  },
  legendLabel: {
    color: colors.textSecondary,
    fontSize: 11,
  },
  loading: {
    paddingVertical: 24,
  },
  error: {
    color: colors.error,
    fontSize: 14,
    paddingVertical: 12,
  },
  empty: {
    color: colors.textSecondary,
    fontSize: 14,
    paddingVertical: 20,
    textAlign: 'center',
  },
  statementSection: {
    gap: 10,
  },
  statementCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  transactionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    minHeight: 68,
    paddingVertical: 12,
  },
  transactionRowSeparated: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  transactionDetails: {
    flex: 1,
    gap: 4,
  },
  transactionDescription: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  transactionSubtitle: {
    color: colors.textSecondary,
    fontSize: 11,
  },
  transactionAmount: {
    fontSize: 12,
    fontWeight: '700',
  },
  inflow: {
    color: CHART_COLORS.inflow,
  },
  outflow: {
    color: CHART_COLORS.outflow,
  },
  loadMoreButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.primary,
    borderRadius: 8,
    borderWidth: 1,
    minHeight: 44,
    justifyContent: 'center',
    marginTop: 4,
  },
  loadMoreText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
});
