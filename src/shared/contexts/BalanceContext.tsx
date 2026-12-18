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

import { useAuth } from '@/shared/contexts/AuthContext';
import { useTransactionActions } from '@/shared/contexts/TransactionActionsContext';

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

const BalanceContext = createContext<BalanceContextValue | null>(null);

export function BalanceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { getTransactionBalance } = useTransactionActions();
  const balanceRequestId = useRef(0);
  const [balanceState, setBalanceState] = useState(EMPTY_BALANCE);

  const loadBalance = useCallback(
    async (userId: string, currentRequestId: number) => {
      try {
        const balanceCents = await getTransactionBalance.execute(userId);
        if (balanceRequestId.current === currentRequestId) {
          setBalanceState({ userId, balanceCents, isLoading: false, error: null });
        }
      } catch (error) {
        if (balanceRequestId.current === currentRequestId) {
          setBalanceState({
            userId,
            balanceCents: null,
            isLoading: false,
            error: error instanceof Error ? error.message : 'Não foi possível carregar o saldo.',
          });
        }
      }
    },
    [getTransactionBalance],
  );

  const refreshBalance = useCallback(async () => {
    const userId = user?.uid;
    const currentRequestId = ++balanceRequestId.current;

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

    const currentBalanceRequestId = ++balanceRequestId.current;
    void loadBalance(userId, currentBalanceRequestId);
    return () => {
      balanceRequestId.current += 1;
    };
  }, [loadBalance, user?.uid]);

  const value = useMemo<BalanceContextValue>(() => {
    const userId = user?.uid ?? null;
    const balanceMatchesUser = balanceState.userId === userId;

    return {
      userId,
      balanceCents: balanceMatchesUser ? balanceState.balanceCents : null,
      isLoading: balanceMatchesUser ? balanceState.isLoading : Boolean(userId),
      error: balanceMatchesUser ? balanceState.error : null,
      refreshBalance,
    };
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
