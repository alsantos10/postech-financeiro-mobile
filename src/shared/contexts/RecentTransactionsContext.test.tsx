import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Pressable, Text, View } from 'react-native';

import type { AuthRepository } from '@/features/auth/domain/AuthRepository';
import type { AuthUser } from '@/features/auth/domain/AuthUser';
import {
  CreateTransaction,
  DeleteTransaction,
  GetTransaction,
  GetTransactionBalance,
  UpdateTransaction,
} from '@/features/transactions/application/TransactionActions';
import { GetTransactionAnalytics } from '@/features/transactions/application/GetTransactionAnalytics';
import { GetInvestmentOverview } from '@/features/transactions/application/GetInvestmentOverview';
import { ListTransactions } from '@/features/transactions/application/ListTransactions';
import type { Transaction } from '@/features/transactions/domain/Transaction';
import type { TransactionPage } from '@/features/transactions/domain/TransactionQuery';
import type { TransactionRepository } from '@/features/transactions/domain/TransactionRepository';
import { createTestTransactionCacheActions } from '@/app-tests/createTestTransactionCacheActions';
import { AuthProvider } from '@/shared/contexts/AuthContext';
import { RecentTransactionsProvider, useRecentTransactions } from './RecentTransactionsContext';
import { TransactionActionsProvider } from './TransactionActionsContext';

const user: AuthUser = {
  uid: 'user-1',
  email: 'user@example.com',
  displayName: 'Test User',
};

const transactions: Transaction[] = [
  {
    id: 'transaction-1',
    type: 'payment',
    direction: 'outflow',
    amountCents: 1200,
    description: 'Conta de telefone',
    transactionDate: new Date(2026, 1, 25),
    createdAt: new Date(2026, 1, 25),
  },
];

const transactionPage: TransactionPage = { items: transactions, nextCursor: null };

function RecentTransactionsProbe() {
  const { transactions: recentTransactions, isLoading, error, refreshRecentTransactions } =
    useRecentTransactions();

  return (
    <View>
      <Text testID="recent-descriptions">
        {recentTransactions.map((transaction) => transaction.description).join(', ')}
      </Text>
      <Text testID="recent-status">{isLoading ? 'loading' : error ?? 'loaded'}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Refresh recent transactions"
        onPress={() => void refreshRecentTransactions()}
      />
    </View>
  );
}

describe('RecentTransactionsProvider', () => {
  it('loads a small recent page for the signed-in user and supports refresh', async () => {
    const repository: jest.Mocked<TransactionRepository> = {
      getBalanceCents: jest.fn(),
      list: jest.fn().mockResolvedValue(transactionPage),
      getById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    const authRepository: AuthRepository = {
      subscribe: jest.fn((onUserChanged) => {
        onUserChanged(user);
        return jest.fn();
      }),
      signIn: jest.fn(async () => {}),
      signUp: jest.fn(async () => user),
      sendPasswordReset: jest.fn(async () => {}),
      signOut: jest.fn(async () => {}),
    };

    const transactionCache = createTestTransactionCacheActions();
    const refreshCache = jest.spyOn(transactionCache, 'refresh');
    const listTransactions = new ListTransactions(repository);
    await render(
      <AuthProvider repository={authRepository}>
        <TransactionActionsProvider
          actions={{
            createTransaction: new CreateTransaction(repository),
            deleteTransaction: new DeleteTransaction(repository),
            getInvestmentOverview: new GetInvestmentOverview(listTransactions),
            getTransaction: new GetTransaction(repository),
            getTransactionBalance: new GetTransactionBalance(repository),
            getTransactionAnalytics: new GetTransactionAnalytics(listTransactions),
            listTransactions,
            transactionCache,
            updateTransaction: new UpdateTransaction(repository),
          }}>
          <RecentTransactionsProvider>
            <RecentTransactionsProbe />
          </RecentTransactionsProvider>
        </TransactionActionsProvider>
      </AuthProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId('recent-descriptions').props.children).toBe('Conta de telefone'),
    );
    expect(repository.list).toHaveBeenCalledWith({
      userId: 'user-1',
      filters: {},
      pageSize: 5,
      cursor: undefined,
    });

    fireEvent.press(screen.getByRole('button', { name: 'Refresh recent transactions' }));
    await waitFor(() => expect(repository.list).toHaveBeenCalledTimes(2));
    expect(refreshCache).toHaveBeenCalledWith(user.uid);
  });
});
