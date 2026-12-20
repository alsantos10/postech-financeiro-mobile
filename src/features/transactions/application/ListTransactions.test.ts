import type { TransactionRepository } from '../domain/TransactionRepository';
import type { TransactionPage } from '../domain/TransactionQuery';
import { ListTransactions } from './ListTransactions';

const emptyPage: TransactionPage = { items: [], nextCursor: null };

describe('ListTransactions', () => {
  const repository: jest.Mocked<TransactionRepository> = {
    getBalanceCents: jest.fn(),
    list: jest.fn().mockResolvedValue(emptyPage),
    getById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('uses the default page size and empty filters', async () => {
    const useCase = new ListTransactions(repository);

    await expect(useCase.execute({ userId: 'user-1' })).resolves.toEqual(emptyPage);
    expect(repository.list).toHaveBeenCalledWith({
      userId: 'user-1',
      filters: {},
      pageSize: 20,
      cursor: undefined,
    });
  });

  it('passes a deposit-only type filter to the repository', async () => {
    const useCase = new ListTransactions(repository);

    await expect(
      useCase.execute({ userId: 'user-1', filters: { type: 'deposit' } }),
    ).resolves.toEqual(emptyPage);
    expect(repository.list).toHaveBeenCalledWith({
      userId: 'user-1',
      filters: { type: 'deposit' },
      pageSize: 20,
      cursor: undefined,
    });
  });

  it('rejects invalid users, page sizes, periods, and cursors', async () => {
    const useCase = new ListTransactions(repository);

    await expect(useCase.execute({ userId: ' ' })).rejects.toThrow('O usuário é obrigatório');
    await expect(useCase.execute({ userId: 'user-1', pageSize: 0 })).rejects.toThrow(RangeError);
    await expect(
      useCase.execute({
        userId: 'user-1',
        filters: { fromDate: new Date('2026-02-01'), toDate: new Date('2026-01-01') },
      }),
    ).rejects.toThrow('O período informado');
    await expect(
      useCase.execute({
        userId: 'user-1',
        cursor: { id: '', transactionDate: new Date() },
      }),
    ).rejects.toThrow('O cursor de paginação é inválido');
    expect(repository.list).not.toHaveBeenCalled();
  });

  it('requires a valid transaction type when filtering by subtype', async () => {
    const useCase = new ListTransactions(repository);

    await expect(
      useCase.execute({
        userId: 'user-1',
        filters: { subtype: 'PIX' },
      }),
    ).rejects.toThrow('O subtipo exige um tipo de transação compatível');
    expect(repository.list).not.toHaveBeenCalled();
  });

  it('accepts operation and category filters only for compatible transaction types', async () => {
    const useCase = new ListTransactions(repository);

    await expect(
      useCase.execute({
        userId: 'user-1',
        filters: {
          type: 'transfer',
          operation: 'sent',
          category: 'food',
        },
      }),
    ).resolves.toEqual(emptyPage);
    expect(repository.list).toHaveBeenCalledWith(
      expect.objectContaining({
        filters: {
          type: 'transfer',
          operation: 'sent',
          category: 'food',
        },
      }),
    );

    await expect(
      useCase.execute({
        userId: 'user-1',
        filters: { type: 'transfer', operation: 'received', category: 'food' },
      }),
    ).rejects.toThrow('A categoria exige um pagamento ou uma transferência enviada.');
    await expect(
      useCase.execute({
        userId: 'user-1',
        filters: { type: 'payment', operation: 'sent' },
      }),
    ).rejects.toThrow('A operação exige um tipo de transação compatível.');
  });
});
