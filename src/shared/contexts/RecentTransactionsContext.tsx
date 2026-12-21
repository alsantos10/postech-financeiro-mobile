import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import type { Transaction } from '@/features/transactions/domain/Transaction';
import { RECENT_TRANSACTION_PAGE_SIZE } from '@/features/transactions/domain/TransactionQuery';
import { useAuth } from '@/shared/contexts/AuthContext';
import { useTransactionActions } from '@/shared/contexts/TransactionActionsContext';

interface RecentTransactionsState {
  userId: string | null;
  transactions: Transaction[];
  lastUpdatedAt: Date | null;
  isLoading: boolean;
  error: string | null;
}

interface RecentTransactionsContextValue extends RecentTransactionsState {
  refreshRecentTransactions: (options?: { invalidateCache?: boolean }) => Promise<void>;
}

const EMPTY_STATE: RecentTransactionsState = {
  userId: null,
  transactions: [],
  lastUpdatedAt: null,
  isLoading: false,
  error: null,
};

const RecentTransactionsContext = createContext<RecentTransactionsContextValue | null>(null);

export function RecentTransactionsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const {
    listTransactions,
    transactionCache,
  } = useTransactionActions();
  const requestId = useRef(0);
  const [state, setState] = useState(EMPTY_STATE);

  const loadTransactions = useCallback(
    async (userId: string, currentRequestId: number) => {
      try {
        const page = await listTransactions.execute({ userId, pageSize: RECENT_TRANSACTION_PAGE_SIZE });
        if (requestId.current === currentRequestId) {
          setState({
            userId,
            transactions: page.items,
            lastUpdatedAt: transactionCache.getLastUpdatedAt(userId, 'transactions'),
            isLoading: false,
            error: null,
          });
        }
      } catch (error) {
        if (requestId.current === currentRequestId) {
          setState({
            userId,
            transactions: [],
            lastUpdatedAt: transactionCache.getLastUpdatedAt(userId, 'transactions'),
            isLoading: false,
            error:
              error instanceof Error
                ? error.message
                : 'Não foi possível carregar as transações recentes.',
          });
        }
      }
    },
    [listTransactions, transactionCache],
  );

  const refreshRecentTransactions = useCallback(async (options?: { invalidateCache?: boolean }) => {
    const userId = user?.uid;
    const currentRequestId = ++requestId.current;

    if (!userId) {
      setState(EMPTY_STATE);
      return;
    }

    if (options?.invalidateCache !== false) transactionCache.refresh(userId);
    setState((current) =>
      current.userId === userId
        ? { ...current, isLoading: true, error: null }
        : { userId, transactions: [], lastUpdatedAt: null, isLoading: true, error: null },
    );
    await loadTransactions(userId, currentRequestId);
  }, [loadTransactions, transactionCache, user?.uid]);

  useEffect(() => {
    const userId = user?.uid;
    if (!userId) return;

    const currentRequestId = ++requestId.current;
    void loadTransactions(userId, currentRequestId);
    return () => {
      requestId.current += 1;
    };
  }, [loadTransactions, user?.uid]);

  const value = useMemo<RecentTransactionsContextValue>(() => {
    const userId = user?.uid ?? null;
    const matchesUser = state.userId === userId;

    return {
      userId,
      transactions: matchesUser ? state.transactions : [],
      lastUpdatedAt: matchesUser ? state.lastUpdatedAt : null,
      isLoading: matchesUser ? state.isLoading : Boolean(userId),
      error: matchesUser ? state.error : null,
      refreshRecentTransactions,
    };
  }, [refreshRecentTransactions, state, user?.uid]);

  return (
    <RecentTransactionsContext.Provider value={value}>
      {children}
    </RecentTransactionsContext.Provider>
  );
}

export function useRecentTransactions(): RecentTransactionsContextValue {
  const context = useContext(RecentTransactionsContext);
  if (!context) {
    throw new Error(
      'useRecentTransactions deve ser usado dentro de RecentTransactionsProvider',
    );
  }

  return context;
}
