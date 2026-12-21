import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import type { AuthUser } from '@/features/auth/domain/AuthUser';
import {
  CreateTransaction,
  DeleteTransaction,
  GetTransaction,
  GetTransactionBalance,
  UpdateTransaction,
} from '@/features/transactions/application/TransactionActions';
import { GetInvestmentOverview } from '@/features/transactions/application/GetInvestmentOverview';
import { GetTransactionAnalytics } from '@/features/transactions/application/GetTransactionAnalytics';
import { ListTransactions } from '@/features/transactions/application/ListTransactions';
import type { Transaction } from '@/features/transactions/domain/Transaction';
import type { TransactionPage } from '@/features/transactions/domain/TransactionQuery';
import type {
  ListTransactionsQuery,
  TransactionRepository,
} from '@/features/transactions/domain/TransactionRepository';
import { createTestTransactionCacheActions } from './createTestTransactionCacheActions';
import { useAuth } from '@/shared/contexts/AuthContext';
import { useTransactionActions } from '@/shared/contexts/TransactionActionsContext';
import InvestmentsScreen from '@/app/(app)/investments';

jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: () => null,
  Circle: () => null,
  Line: () => null,
  Polyline: () => null,
  Rect: () => null,
  Text: () => null,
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

describe('InvestmentsScreen', () => {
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

    const transactionDate = new Date();
    const transactions: Transaction[] = [
      {
        id: 'contribution',
        type: 'investment',
        subtype: 'Fundos de investimento',
        operation: 'contribution',
        direction: 'outflow',
        amountCents: 10000,
        description: 'Aplicação em fundos',
        transactionDate,
        createdAt: transactionDate,
      },
      {
        id: 'redemption',
        type: 'investment',
        subtype: 'Fundos de investimento',
        operation: 'redemption',
        direction: 'inflow',
        amountCents: 2000,
        description: 'Resgate de fundos',
        transactionDate,
        createdAt: transactionDate,
      },
      {
        id: 'yield',
        type: 'investment',
        subtype: 'Tesouro Direto',
        operation: 'yield',
        direction: 'inflow',
        amountCents: 500,
        description: 'Rendimento do Tesouro',
        transactionDate,
        createdAt: transactionDate,
      },
    ];
    repository = {
      getBalanceCents: jest.fn(),
      list: jest.fn(
        async (_query: ListTransactionsQuery): Promise<TransactionPage> => ({
          items: transactions,
          nextCursor: null,
        }),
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

  it('shows total movement and a breakdown by investment modality', async () => {
    await render(<InvestmentsScreen />);

    expect(await screen.findByText('R$ 125,00')).toBeTruthy();
    expect(screen.getByText('Aplicações')).toBeTruthy();
    expect(screen.getByText('R$ 100,00')).toBeTruthy();
    expect(screen.getByText('Resgates')).toBeTruthy();
    expect(screen.getByText('R$ 20,00')).toBeTruthy();
    expect(screen.getByText('Rendimentos')).toBeTruthy();
    expect(screen.getAllByText('R$ 5,00')).toHaveLength(2);
    expect(screen.getByText('Evolução líquida acumulada — últimos 12 meses')).toBeTruthy();
    expect(screen.getByRole('image', { name: /Evolução líquida acumulada mensal/ })).toBeTruthy();
    expect(screen.getByText('Movimentação por modalidade')).toBeTruthy();
    expect(screen.getByText('Fundos de investimento')).toBeTruthy();
    expect(screen.getByText('Tesouro Direto')).toBeTruthy();

    const refreshCache = jest.spyOn(transactionCache, 'refresh');
    await fireEvent.press(screen.getByRole('button', { name: 'Atualizar investimentos' }));
    await waitFor(() => expect(repository.list).toHaveBeenCalledTimes(2));
    expect(refreshCache).toHaveBeenCalledWith(user.uid);
  });
});
