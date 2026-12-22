import type { TransactionPage } from '../domain/TransactionQuery';
import type {
  ListTransactionsQuery,
  TransactionRepository,
} from '../domain/TransactionRepository';
import { TransactionCacheActions } from '../application/TransactionCacheActions';
import { CachedTransactionRepository } from './CachedTransactionRepository';
import { InMemoryTransactionDataCache } from './InMemoryTransactionDataCache';

const emptyPage: TransactionPage = { items: [], nextCursor: null };

function createRepository(): jest.Mocked<TransactionRepository> {
  return {
    getBalanceCents: jest.fn(),
    list: jest.fn(),
    getById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
}

describe('CachedTransactionRepository', () => {
  it('reuses a list result only for the same user and query', async () => {
    const repository = createRepository();
    repository.list.mockResolvedValue(emptyPage);
    const cachedRepository = new CachedTransactionRepository(
      repository,
      new InMemoryTransactionDataCache(),
    );
    const query: ListTransactionsQuery = {
      userId: 'user-1',
      filters: { type: 'payment' },
      pageSize: 20,
    };

    await cachedRepository.list(query);
    await cachedRepository.list({ ...query, filters: { type: 'payment' } });
    await cachedRepository.list({ ...query, userId: 'user-2' });
    await cachedRepository.list({ ...query, filters: { type: 'deposit' } });

    expect(repository.list).toHaveBeenCalledTimes(3);
  });

  it('expires entries and does not cache failed reads', async () => {
    let now = 1_000;
    const repository = createRepository();
    repository.list
      .mockResolvedValueOnce(emptyPage)
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValueOnce(emptyPage)
      .mockResolvedValueOnce(emptyPage);
    const cachedRepository = new CachedTransactionRepository(
      repository,
      new InMemoryTransactionDataCache(100, 10, () => now),
    );
    const query: ListTransactionsQuery = {
      userId: 'user-1',
      filters: {},
      pageSize: 20,
    };

    await cachedRepository.list(query);
    now += 100;
    await expect(cachedRepository.list(query)).rejects.toThrow('network error');
    await cachedRepository.list(query);
    await cachedRepository.list(query);

    expect(repository.list).toHaveBeenCalledTimes(3);
  });

  it('invalidates a user cache only after a successful write', async () => {
    const repository = createRepository();
    repository.getBalanceCents.mockResolvedValue(0);
    repository.update.mockRejectedValueOnce(new Error('write failed')).mockResolvedValue();
    const cachedRepository = new CachedTransactionRepository(
      repository,
      new InMemoryTransactionDataCache(),
    );

    await cachedRepository.getBalanceCents('user-1');
    await expect(
      cachedRepository.update('user-1', 'transaction-1', {
        type: 'payment',
        amountCents: 500,
        description: 'Conta',
      }),
    ).rejects.toThrow('write failed');
    await cachedRepository.getBalanceCents('user-1');
    expect(repository.getBalanceCents).toHaveBeenCalledTimes(1);

    await cachedRepository.update('user-1', 'transaction-1', {
      type: 'payment',
      amountCents: 500,
      description: 'Conta',
    });
    await cachedRepository.getBalanceCents('user-1');

    expect(repository.getBalanceCents).toHaveBeenCalledTimes(2);
  });

  it('forces a new read after a manual refresh', async () => {
    const repository = createRepository();
    repository.list.mockResolvedValue(emptyPage);
    const cache = new InMemoryTransactionDataCache();
    const cachedRepository = new CachedTransactionRepository(repository, cache);
    const cacheActions = new TransactionCacheActions(cache);
    const query: ListTransactionsQuery = {
      userId: 'user-1',
      filters: {},
      pageSize: 5,
    };

    await cachedRepository.list(query);
    cacheActions.refresh(query.userId);
    await cachedRepository.list(query);

    expect(repository.list).toHaveBeenCalledTimes(2);
  });

  it('does not repopulate invalidated cache from an older in-flight request', async () => {
    let resolveOld!: (value: number) => void;
    const repository = createRepository();
    repository.getBalanceCents
      .mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }))
      .mockResolvedValueOnce(200);
    const cache = new InMemoryTransactionDataCache();
    const cachedRepository = new CachedTransactionRepository(repository, cache);

    const oldRequest = cachedRepository.getBalanceCents('user-1');
    cache.invalidateUser('user-1');
    await expect(cachedRepository.getBalanceCents('user-1')).resolves.toBe(200);
    resolveOld(100);
    await expect(oldRequest).resolves.toBe(100);

    await expect(cachedRepository.getBalanceCents('user-1')).resolves.toBe(200);
    expect(repository.getBalanceCents).toHaveBeenCalledTimes(2);
  });

  it('does not cache a list request that completes after the user cache is cleared', async () => {
    let resolveOld!: (page: TransactionPage) => void;
    const newPage: TransactionPage = { items: [], nextCursor: null };
    const repository = createRepository();
    repository.list
      .mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }))
      .mockResolvedValueOnce(newPage);
    const cache = new InMemoryTransactionDataCache();
    const cachedRepository = new CachedTransactionRepository(repository, cache);
    const query: ListTransactionsQuery = { userId: 'user-1', filters: {}, pageSize: 5 };

    const oldRequest = cachedRepository.list(query);
    cache.clearUser('user-1');
    resolveOld(emptyPage);
    await oldRequest;

    await expect(cachedRepository.list(query)).resolves.toBe(newPage);
    expect(repository.list).toHaveBeenCalledTimes(2);
  });

  it('shares an in-flight list request for the same query and user', async () => {
    let resolveList!: (page: TransactionPage) => void;
    const repository = createRepository();
    repository.list.mockImplementation(() => new Promise((resolve) => { resolveList = resolve; }));
    const cachedRepository = new CachedTransactionRepository(repository, new InMemoryTransactionDataCache());
    const query: ListTransactionsQuery = { userId: 'user-1', filters: {}, pageSize: 20 };

    const first = cachedRepository.list(query);
    const second = cachedRepository.list({ ...query });
    expect(repository.list).toHaveBeenCalledTimes(1);
    resolveList(emptyPage);
    await expect(Promise.all([first, second])).resolves.toEqual([emptyPage, emptyPage]);
    await cachedRepository.list(query);
    expect(repository.list).toHaveBeenCalledTimes(1);
  });

  it('does not share in-flight list requests across users', async () => {
    const repository = createRepository();
    const otherPage: TransactionPage = {
      items: [],
      nextCursor: { id: 'next', transactionDate: new Date(2026, 0, 1) },
    };
    repository.list.mockResolvedValueOnce(emptyPage).mockResolvedValueOnce(otherPage);
    const cachedRepository = new CachedTransactionRepository(repository, new InMemoryTransactionDataCache());
    const query: ListTransactionsQuery = { userId: 'user-1', filters: {}, pageSize: 20 };

    const first = cachedRepository.list(query);
    const second = cachedRepository.list({ ...query, userId: 'user-2' });
    await expect(Promise.all([first, second])).resolves.toEqual([emptyPage, otherPage]);
    expect(repository.list).toHaveBeenCalledTimes(2);
  });

  it('starts a new request after invalidation and keeps it separate from an older pending request', async () => {
    let resolveOld!: (page: TransactionPage) => void;
    let resolveNew!: (page: TransactionPage) => void;
    const repository = createRepository();
    repository.list
      .mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveNew = resolve; }));
    const cache = new InMemoryTransactionDataCache();
    const cachedRepository = new CachedTransactionRepository(repository, cache);
    const query: ListTransactionsQuery = { userId: 'user-1', filters: {}, pageSize: 20 };

    const oldRequest = cachedRepository.list(query);
    cache.invalidateUser('user-1');
    const newRequest = cachedRepository.list(query);
    resolveOld(emptyPage);
    await oldRequest;
    const concurrentRequest = cachedRepository.list(query);
    expect(repository.list).toHaveBeenCalledTimes(2);
    const newPage: TransactionPage = { items: [], nextCursor: null };
    resolveNew(newPage);
    await expect(Promise.all([newRequest, concurrentRequest])).resolves.toEqual([newPage, newPage]);
    await expect(cachedRepository.list(query)).resolves.toBe(newPage);
    expect(repository.list).toHaveBeenCalledTimes(2);
  });

  it('allows retrying after an in-flight list request fails', async () => {
    const repository = createRepository();
    repository.list.mockRejectedValueOnce(new Error('network error')).mockResolvedValueOnce(emptyPage);
    const cachedRepository = new CachedTransactionRepository(repository, new InMemoryTransactionDataCache());
    const query: ListTransactionsQuery = { userId: 'user-1', filters: {}, pageSize: 20 };

    const first = cachedRepository.list(query);
    const second = cachedRepository.list(query);
    await expect(Promise.all([first, second])).rejects.toThrow('network error');
    await expect(cachedRepository.list(query)).resolves.toEqual(emptyPage);
    expect(repository.list).toHaveBeenCalledTimes(2);
  });
});
