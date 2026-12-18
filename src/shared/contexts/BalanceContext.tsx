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

import { GetTransactionBalance } from '@/features/transactions/application/TransactionActions';
import { transactionRepository } from '@/features/transactions/infrastructure/transactionRepositoryInstance';
import { useAuth } from '@/shared/contexts/AuthContext';

interface BalanceState {
  userId: string | null;
  balanceCents: number | null;
  isLoading: boolean;
  error: string | null;
}

interface BalanceContextValue extends BalanceState {
  refreshBalance: () => Promise<void>;
}

const EMPTY_BALANCE: BalanceState = {
  userId: null,
  balanceCents: null,
  isLoading: false,
  error: null,
};

const getTransactionBalance = new GetTransactionBalance(transactionRepository);
const BalanceContext = createContext<BalanceContextValue | null>(null);

export function BalanceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const requestId = useRef(0);
  const [balanceState, setBalanceState] = useState(EMPTY_BALANCE);

  const loadBalance = useCallback(async (userId: string, currentRequestId: number) => {
    try {
      const balanceCents = await getTransactionBalance.execute(userId);
      if (requestId.current === currentRequestId) {
        setBalanceState({ userId, balanceCents, isLoading: false, error: null });
      }
    } catch (error) {
      if (requestId.current === currentRequestId) {
        setBalanceState({
          userId,
          balanceCents: null,
          isLoading: false,
          error: error instanceof Error ? error.message : 'Não foi possível carregar o saldo.',
        });
      }
    }
  }, []);

  const refreshBalance = useCallback(async () => {
    const userId = user?.uid;
    const currentRequestId = ++requestId.current;

    if (!userId) {
      setBalanceState(EMPTY_BALANCE);
      return;
    }

    setBalanceState((current) =>
      current.userId === userId
        ? { ...current, isLoading: true, error: null }
        : { userId, balanceCents: null, isLoading: true, error: null },
    );
    await loadBalance(userId, currentRequestId);
  }, [loadBalance, user?.uid]);

  useEffect(() => {
    const userId = user?.uid;
    if (!userId) return;

    const currentRequestId = ++requestId.current;
    void loadBalance(userId, currentRequestId);
    return () => {
      requestId.current += 1;
    };
  }, [loadBalance, user?.uid]);

  const value = useMemo<BalanceContextValue>(() => {
    if (balanceState.userId !== (user?.uid ?? null)) {
      return {
        userId: user?.uid ?? null,
        balanceCents: null,
        isLoading: Boolean(user?.uid),
        error: null,
        refreshBalance,
      };
    }

    return { ...balanceState, refreshBalance };
  }, [balanceState, refreshBalance, user?.uid]);

  return <BalanceContext.Provider value={value}>{children}</BalanceContext.Provider>;
}

export function useBalance(): BalanceContextValue {
  const context = useContext(BalanceContext);
  if (!context) {
    throw new Error('useBalance deve ser usado dentro de BalanceProvider');
  }

  return context;
}
