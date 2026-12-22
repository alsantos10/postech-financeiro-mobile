import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import type { Transaction } from '@/features/transactions/domain/Transaction';
import type { ListTransactionsInput } from '@/features/transactions/application/ListTransactions';
import { getTransactionDateBounds } from '@/features/transactions/domain/transactionDates';
import type { TransactionPage } from '@/features/transactions/domain/TransactionQuery';
import { useAuth } from '@/shared/contexts/AuthContext';
import { useBalance } from '@/shared/contexts/BalanceContext';
import { useRecentTransactions } from '@/shared/contexts/RecentTransactionsContext';
import HomeScreen from '@/app/(app)/index';

const mockPrefetch = jest.fn<Promise<TransactionPage>, [ListTransactionsInput]>();

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}));

jest.mock('expo-symbols', () => ({
  SymbolView: () => null,
}));

jest.mock('@/shared/components/RecentTransactionsSync', () => ({
  RecentTransactionsSync: () => null,
}));

jest.mock('@/shared/contexts/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('@/shared/contexts/BalanceContext', () => ({
  useBalance: jest.fn(),
}));

jest.mock('@/shared/contexts/RecentTransactionsContext', () => ({
  useRecentTransactions: jest.fn(),
}));

jest.mock('@/shared/contexts/TransactionActionsContext', () => ({
  useTransactionActions: () => ({ listTransactions: { execute: mockPrefetch } }),
}));

const recentTransactions: Transaction[] = [
  {
    id: 'transaction-1',
    type: 'payment',
    direction: 'outflow',
    amountCents: 1599,
    description: 'Conta de luz',
    transactionDate: new Date(2026, 1, 25),
    createdAt: new Date(2026, 1, 25),
  },
];

describe('HomeScreen', () => {
  const refreshBalance = jest.fn(async () => {});
  const refreshRecentTransactions = jest.fn(async () => {});

  beforeEach(() => {
    jest.clearAllMocks();
    mockPrefetch.mockReset();
    mockPrefetch.mockResolvedValue({ items: [], nextCursor: null });
    jest.mocked(useAuth).mockReturnValue({
      user: { uid: 'user-1', email: 'user@example.com', displayName: 'Ana Teste' },
      status: 'authenticated',
      error: null,
      signIn: jest.fn(async () => {}),
      signUp: jest.fn(async () => {}),
      sendPasswordReset: jest.fn(async () => {}),
      signOut: jest.fn(async () => {}),
    });
    jest.mocked(useBalance).mockReturnValue({
      userId: 'user-1',
      balanceCents: 5000,
      lastUpdatedAt: null,
      isLoading: false,
      error: null,
      refreshBalance,
    });
    jest.mocked(useRecentTransactions).mockReturnValue({
      userId: 'user-1',
      transactions: recentTransactions,
      lastUpdatedAt: null,
      isLoading: false,
      error: null,
      refreshRecentTransactions,
    });
  });

  it('shows recent transactions grouped by month and links to the full statement', async () => {
    await render(<HomeScreen />);

    expect(screen.getByText('Transações recentes')).toBeTruthy();
    expect(screen.getByText('Fevereiro de 2026')).toBeTruthy();
    expect(screen.getByText('Conta de luz')).toBeTruthy();
    expect(screen.getByText('-R$ 15,99')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Ver todas' }));
    expect(router.push).toHaveBeenCalledWith('/(app)/transactions');
  });

  it('prefetches the default statement only when the user shows navigation intent', async () => {
    await render(<HomeScreen />);
    expect(mockPrefetch).not.toHaveBeenCalled();

    await fireEvent(screen.getByRole('button', { name: 'Ver todas' }), 'hoverIn');
    const { minimumDate, maximumDate } = getTransactionDateBounds();
    expect(mockPrefetch).toHaveBeenCalledWith({
      userId: 'user-1',
      filters: { fromDate: minimumDate, toDate: maximumDate },
      pageSize: 20,
    });
    await fireEvent(screen.getByRole('button', { name: 'Ver todas' }), 'pressIn');
    expect(mockPrefetch).toHaveBeenCalledTimes(2);
  });

  it('reports a prefetch failure without preventing navigation', async () => {
    const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockPrefetch.mockRejectedValueOnce(new Error('network error'));
    await render(<HomeScreen />);
    await fireEvent(screen.getByRole('button', { name: 'Ver todas' }), 'pressIn');
    await waitFor(() => expect(warning).toHaveBeenCalledTimes(1));
    await fireEvent.press(screen.getByRole('button', { name: 'Ver todas' }));
    expect(router.push).toHaveBeenCalledWith('/(app)/transactions');
    warning.mockRestore();
  });

  it('refreshes both home datasets from either control and shows their update times', async () => {
    const updatedAt = new Date(2026, 1, 25, 9, 5);
    jest.mocked(useBalance).mockReturnValue({
      userId: 'user-1',
      balanceCents: 5000,
      lastUpdatedAt: updatedAt,
      isLoading: false,
      error: null,
      refreshBalance,
    });
    jest.mocked(useRecentTransactions).mockReturnValue({
      userId: 'user-1',
      transactions: recentTransactions,
      lastUpdatedAt: updatedAt,
      isLoading: false,
      error: null,
      refreshRecentTransactions,
    });

    await render(<HomeScreen />);
    expect(screen.getAllByText('Atualizado às 09:05')).toHaveLength(2);

    await fireEvent.press(screen.getByRole('button', { name: 'Atualizar saldo' }));
    await waitFor(() => {
      expect(refreshBalance).toHaveBeenCalledTimes(1);
      expect(refreshRecentTransactions).toHaveBeenCalledTimes(1);
    });
    expect(refreshRecentTransactions).toHaveBeenCalledWith({ invalidateCache: false });

    jest.clearAllMocks();
    await fireEvent.press(
      screen.getByRole('button', { name: 'Atualizar transações recentes' }),
    );
    await waitFor(() => {
      expect(refreshBalance).toHaveBeenCalledTimes(1);
      expect(refreshRecentTransactions).toHaveBeenCalledTimes(1);
    });
  });

  it('allows retrying when recent transactions fail to load', async () => {
    jest.mocked(useBalance).mockReturnValue({
      userId: 'user-1',
      balanceCents: 5000,
      lastUpdatedAt: null,
      isLoading: false,
      error: null,
      refreshBalance,
    });
    jest.mocked(useRecentTransactions).mockReturnValue({
      userId: 'user-1',
      transactions: [],
      lastUpdatedAt: null,
      isLoading: false,
      error: 'Falha ao carregar.',
      refreshRecentTransactions,
    });

    await render(<HomeScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(refreshRecentTransactions).toHaveBeenCalledTimes(1);
  });

  it('shows a centered activity indicator while recent transactions load', async () => {
    jest.mocked(useRecentTransactions).mockReturnValue({
      userId: 'user-1',
      transactions: [],
      lastUpdatedAt: null,
      isLoading: true,
      error: null,
      refreshRecentTransactions,
    });

    await render(<HomeScreen />);

    expect(screen.getByText('Carregando transações...')).toBeTruthy();
    expect(screen.getByTestId('recent-transactions-loading')).toBeTruthy();
  });
});
