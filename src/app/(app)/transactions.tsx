import DateTimePicker from '@react-native-community/datetimepicker';
import { SymbolView } from 'expo-symbols';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  INVESTMENT_SUBTYPES,
  isTransactionCategory,
  TRANSACTION_TYPES,
  TRANSFER_OPERATIONS,
  TRANSFER_SUBTYPES,
  type Transaction,
  type TransactionCategory,
  type TransactionOperation,
  type TransactionSubtype,
  type TransactionType,
} from '@/features/transactions/domain/Transaction';
import {
  INVESTMENT_OPERATION_OPTIONS,
  TRANSACTION_CATEGORY_LABELS,
  TRANSACTION_CATEGORY_OPTIONS,
  TRANSACTION_OPERATION_LABELS,
  TRANSACTION_TYPE_LABELS,
  TRANSACTION_TYPE_FILTER_OPTIONS,
  TRANSFER_OPERATION_OPTIONS,
} from '@/features/transactions/presentation/transactionLabels';
import {
  endOfTransactionDay,
  formatTransactionDate,
  getTransactionDateBounds,
  startOfTransactionDay,
} from '@/features/transactions/domain/transactionDates';
import {
  DEFAULT_TRANSACTION_PAGE_SIZE,
  type TransactionCursor,
  type TransactionFilters,
} from '@/features/transactions/domain/TransactionQuery';
import { PrimaryButton } from '@/shared/components/PrimaryButton';
import { useAuth } from '@/shared/contexts/AuthContext';
import { useBalance } from '@/shared/contexts/BalanceContext';
import { useRecentTransactions } from '@/shared/contexts/RecentTransactionsContext';
import { useReceiptActions } from '@/shared/contexts/ReceiptActionsContext';
import { useTransactionActions } from '@/shared/contexts/TransactionActionsContext';
import { colors } from '@/shared/theme/colors';
import { StyledPicker } from '@/shared/components/StyledPicker';

const OPERATION_OPTIONS = {
  [TRANSACTION_TYPES.DEPOSIT]: [],
  [TRANSACTION_TYPES.PAYMENT]: [],
  [TRANSACTION_TYPES.TRANSFER]: TRANSFER_OPERATION_OPTIONS,
  [TRANSACTION_TYPES.INVESTMENT]: INVESTMENT_OPERATION_OPTIONS,
};

function formatCurrency(amountCents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    amountCents / 100,
  );
}

function toErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return 'Não foi possível concluir a operação.';

  const code =
    'code' in error && typeof error.code === 'string' ? error.code : undefined;
  if (code === 'failed-precondition' && error.message.toLowerCase().includes('index')) {
    return 'Este filtro exige um índice do Firestore. Publique os índices definidos no projeto.';
  }

  return error.message;
}

interface TransactionListState {
  queryKey: string;
  items: Transaction[];
  cursor: TransactionCursor | null;
  lastUpdatedAt: Date | null;
  loadingMore: boolean;
  error: string | null;
}

const EMPTY_LIST_STATE: TransactionListState = {
  queryKey: '',
  items: [],
  cursor: null,
  lastUpdatedAt: null,
  loadingMore: false,
  error: null,
};

