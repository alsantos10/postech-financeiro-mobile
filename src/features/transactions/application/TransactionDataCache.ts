export type TransactionCacheArea = 'balance' | 'transactions';

export interface TransactionCacheEntry<T> {
  value: T;
  updatedAt: Date;
}

export interface TransactionDataCache {
  get<T>(key: string): TransactionCacheEntry<T> | null;
  set<T>(key: string, userId: string, area: TransactionCacheArea, value: T): void;
  getGeneration(): number;
  invalidateUser(userId: string): void;
  clearUser(userId: string): void;
  getLastUpdatedAt(userId: string, area: TransactionCacheArea): Date | null;
}
