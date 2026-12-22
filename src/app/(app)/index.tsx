import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  type Transaction,
} from '@/features/transactions/domain/Transaction';
import {
  formatTransactionDate,
  getTransactionDateBounds,
} from '@/features/transactions/domain/transactionDates';
import { DEFAULT_TRANSACTION_PAGE_SIZE } from '@/features/transactions/domain/TransactionQuery';
import { groupTransactionsByMonth } from '@/features/transactions/presentation/groupTransactionsByMonth';
import {
  TRANSACTION_CATEGORY_LABELS,
  TRANSACTION_OPERATION_LABELS,
  TRANSACTION_TYPE_LABELS,
} from '@/features/transactions/presentation/transactionLabels';
import { RecentTransactionsSync } from '@/shared/components/RecentTransactionsSync';
import { useAuth } from '@/shared/contexts/AuthContext';
import { useBalance } from '@/shared/contexts/BalanceContext';
import { useRecentTransactions } from '@/shared/contexts/RecentTransactionsContext';
import { useTransactionActions } from '@/shared/contexts/TransactionActionsContext';
import { colors } from '@/shared/theme/colors';

function formatCurrency(amountCents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    amountCents / 100,
  );
}

function formatUpdatedAt(date: Date): string {
  return `Atualizado às ${date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

function getTransactionDetails(transaction: Transaction): string {
  const typeLabel = TRANSACTION_TYPE_LABELS[transaction.type];
  const operation = transaction.operation
    ? TRANSACTION_OPERATION_LABELS[transaction.operation]
    : undefined;
  const category = transaction.category
    ? TRANSACTION_CATEGORY_LABELS[transaction.category]
    : undefined;
  return [
    typeLabel,
    transaction.subtype,
    operation,
    category,
    formatTransactionDate(transaction.transactionDate),
  ]
    .filter(Boolean)
    .join(' · ');
}

export default function HomeScreen() {
  const { user } = useAuth();
  const { listTransactions } = useTransactionActions();
  const {
    balanceCents,
    error,
    isLoading,
    lastUpdatedAt: balanceLastUpdatedAt,
    refreshBalance,
  } = useBalance();
  const {
    error: recentError,
    isLoading: isRecentLoading,
    lastUpdatedAt: transactionsLastUpdatedAt,
    transactions: recentTransactions,
    refreshRecentTransactions,
  } = useRecentTransactions();
  const [balanceVisible, setBalanceVisible] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const firstName = user?.displayName?.trim().split(/\s+/)[0];
  const transactionGroups = groupTransactionsByMonth(recentTransactions);
  const isHomeDataBusy = isRefreshing || isLoading || isRecentLoading;

  const refreshHome = async () => {
    if (isHomeDataBusy) return;
    setIsRefreshing(true);
    try {
      await Promise.all([refreshBalance(), refreshRecentTransactions({ invalidateCache: false })]);
    } finally {
      setIsRefreshing(false);
    }
  };

  const prefetchStatement = () => {
    if (!user?.uid) return;
    const { minimumDate, maximumDate } = getTransactionDateBounds();
    void listTransactions.execute({
      userId: user.uid,
      filters: { fromDate: minimumDate, toDate: maximumDate },
      pageSize: DEFAULT_TRANSACTION_PAGE_SIZE,
    }).catch(() => {
      console.warn('Não foi possível pré-carregar o extrato; tente novamente ao abri-lo.');
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <RecentTransactionsSync />
        <View style={styles.balanceCard}>
          <View style={styles.balanceHeader}>
            <Text style={styles.greeting}>Olá{firstName ? `, ${firstName}` : ''}!</Text>
            <Text style={styles.subtitle}>Bem-vindo ao seu espaço financeiro.</Text>
          </View>

          <View style={styles.balanceSection}>
            <View style={styles.balanceLabelRow}>
              <Text style={styles.balanceLabel}>Saldo</Text>
              <View style={styles.balanceActions}>
                <Pressable
                  accessibilityLabel={
                    isHomeDataBusy
                      ? 'Atualizando saldo e transações recentes'
                      : 'Atualizar saldo'
                  }
                  accessibilityRole="button"
                  accessibilityState={{
                    busy: isHomeDataBusy,
                    disabled: isHomeDataBusy,
                  }}
                  disabled={isHomeDataBusy}
                  onPress={() => void refreshHome()}
                  style={styles.visibilityButton}>
                  {isHomeDataBusy ? (
                    <ActivityIndicator
                      accessibilityLabel="Atualizando saldo e transações recentes"
                      color={colors.onPrimary}
                      size="small"
                    />
                  ) : (
                    <SymbolView
                      name={{ ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' }}
                      size={20}
                      tintColor={colors.onPrimary}
                    />
                  )}
                </Pressable>
                <Pressable
                  accessibilityLabel={balanceVisible ? 'Ocultar saldo' : 'Mostrar saldo'}
                  accessibilityRole="button"
                  onPress={() => setBalanceVisible((visible) => !visible)}
                  style={styles.visibilityButton}>
                  <SymbolView
                    name={{
                      ios: balanceVisible ? 'eye' : 'eye.slash',
                      android: balanceVisible ? 'visibility' : 'visibility_off',
                      web: balanceVisible ? 'visibility' : 'visibility_off',
                    }}
                    size={21}
                    tintColor={colors.onPrimary}
                  />
                </Pressable>
              </View>
            </View>
            <View style={styles.separator} />
            {isLoading && balanceCents === null ? (
              <Text style={styles.balanceStatus}>Carregando saldo...</Text>
            ) : error ? (
              <View style={styles.balanceError}>
                <Text accessibilityRole="alert" style={styles.balanceErrorText}>
                  {error}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void refreshBalance()}
                  style={styles.retryButton}>
                  <Text style={styles.retryButtonText}>Tentar novamente</Text>
                </Pressable>
              </View>
            ) : (
              <Text style={styles.balanceAmount}>
                {balanceCents === null
                  ? '—'
                  : balanceVisible
                    ? formatCurrency(balanceCents)
                    : 'R$ ••••••'}
              </Text>
            )}
            {balanceLastUpdatedAt ? (
              <Text style={styles.lastUpdated}>{formatUpdatedAt(balanceLastUpdatedAt)}</Text>
            ) : null}
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push({
              pathname: '/(app)/transaction/[id]',
              params: { id: 'new', formKey: String(Date.now()) },
            })
          }
          style={styles.primaryAction}>
          <Text style={styles.primaryActionText}>Nova transação</Text>
        </Pressable>

        <View style={styles.recentSection}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleBlock}>
              <Text style={styles.sectionTitle}>Transações recentes</Text>
              {transactionsLastUpdatedAt ? (
                <Text style={styles.lastUpdated}>
                  {formatUpdatedAt(transactionsLastUpdatedAt)}
                </Text>
              ) : null}
            </View>
            <View style={styles.sectionActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  isHomeDataBusy
                    ? 'Atualizando saldo e transações recentes'
                    : 'Atualizar transações recentes'
                }
                accessibilityState={{
                  busy: isHomeDataBusy,
                  disabled: isHomeDataBusy,
                }}
                disabled={isHomeDataBusy}
                onPress={() => void refreshHome()}
                style={styles.refreshButton}>
                {isHomeDataBusy ? (
                  <ActivityIndicator
                    accessibilityLabel="Atualizando saldo e transações recentes"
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
              <Pressable
                accessibilityRole="button"
                onHoverIn={prefetchStatement}
                onPressIn={prefetchStatement}
                onPress={() => router.push('/(app)/transactions')}
                style={styles.viewAllButton}>
                <Text style={styles.viewAllText}>Ver todas</Text>
              </Pressable>
            </View>
          </View>

          {isRecentLoading && recentTransactions.length === 0 ? (
            <View style={styles.recentLoading}>
              <Text style={styles.recentStatus}>Carregando transações...</Text>
              <ActivityIndicator
                accessibilityLabel="Carregando transações"
                color={colors.primary}
                size="small"
                testID="recent-transactions-loading"
              />
            </View>
          ) : recentError ? (
            <View style={styles.recentMessage}>
              <Text accessibilityRole="alert" style={styles.errorText}>
                {recentError}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => void refreshRecentTransactions()}
                style={styles.retryButton}>
                <Text style={styles.retryButtonText}>Tentar novamente</Text>
              </Pressable>
            </View>
          ) : transactionGroups.length === 0 ? (
            <Text style={styles.recentStatus}>Nenhuma transação encontrada.</Text>
          ) : (
            <View style={styles.monthGroups}>
              {transactionGroups.map((group) => (
                <View key={group.key} style={styles.monthSection}>
                  <Text style={styles.monthLabel}>{group.label}</Text>
                  <View style={styles.transactionCard}>
                    {group.transactions.map((transaction, index) => (
                      <Pressable
                        key={transaction.id}
                        accessibilityRole="button"
                        onPress={() =>
                          router.push({
                            pathname: '/(app)/transaction/[id]',
                            params: { id: transaction.id },
                          })
                        }
                        style={[
                          styles.transactionRow,
                          index > 0 && styles.transactionRowSeparated,
                        ]}>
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
                            transaction.direction === 'inflow'
                              ? styles.incomeAmount
                              : styles.expenseAmount,
                          ]}>
                          {transaction.direction === 'inflow' ? '+' : '-'}
                          {formatCurrency(transaction.amountCents)}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          )}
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
    gap: 18,
    padding: 24,
    paddingBottom: 36,
  },
  balanceCard: {
    backgroundColor: colors.primary,
    borderRadius: 18,
    gap: 30,
    padding: 22,
  },
  balanceHeader: {
    gap: 8,
  },
  greeting: {
    color: colors.onPrimary,
    fontSize: 22,
    fontWeight: '700',
  },
  subtitle: {
    color: '#E4F0F2',
    fontSize: 14,
  },
  balanceSection: {
    gap: 12,
  },
  balanceLabelRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  balanceActions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  balanceLabel: {
    color: colors.onPrimary,
    fontSize: 18,
    fontWeight: '600',
  },
  visibilityButton: {
    alignItems: 'center',
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  separator: {
    backgroundColor: '#B9D2D8',
    height: StyleSheet.hairlineWidth,
  },
  balanceAmount: {
    color: colors.onPrimary,
    fontSize: 32,
    fontWeight: '700',
  },
  balanceStatus: {
    color: '#E4F0F2',
    fontSize: 16,
    minHeight: 40,
    paddingVertical: 8,
  },
  balanceError: {
    gap: 8,
  },
  balanceErrorText: {
    color: '#FFE3E0',
    fontSize: 13,
    lineHeight: 19,
  },
  retryButton: {
    alignSelf: 'flex-start',
    minHeight: 40,
    justifyContent: 'center',
  },
  retryButtonText: {
    color: colors.onPrimary,
    fontSize: 14,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  primaryAction: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    borderRadius: 12,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 16,
  },
  primaryActionText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  recentSection: {
    gap: 14,
  },
  sectionHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
    width: '100%',
  },
  sectionTitleBlock: {
    flexShrink: 1,
    gap: 2,
  },
  sectionActions: {
    alignItems: 'flex-end',
    flexDirection: 'column',
    gap: 0,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  refreshButton: {
    alignItems: 'center',
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  viewAllButton: {
    justifyContent: 'center',
    minHeight: 40,
    paddingLeft: 8,
  },
  viewAllText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  lastUpdated: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  recentStatus: {
    color: colors.textSecondary,
    fontSize: 14,
    paddingVertical: 12,
  },
  recentLoading: {
    alignItems: 'center',
    gap: 4,
  },
  recentMessage: {
    gap: 6,
  },
  errorText: {
    color: colors.error,
    fontSize: 13,
    lineHeight: 19,
  },
  monthGroups: {
    gap: 16,
  },
  monthSection: {
    gap: 8,
  },
  monthLabel: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '700',
  },
  transactionCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  transactionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    minHeight: 68,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  transactionRowSeparated: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  transactionDetails: {
    flex: 1,
    gap: 5,
    minWidth: 0,
  },
  transactionDescription: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  transactionSubtitle: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  transactionAmount: {
    fontSize: 13,
    fontWeight: '700',
  },
  incomeAmount: {
    color: colors.primary,
  },
  expenseAmount: {
    color: colors.error,
  },
});
