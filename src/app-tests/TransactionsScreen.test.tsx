import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import type { AuthUser } from '@/features/auth/domain/AuthUser';
import {
  CreateTransaction,
  DeleteTransaction,
  GetTransaction,
  GetTransactionBalance,
  UpdateTransaction,
} from '@/features/transactions/application/TransactionActions';
import {
  DeleteReceipt,
  DownloadReceipt,
  UploadReceipt,
  type ReceiptStorage,
} from '@/features/transactions/application/ReceiptActions';
import { GetTransactionAnalytics } from '@/features/transactions/application/GetTransactionAnalytics';
import { GetInvestmentOverview } from '@/features/transactions/application/GetInvestmentOverview';
import { TransactionCacheActions } from '@/features/transactions/application/TransactionCacheActions';
import { ListTransactions } from '@/features/transactions/application/ListTransactions';
import type { TransactionPage } from '@/features/transactions/domain/TransactionQuery';
import { getTransactionDateBounds } from '@/features/transactions/domain/transactionDates';
import type {
  ListTransactionsQuery,
  TransactionRepository,
} from '@/features/transactions/domain/TransactionRepository';
import { createTestTransactionCacheActions } from './createTestTransactionCacheActions';
import { CachedTransactionRepository } from '@/features/transactions/infrastructure/CachedTransactionRepository';
import { InMemoryTransactionDataCache } from '@/features/transactions/infrastructure/InMemoryTransactionDataCache';
import { useAuth } from '@/shared/contexts/AuthContext';
import { useBalance } from '@/shared/contexts/BalanceContext';
import { useRecentTransactions } from '@/shared/contexts/RecentTransactionsContext';
import { useReceiptActions } from '@/shared/contexts/ReceiptActionsContext';
import { useTransactionActions } from '@/shared/contexts/TransactionActionsContext';
import TransactionsScreen from '@/app/(app)/transactions';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useLocalSearchParams: () => ({}),
}));

jest.mock('expo-symbols', () => ({
  SymbolView: () => null,
}));

jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('@react-native-picker/picker', () => ({
  Picker: () => null,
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

jest.mock('@/shared/contexts/ReceiptActionsContext', () => ({
  useReceiptActions: jest.fn(),
}));

jest.mock('@/shared/contexts/TransactionActionsContext', () => ({
  useTransactionActions: jest.fn(),
}));

const user: AuthUser = {
  uid: 'user-1',
  email: 'user@example.com',
  displayName: 'Test User',
};

describe('TransactionsScreen', () => {
  let repository: jest.Mocked<TransactionRepository>;
  let transactionCache: ReturnType<typeof createTestTransactionCacheActions>;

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
    jest.mocked(useBalance).mockReturnValue({
      userId: user.uid,
      balanceCents: 0,
      lastUpdatedAt: null,
      isLoading: false,
      error: null,
      refreshBalance: jest.fn(async () => {}),
    });
    jest.mocked(useRecentTransactions).mockReturnValue({
      userId: user.uid,
      transactions: [],
      lastUpdatedAt: null,
      isLoading: false,
      error: null,
      refreshRecentTransactions: jest.fn(async () => {}),
    });
    const receiptStorage: jest.Mocked<ReceiptStorage> = {
      upload: jest.fn().mockResolvedValue({
        path: 'users/user-1/receipts/receipt.pdf',
      }),
      download: jest.fn(),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    jest.mocked(useReceiptActions).mockReturnValue({
      deleteReceipt: new DeleteReceipt(receiptStorage),
      downloadReceipt: new DownloadReceipt(receiptStorage),
      uploadReceipt: new UploadReceipt(receiptStorage),
    });

    repository = {
      getBalanceCents: jest.fn(),
      list: jest.fn(
        (_query: ListTransactionsQuery) => new Promise<TransactionPage>(() => {}),
      ),
      getById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    transactionCache = createTestTransactionCacheActions();
    const listTransactions = new ListTransactions(repository);
    jest.mocked(useTransactionActions).mockReturnValue({
      createTransaction: new CreateTransaction(repository),
      deleteTransaction: new DeleteTransaction(repository),
      getInvestmentOverview: new GetInvestmentOverview(listTransactions),
      getTransaction: new GetTransaction(repository),
      getTransactionBalance: new GetTransactionBalance(repository),
      getTransactionAnalytics: new GetTransactionAnalytics(listTransactions),
      listTransactions,
      transactionCache,
      updateTransaction: new UpdateTransaction(repository),
    });
  });

  it('shows a centered activity indicator while the transaction list loads', async () => {
    await render(<TransactionsScreen />);

    expect(screen.getByText('Carregando transações...')).toBeTruthy();
    expect(screen.getByTestId('transactions-loading-indicator')).toBeTruthy();
  });

  it('reuses the prefetched default statement when the screen opens', async () => {
    repository.list.mockResolvedValue({ items: [], nextCursor: null });
    const cache = new InMemoryTransactionDataCache();
    const listTransactions = new ListTransactions(new CachedTransactionRepository(repository, cache));
    const actions = jest.mocked(useTransactionActions)();
    jest.mocked(useTransactionActions).mockReturnValue({
      ...actions,
      listTransactions,
      transactionCache: new TransactionCacheActions(cache),
    });
    const { minimumDate, maximumDate } = getTransactionDateBounds();
    await listTransactions.execute({
      userId: user.uid,
      filters: { fromDate: minimumDate, toDate: maximumDate },
      pageSize: 20,
    });

    await render(<TransactionsScreen />);
    await waitFor(() => expect(screen.getByText('Nenhuma transação encontrada')).toBeTruthy());
    expect(repository.list).toHaveBeenCalledTimes(1);
  });

  it('forces a fresh list query when the user requests an update', async () => {
    repository.list.mockResolvedValue({ items: [], nextCursor: null });
    const refreshCache = jest.spyOn(transactionCache, 'refresh');
    await render(<TransactionsScreen />);
    await waitFor(() => expect(repository.list).toHaveBeenCalledTimes(1));

    await fireEvent.press(screen.getByRole('button', { name: 'Atualizar transações' }));

    await waitFor(() => expect(repository.list).toHaveBeenCalledTimes(2));
    expect(refreshCache).toHaveBeenCalledWith(user.uid);
  });
});
