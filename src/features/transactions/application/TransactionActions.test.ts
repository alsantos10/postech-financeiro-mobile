import type { Transaction } from '../domain/Transaction';
import type { TransactionRepository } from '../domain/TransactionRepository';
import {
  CreateTransaction,
  DeleteTransaction,
  GetTransaction,
  UpdateTransaction,
} from './TransactionActions';

const transactionInput = {
  type: 'payment' as const,
  amountCents: 2500,
  description: 'Conta de luz',
};
const createTransactionInput = {
  ...transactionInput,
  transactionDate: new Date('2026-03-15T12:00:00.000Z'),
};

const transaction: Transaction = {
  id: 'tx-1',
  ...transactionInput,
  direction: 'expense',
  transactionDate: new Date('2026-03-15T12:00:00.000Z'),
  createdAt: new Date('2026-03-15T12:00:00.000Z'),
};

describe('TransactionActions', () => {
  const repository: jest.Mocked<TransactionRepository> = {
    list: jest.fn(),
    getById: jest.fn().mockResolvedValue(transaction),
    create: jest.fn().mockResolvedValue('tx-1'),
    update: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('gets, creates, updates, and deletes transactions for the authenticated user', async () => {
    await expect(new GetTransaction(repository).execute('user-1', 'tx-1')).resolves.toEqual(
      transaction,
    );
    await expect(
      new CreateTransaction(repository).execute('user-1', createTransactionInput),
    ).resolves.toBe('tx-1');
    await expect(
      new UpdateTransaction(repository).execute('user-1', 'tx-1', transactionInput),
    ).resolves.toBeUndefined();
    await expect(new DeleteTransaction(repository).execute('user-1', 'tx-1')).resolves.toBeUndefined();

    expect(repository.getById).toHaveBeenCalledWith('user-1', 'tx-1');
    expect(repository.create).toHaveBeenCalledWith('user-1', createTransactionInput);
    expect(repository.update).toHaveBeenCalledWith('user-1', 'tx-1', transactionInput);
    expect(repository.delete).toHaveBeenCalledWith('user-1', 'tx-1');
  });

  it('rejects operations without a user id before reaching the repository', async () => {
    await expect(new DeleteTransaction(repository).execute('', 'tx-1')).rejects.toThrow(
      'O usuário é obrigatório',
    );
    expect(repository.delete).not.toHaveBeenCalled();
  });
});
