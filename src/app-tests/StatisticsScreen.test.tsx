import { render, screen } from '@testing-library/react-native';

import type { AuthUser } from '@/features/auth/domain/AuthUser';
import {
  CreateTransaction,
  DeleteTransaction,
  GetTransaction,
  GetTransactionBalance,
  UpdateTransaction,
} from '@/features/transactions/application/TransactionActions';
import { GetTransactionAnalytics } from '@/features/transactions/application/GetTransactionAnalytics';
import { ListTransactions } from '@/features/transactions/application/ListTransactions';
import type { TransactionPage } from '@/features/transactions/domain/TransactionQuery';
import type {
  ListTransactionsQuery,
  TransactionRepository,
} from '@/features/transactions/domain/TransactionRepository';
import { useAuth } from '@/shared/contexts/AuthContext';
import { useTransactionActions } from '@/shared/contexts/TransactionActionsContext';
import StatisticsScreen from '@/app/(app)/statistics';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}));

jest.mock('@react-native-picker/picker', () => ({
  Picker: () => null,
}));

jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: () => null,
  Rect: () => null,
}));

jest.mock('@/shared/contexts/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('@/shared/contexts/TransactionActionsContext', () => ({
  useTransactionActions: jest.fn(),
}));

const user: AuthUser = {
  uid: 'user-1',
  email: 'user@example.com',
  displayName: 'Test User',
};

describe('StatisticsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useAuth).mockReturnValue({
      user,
      status: 'authenticated',
      error: null,
      signIn: jest.fn(async () => {}),
      signUp: jest.fn(async () => {}),
      sendPasswordReset: jest.fn(async () => {}),
      signOut: jest.fn(async () => {}),
    });

    const transactionDate = new Date();
    const transaction = {
      id: 'transfer-1',
      type: 'transfer' as const,
      subtype: 'PIX' as const,
      operation: 'received' as const,
      direction: 'inflow' as const,
      amountCents: 5000,
      description: 'Pix recebido',
      transactionDate,
      createdAt: transactionDate,
    };
    const repository: jest.Mocked<TransactionRepository> = {
      getBalanceCents: jest.fn(),
      list: jest.fn(
        async (_query: ListTransactionsQuery): Promise<TransactionPage> => ({
          items: [transaction],
          nextCursor: null,
        }),
      ),
      getById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    const listTransactions = new ListTransactions(repository);
    jest.mocked(useTransactionActions).mockReturnValue({
      createTransaction: new CreateTransaction(repository),
      deleteTransaction: new DeleteTransaction(repository),
      getTransaction: new GetTransaction(repository),
      getTransactionBalance: new GetTransactionBalance(repository),
      getTransactionAnalytics: new GetTransactionAnalytics(listTransactions),
      listTransactions,
      updateTransaction: new UpdateTransaction(repository),
    });
  });

  it('shows the selected movement chart and its paginated statement', async () => {
    await render(<StatisticsScreen />);

    expect(await screen.findByText('Transferências por meio')).toBeTruthy();
    expect(screen.getAllByText('PIX').length).toBeGreaterThan(0);
    expect(screen.getByText('Extrato pertinente')).toBeTruthy();
    expect(screen.getByText('Pix recebido')).toBeTruthy();
    expect(screen.getByText('+R$ 50,00')).toBeTruthy();
  });
});
