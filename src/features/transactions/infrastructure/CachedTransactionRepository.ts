import type { Transaction } from '../domain/Transaction';
import type {
  CreateTransactionInput,
  ListTransactionsQuery,
  TransactionInput,
  TransactionRepository,
} from '../domain/TransactionRepository';
import type { TransactionPage } from '../domain/TransactionQuery';
import type { TransactionDataCache } from '../application/TransactionDataCache';

function getListCacheKey(query: ListTransactionsQuery): string {
  const { filters } = query;
  return JSON.stringify([
    'list',
    query.userId,
    query.pageSize,
    filters.type ?? null,
    filters.subtype ?? null,
    filters.operation ?? null,
    filters.category ?? null,
    filters.fromDate?.getTime() ?? null,
    filters.toDate?.getTime() ?? null,
    query.cursor?.transactionDate.getTime() ?? null,
    query.cursor?.id ?? null,
  ]);
}

export class CachedTransactionRepository implements TransactionRepository {
  private readonly pendingLists = new Map<
    string,
    { generation: number; promise: Promise<TransactionPage> }
  >();

  constructor(
    private readonly repository: TransactionRepository,
    private readonly cache: TransactionDataCache,
  ) {}

  async getBalanceCents(userId: string): Promise<number> {
    const key = JSON.stringify(['balance', userId]);
    const cached = this.cache.get<number>(key);
    if (cached) return cached.value;

    const generation = this.cache.getGeneration();
    const balanceCents = await this.repository.getBalanceCents(userId);
    if (generation === this.cache.getGeneration()) {
      this.cache.set(key, userId, 'balance', balanceCents);
    }
    return balanceCents;
  }

  async list(query: ListTransactionsQuery): Promise<TransactionPage> {
    const key = getListCacheKey(query);
    const cached = this.cache.get<TransactionPage>(key);
    if (cached) return cached.value;

    const generation = this.cache.getGeneration();
    const pending = this.pendingLists.get(key);
    if (pending?.generation === generation) return pending.promise;

    const promise = this.repository.list(query);
    this.pendingLists.set(key, { generation, promise });
    try {
      const page = await promise;
      if (generation === this.cache.getGeneration()) {
        this.cache.set(key, query.userId, 'transactions', page);
      }
      return page;
    } finally {
      if (this.pendingLists.get(key)?.promise === promise) {
        this.pendingLists.delete(key);
      }
    }
  }

  async getById(userId: string, transactionId: string): Promise<Transaction | null> {
    const key = JSON.stringify(['transaction', userId, transactionId]);
    const cached = this.cache.get<Transaction | null>(key);
    if (cached) return cached.value;

    const generation = this.cache.getGeneration();
    const transaction = await this.repository.getById(userId, transactionId);
    if (generation === this.cache.getGeneration()) {
      this.cache.set(key, userId, 'transactions', transaction);
    }
    return transaction;
  }

  async create(userId: string, transaction: CreateTransactionInput): Promise<string> {
    const transactionId = await this.repository.create(userId, transaction);
    this.cache.invalidateUser(userId);
    return transactionId;
  }

  async update(
    userId: string,
    transactionId: string,
    transaction: TransactionInput,
  ): Promise<void> {
    await this.repository.update(userId, transactionId, transaction);
    this.cache.invalidateUser(userId);
  }

  async delete(userId: string, transactionId: string): Promise<void> {
    await this.repository.delete(userId, transactionId);
    this.cache.invalidateUser(userId);
  }
}