export default function TransactionsScreen() {
  const { user } = useAuth();
  const { refreshBalance } = useBalance();
  const { refreshRecentTransactions } = useRecentTransactions();
  const { deleteReceipt } = useReceiptActions();
  const { deleteTransaction, listTransactions, transactionCache } = useTransactionActions();
  const { refresh } = useLocalSearchParams<{ refresh?: string }>();
  const [defaultDateRange] = useState(() => {
    const { minimumDate, maximumDate } = getTransactionDateBounds();
    return {
      fromDate: minimumDate,
      toDate: startOfTransactionDay(maximumDate),
    };
  });
  const [filters, setFilters] = useState<TransactionFilters>(() => ({
    fromDate: defaultDateRange.fromDate,
    toDate: endOfTransactionDay(defaultDateRange.toDate),
  }));
  const [selectedType, setSelectedType] = useState<TransactionType | undefined>();
  const [selectedSubtype, setSelectedSubtype] = useState<TransactionSubtype | undefined>();
  const [selectedOperation, setSelectedOperation] = useState<TransactionOperation | undefined>();
  const [selectedCategory, setSelectedCategory] = useState<TransactionCategory | undefined>();
  const [fromDate, setFromDate] = useState<Date | undefined>(defaultDateRange.fromDate);
  const [toDate, setToDate] = useState<Date | undefined>(defaultDateRange.toDate);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [datePickerTarget, setDatePickerTarget] = useState<'from' | 'to' | null>(null);
  const [listState, setListState] = useState(EMPTY_LIST_STATE);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [transactionPendingDelete, setTransactionPendingDelete] = useState<Transaction | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const loadMoreInProgress = useRef<string | null>(null);
  const requestKey = JSON.stringify([
    user?.uid,
    refresh,
    refreshVersion,
    filters.type,
    filters.subtype,
    filters.operation,
    filters.category,
    filters.fromDate?.getTime(),
    filters.toDate?.getTime(),
  ]);
  const currentListState =
    listState.queryKey === requestKey ? listState : EMPTY_LIST_STATE;
  const loading = Boolean(user?.uid) && listState.queryKey !== requestKey;
  const subtypeOptions =
    selectedType === TRANSACTION_TYPES.INVESTMENT
      ? INVESTMENT_SUBTYPES
      : selectedType === TRANSACTION_TYPES.TRANSFER
        ? TRANSFER_SUBTYPES
        : [];
  const operationOptions = selectedType ? OPERATION_OPTIONS[selectedType] : [];
  const canFilterCategory =
    selectedType === undefined ||
    selectedType === TRANSACTION_TYPES.PAYMENT ||
    selectedType === TRANSACTION_TYPES.TRANSFER;
  const categoryFilterAllowed =
    canFilterCategory &&
    !(
      selectedType === TRANSACTION_TYPES.TRANSFER &&
      selectedOperation === TRANSFER_OPERATIONS.RECEIVED
    );
  const dateBounds = getTransactionDateBounds();
  const filterSummary = [
    filters.type ? TRANSACTION_TYPE_LABELS[filters.type] : 'Todos os tipos',
    filters.subtype,
    filters.operation ? TRANSACTION_OPERATION_LABELS[filters.operation] : undefined,
    filters.category ? TRANSACTION_CATEGORY_LABELS[filters.category] : undefined,
    filters.fromDate && filters.toDate
      ? `${formatTransactionDate(filters.fromDate)} a ${formatTransactionDate(filters.toDate)}`
      : 'Qualquer período',
  ]
    .filter(Boolean)
    .join(' · ');

  useEffect(() => {
    if (!user?.uid) return;

    let active = true;
    listTransactions
      .execute({
        userId: user.uid,
        filters,
        pageSize: DEFAULT_TRANSACTION_PAGE_SIZE,
      })
      .then((page) => {
        if (!active) return;
        setListState({
          queryKey: requestKey,
          items: page.items,
          cursor: page.nextCursor,
          lastUpdatedAt: transactionCache.getLastUpdatedAt(user.uid, 'transactions'),
          loadingMore: false,
          error: null,
        });
        setIsRefreshing(false);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setListState({
            queryKey: requestKey,
            items: [],
            cursor: null,
            lastUpdatedAt: transactionCache.getLastUpdatedAt(user.uid, 'transactions'),
            loadingMore: false,
            error: toErrorMessage(loadError),
          });
          setIsRefreshing(false);
        }
      });

    return () => {
      active = false;
    };
  }, [filters, listTransactions, requestKey, transactionCache, user?.uid]);

  const applyFilters = () => {
    try {
      setOperationError(null);
      if (fromDate && toDate && fromDate > toDate) {
        throw new Error('A data inicial deve ser anterior ou igual à data final.');
      }
      setFilters({
        ...(selectedType ? { type: selectedType } : {}),
        ...(selectedSubtype ? { subtype: selectedSubtype } : {}),
        ...(selectedOperation ? { operation: selectedOperation } : {}),
        ...(selectedCategory ? { category: selectedCategory } : {}),
        ...(fromDate ? { fromDate: startOfTransactionDay(fromDate) } : {}),
        ...(toDate ? { toDate: endOfTransactionDay(toDate) } : {}),
      });
      setFiltersExpanded(false);
    } catch (filterError) {
      setOperationError(toErrorMessage(filterError));
    }
  };

  const clearFilters = () => {
    setSelectedType(undefined);
    setSelectedSubtype(undefined);
    setSelectedOperation(undefined);
    setSelectedCategory(undefined);
    setFromDate(defaultDateRange.fromDate);
    setToDate(defaultDateRange.toDate);
    setFilters({
      fromDate: defaultDateRange.fromDate,
      toDate: endOfTransactionDay(defaultDateRange.toDate),
    });
    setOperationError(null);
    setFiltersExpanded(false);
  };

  const loadMore = async () => {
    const cursor = currentListState.cursor;
    if (
      !user?.uid ||
      !cursor ||
      loading ||
      loadMoreInProgress.current === requestKey
    ) {
      return;
    }

    loadMoreInProgress.current = requestKey;
    setListState((currentState) =>
      currentState.queryKey === requestKey
        ? { ...currentState, loadingMore: true, error: null }
        : currentState,
    );
    try {
      const page = await listTransactions.execute({
        userId: user.uid,
        filters,
        pageSize: DEFAULT_TRANSACTION_PAGE_SIZE,
        cursor,
      });
      setListState((currentState) =>
        currentState.queryKey === requestKey
          ? {
              ...currentState,
              items: [...currentState.items, ...page.items],
              cursor: page.nextCursor,
              lastUpdatedAt: transactionCache.getLastUpdatedAt(user.uid, 'transactions'),
              loadingMore: false,
            }
          : currentState,
      );
    } catch (loadError) {
      setListState((currentState) =>
        currentState.queryKey === requestKey
          ? { ...currentState, loadingMore: false, error: toErrorMessage(loadError) }
          : currentState,
      );
    } finally {
      if (loadMoreInProgress.current === requestKey) loadMoreInProgress.current = null;
    }
  };

  const confirmDelete = (transaction: Transaction) => {
    setTransactionPendingDelete(transaction);
  };

  const cancelDelete = () => {
    if (!isDeleting) setTransactionPendingDelete(null);
  };

  const executeDelete = async () => {
    if (!transactionPendingDelete || isDeleting) return;
    if (!user?.uid) {
      setOperationError('É necessário estar autenticado para excluir uma transação.');
      setTransactionPendingDelete(null);
      return;
    }

    setOperationError(null);
    setIsDeleting(true);
    try {
      await deleteTransaction.execute(user.uid, transactionPendingDelete.id);
      if (transactionPendingDelete.receiptPath) {
        try {
          await deleteReceipt.execute(user.uid, transactionPendingDelete.receiptPath);
        } catch (cleanupError) {
          Alert.alert(
            'Transação excluída',
            `O recibo não pôde ser removido do armazenamento: ${toErrorMessage(cleanupError)}`,
          );
        }
      }
      void Promise.all([refreshBalance(), refreshRecentTransactions({ invalidateCache: false })]);
      setRefreshVersion((version) => version + 1);
      setTransactionPendingDelete(null);
    } catch (deleteError) {
      setOperationError(toErrorMessage(deleteError));
      setTransactionPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const openNewTransaction = () => {
    router.push({
      pathname: '/(app)/transaction/[id]',
      params: { id: 'new', formKey: String(Date.now()) },
    });
  };

  const refreshTransactions = () => {
    if (!user?.uid || isRefreshing) return;
    setIsRefreshing(true);
    transactionCache.refresh(user.uid);
    setRefreshVersion((version) => version + 1);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.heading}>
          <View>
            <Text style={styles.title}>Transações</Text>
            <Text style={styles.subtitle}>Acompanhe suas movimentações financeiras.</Text>
          </View>
          <Pressable
            accessibilityLabel="Adicionar transação"
            accessibilityRole="button"
            onPress={openNewTransaction}
            style={styles.addButton}>
            <Text style={styles.addButtonText}>+ Nova</Text>
          </Pressable>
        </View>

        <View style={styles.filterCard}>
          <Pressable
            accessibilityLabel={filtersExpanded ? 'Ocultar filtros' : 'Mostrar filtros'}
            accessibilityRole="button"
            accessibilityState={{ expanded: filtersExpanded }}
            onPress={() => setFiltersExpanded((expanded) => !expanded)}
            style={styles.filterHeader}>
            <View style={styles.filterHeaderCopy}>
              <Text style={styles.sectionTitle}>Filtrar transações</Text>
              <Text numberOfLines={2} style={styles.filterSummary}>
                {filterSummary}
              </Text>
            </View>
            <SymbolView
              name={{
                ios: filtersExpanded ? 'chevron.up' : 'chevron.down',
                android: filtersExpanded ? 'expand_less' : 'expand_more',
                web: filtersExpanded ? 'expand_less' : 'expand_more',
              }}
              size={22}
              tintColor={colors.primary}
            />
          </Pressable>

          {filtersExpanded ? (
            <View style={styles.filterControls}>
              <View style={styles.filterField}>
                <Text style={styles.fieldLabel}>Tipo</Text>
                <View style={styles.pickerContainer}>
                  <StyledPicker
                    accessibilityLabel="Filtrar por tipo de transação"
                    mode="dropdown"
                    onValueChange={(value) => {
                      const selectedOption = TRANSACTION_TYPE_FILTER_OPTIONS.find(
                        (option) => option.value === value,
                      );
                      const nextType = selectedOption?.value || undefined;
                      setSelectedType(nextType);
                      setSelectedSubtype(undefined);
                      setSelectedOperation(undefined);
                      if (
                        nextType !== undefined &&
                        nextType !== TRANSACTION_TYPES.PAYMENT &&
                        nextType !== TRANSACTION_TYPES.TRANSFER
                      ) {
                        setSelectedCategory(undefined);
                      }
                    }}
                    selectedValue={selectedType ?? ''}>
                    {TRANSACTION_TYPE_FILTER_OPTIONS.map((option) => (
                      <StyledPicker.Item
                        key={option.value || 'all'}
                        label={option.label}
                        value={option.value}
                      />
                    ))}
                  </StyledPicker>
                </View>
              </View>
              {subtypeOptions.length > 0 ? (
                <View style={styles.filterField}>
                  <Text style={styles.fieldLabel}>Tipo de investimento/transferência</Text>
                  <View style={styles.pickerContainer}>
                    <StyledPicker
                      accessibilityLabel="Filtrar por subtipo"
                      mode="dropdown"
                      onValueChange={(value) =>
                        setSelectedSubtype(subtypeOptions.find((subtype) => subtype === value))
                      }
                      selectedValue={selectedSubtype ?? ''}>
                      <StyledPicker.Item label="Todos os subtipos" value="" />
                      {subtypeOptions.map((subtype) => (
                        <StyledPicker.Item key={subtype} label={subtype} value={subtype} />
                      ))}
                    </StyledPicker>
                  </View>
                </View>
              ) : null}
              {operationOptions.length > 0 ? (
                <View style={styles.filterField}>
                  <Text style={styles.fieldLabel}>Operação</Text>
                  <View style={styles.pickerContainer}>
                    <StyledPicker
                      accessibilityLabel="Filtrar por operação"
                      mode="dropdown"
                      onValueChange={(value) => {
                        const operation = operationOptions.find(
                          (option) => option.value === value,
                        )?.value;
                        setSelectedOperation(operation);
                        if (operation === TRANSFER_OPERATIONS.RECEIVED) {
                          setSelectedCategory(undefined);
                        }
                      }}
                      selectedValue={selectedOperation ?? ''}>
                      <StyledPicker.Item label="Todas as operações" value="" />
                      {operationOptions.map((option) => (
                        <StyledPicker.Item
                          key={option.value}
                          label={option.label}
                          value={option.value}
                        />
                      ))}
                    </StyledPicker>
                  </View>
                </View>
              ) : null}
              {categoryFilterAllowed ? (
                <View style={styles.filterField}>
                  <Text style={styles.fieldLabel}>Categoria</Text>
                  <View style={styles.pickerContainer}>
                    <StyledPicker
                      accessibilityLabel="Filtrar por categoria"
                      mode="dropdown"
                      onValueChange={(value) =>
                        setSelectedCategory(
                          isTransactionCategory(value) ? value : undefined,
                        )
                      }
                      selectedValue={selectedCategory ?? ''}>
                      <StyledPicker.Item label="Todas as categorias" value="" />
                      {TRANSACTION_CATEGORY_OPTIONS.map((option) => (
                        <StyledPicker.Item
                          key={option.value}
                          label={option.label}
                          value={option.value}
                        />
                      ))}
                    </StyledPicker>
                  </View>
                </View>
              ) : null}

              <View style={styles.dateFields}>
                <View style={styles.dateField}>
                  <Text style={styles.fieldLabel}>Data inicial</Text>
                  <Pressable
                    accessibilityLabel="Selecionar data inicial"
                    accessibilityRole="button"
                    onPress={() => setDatePickerTarget('from')}
                    style={styles.dateButton}>
                    <Text style={[styles.dateText, !fromDate && styles.datePlaceholder]}>
                      {fromDate ? formatTransactionDate(fromDate) : 'Selecionar'}
                    </Text>
                  </Pressable>
                </View>
                <View style={styles.dateField}>
                  <Text style={styles.fieldLabel}>Data final</Text>
                  <Pressable
                    accessibilityLabel="Selecionar data final"
                    accessibilityRole="button"
                    onPress={() => setDatePickerTarget('to')}
                    style={styles.dateButton}>
                    <Text style={[styles.dateText, !toDate && styles.datePlaceholder]}>
                      {toDate ? formatTransactionDate(toDate) : 'Selecionar'}
                    </Text>
                  </Pressable>
                </View>
              </View>
              <Text style={styles.dateHint}>Período disponível: hoje e os últimos 12 meses.</Text>
              {datePickerTarget ? (
                <DateTimePicker
                  display="calendar"
                  maximumDate={dateBounds.maximumDate}
                  minimumDate={dateBounds.minimumDate}
                  mode="date"
                  onChange={(event, selectedDate) => {
                    const target = datePickerTarget;
                    setDatePickerTarget(null);
                    if (event.type !== 'set' || !selectedDate) return;

                    if (target === 'from') setFromDate(startOfTransactionDay(selectedDate));
                    else setToDate(startOfTransactionDay(selectedDate));
                    setOperationError(null);
                  }}
                  value={
                    datePickerTarget === 'from'
                      ? (fromDate ?? new Date())
                      : (toDate ?? new Date())
                  }
                />
              ) : null}
              <View style={styles.filterActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={applyFilters}
                  style={styles.applyButton}>
                  <Text style={styles.applyButtonText}>Aplicar filtros</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={clearFilters}
                  style={styles.clearButton}>
                  <Text style={styles.clearButtonText}>Limpar</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>

        {operationError || currentListState.error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {operationError ?? currentListState.error}
          </Text>
        ) : null}

        <View style={styles.list}>
          <View style={styles.listHeading}>
            <View style={styles.listHeadingContent}>
              <Text style={styles.sectionTitle}>Movimentações</Text>
              {currentListState.lastUpdatedAt ? (
                <Text style={styles.lastUpdated}>
                  Atualizado às{' '}
                  {currentListState.lastUpdatedAt.toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              ) : null}
            </View>
            {currentListState.items.length > 0 ? (
              <View style={styles.countBadge}>
                <Text
                  accessibilityLabel={`${currentListState.items.length} transações exibidas`}
                  style={styles.countBadgeText}>
                  {currentListState.items.length}
                </Text>
              </View>
            ) : null}
            <Pressable
              accessibilityLabel={
                isRefreshing || loading ? 'Atualizando transações' : 'Atualizar transações'
              }
              accessibilityRole="button"
              accessibilityState={{
                busy: isRefreshing || loading,
                disabled: isRefreshing || loading,
              }}
              disabled={isRefreshing || loading}
              onPress={refreshTransactions}
              style={styles.refreshButton}>
              {isRefreshing || loading ? (
                <ActivityIndicator
                  accessibilityLabel="Atualizando transações"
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
          {loading ? (
            <View style={styles.loadingState}>
              <Text style={styles.status}>Carregando transações...</Text>
              <ActivityIndicator
                accessibilityLabel="Carregando transações"
                color={colors.primary}
                size="small"
                testID="transactions-loading-indicator"
              />
            </View>
          ) : currentListState.items.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>Nenhuma transação encontrada</Text>
              <Text style={styles.emptyDescription}>
                Cadastre uma movimentação ou ajuste os filtros para ver resultados.
              </Text>
              <PrimaryButton label="Nova transação" onPress={openNewTransaction} />
            </View>
          ) : (
            currentListState.items.map((transaction) => (
              <View key={transaction.id} style={styles.transactionCard}>
                <View style={styles.transactionMain}>
                  <View style={styles.transactionDetails}>
                    <Text style={styles.transactionDescription}>{transaction.description}</Text>
                    <Text style={styles.transactionMeta}>
                      {TRANSACTION_TYPE_LABELS[transaction.type]}
                      {transaction.subtype ? ` · ${transaction.subtype}` : ''}
                      {transaction.operation
                        ? ` · ${TRANSACTION_OPERATION_LABELS[transaction.operation]}`
                        : ''}
                      {transaction.category
                        ? ` · ${TRANSACTION_CATEGORY_LABELS[transaction.category]}`
                        : ''}
                    </Text>
                    <Text style={styles.transactionDate}>
                      {formatTransactionDate(transaction.transactionDate)}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.amount,
                      transaction.direction === 'inflow' ? styles.income : styles.expense,
                    ]}>
                    {transaction.direction === 'inflow' ? '+' : '−'}
                    {formatCurrency(transaction.amountCents)}
                  </Text>
                </View>
                <View style={styles.itemActions}>
                  <Pressable
                    accessibilityLabel={`Editar ${transaction.description}`}
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: '/(app)/transaction/[id]',
                        params: { id: transaction.id, formKey: String(Date.now()) },
                      })
                    }
                    style={styles.itemButton}>
                    <SymbolView
                      name={{ ios: 'pencil', android: 'edit', web: 'edit' }}
                      size={20}
                      tintColor={colors.primary}
                    />
                  </Pressable>
                  <Pressable
                    accessibilityLabel={`Excluir ${transaction.description}`}
                    accessibilityRole="button"
                    onPress={() => confirmDelete(transaction)}
                    style={styles.itemButton}>
                    <SymbolView
                      name={{
                        ios: 'trash',
                        android: 'delete_outline',
                        web: 'delete_outline',
                      }}
                      size={20}
                      tintColor={colors.error}
                    />
                  </Pressable>
                </View>
              </View>
            ))
          )}
          {!loading && currentListState.items.length > 0 && currentListState.cursor ? (
            <PrimaryButton
              label="Carregar mais"
              loading={currentListState.loadingMore}
              onPress={loadMore}
              disabled={currentListState.loadingMore}
            />
          ) : null}
        </View>
      </ScrollView>
      <Modal
        accessibilityViewIsModal
        animationType="fade"
        onRequestClose={cancelDelete}
        transparent
        visible={transactionPendingDelete !== null}>
        <View style={styles.confirmationOverlay}>
          <View style={styles.confirmationDialog}>
            <Text style={styles.confirmationTitle}>Excluir transação?</Text>
            <Text style={styles.confirmationMessage}>
              A transação {transactionPendingDelete?.description} será excluída permanentemente.
            </Text>
            <View style={styles.confirmationActions}>
              <Pressable
                accessibilityRole="button"
                disabled={isDeleting}
                onPress={cancelDelete}
                style={styles.confirmationButton}>
                <Text style={styles.cancelText}>Cancelar</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={isDeleting}
                onPress={executeDelete}
                style={styles.confirmationButton}>
                <Text style={styles.deleteText}>
                  {isDeleting ? 'Excluindo...' : 'Excluir'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
    padding: 20,
    paddingBottom: 36,
  },
  heading: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  title: {
    color: colors.text,
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    marginTop: 4,
  },
  addButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  addButtonText: {
    color: colors.onPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  refreshButton: {
    alignItems: 'center',
    height: 40,
    justifyContent: 'center',
    marginLeft: 'auto',
    width: 40,
  },
  filterCard: {
    backgroundColor: '#D9D9D9',
    borderRadius: 16,
    gap: 12,
    padding: 16,
  },
  filterHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  filterHeaderCopy: {
    flex: 1,
    gap: 4,
  },
  filterSummary: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 16,
  },
  filterControls: {
    gap: 12,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  fieldLabel: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  filterField: {
    gap: 7,
  },
  pickerContainer: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    height: 50,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  dateFields: {
    flexDirection: 'row',
    gap: 10,
  },
  dateField: {
    flex: 1,
    gap: 7,
  },
  dateButton: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 12,
  },
  dateText: {
    color: colors.text,
    fontSize: 14,
  },
  datePlaceholder: {
    color: colors.textSecondary,
  },
  dateHint: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  filterActions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  applyButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 9,
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
  },
  applyButtonText: {
    color: colors.onPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  clearButton: {
    alignItems: 'center',
    borderColor: colors.primary,
    borderRadius: 9,
    borderWidth: 1,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  clearButtonText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  list: {
    gap: 12,
  },
  listHeading: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 8,
  },
  listHeadingContent: {
    gap: 2,
  },
  countBadge: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 999,
    justifyContent: 'center',
    minHeight: 28,
    minWidth: 28,
    paddingHorizontal: 10,
  },
  countBadgeText: {
    color: colors.onPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  transactionCard: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 14,
    flexDirection: 'row',
    gap: 12,
    padding: 16,
  },
  transactionMain: {
    flex: 1,
    gap: 10,
    minWidth: 0,
  },
  transactionDetails: {
    gap: 4,
  },
  transactionDescription: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  transactionMeta: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  transactionDate: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  amount: {
    fontSize: 16,
    fontWeight: '700',
  },
  income: {
    color: '#2E7D32',
  },
  expense: {
    color: colors.error,
  },
  itemActions: {
    alignItems: 'center',
    gap: 2,
  },
  itemButton: {
    alignItems: 'center',
    borderRadius: 10,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  confirmationOverlay: {
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  confirmationDialog: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    elevation: 8,
    gap: 12,
    maxWidth: 420,
    padding: 24,
    width: '100%',
  },
  confirmationTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '600',
  },
  confirmationMessage: {
    color: colors.text,
    fontSize: 16,
    lineHeight: 22,
  },
  confirmationActions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 20,
    justifyContent: 'flex-end',
    marginTop: 8,
  },
  confirmationButton: {
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 8,
  },
  cancelText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  deleteText: {
    color: colors.error,
    fontSize: 14,
    fontWeight: '700',
  },
  emptyState: {
    backgroundColor: '#D9D9D9',
    borderRadius: 16,
    gap: 12,
    padding: 20,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  emptyDescription: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  status: {
    color: colors.textSecondary,
    fontSize: 14,
    paddingVertical: 12,
    textAlign: 'center',
  },
  lastUpdated: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  loadingState: {
    alignItems: 'center',
    gap: 4,
  },
  error: {
    color: colors.error,
    fontSize: 14,
    lineHeight: 20,
  },
});
