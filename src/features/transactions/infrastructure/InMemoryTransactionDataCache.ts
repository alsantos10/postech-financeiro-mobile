import type {
  TransactionCacheArea,
  TransactionCacheEntry,
  TransactionDataCache,
} from '../application/TransactionDataCache';

interface StoredTransactionCacheEntry {
  userId: string;
  area: TransactionCacheArea;
  value: unknown;
  updatedAt: Date;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 30_000;
const DEFAULT_MAX_ENTRIES = 100;

export class InMemoryTransactionDataCache implements TransactionDataCache {
  private readonly entries = new Map<string, StoredTransactionCacheEntry>();
  private readonly lastUpdatedAt = new Map<string, Map<TransactionCacheArea, Date>>();
  private generation = 0;

  constructor(
    private readonly ttlMs = DEFAULT_TTL_MS,
    private readonly maxEntries = DEFAULT_MAX_ENTRIES,
    private readonly now: () => number = Date.now,
  ) {
    if (!Number.isSafeInteger(ttlMs) || ttlMs <= 0) {
      throw new RangeError('O tempo de vida do cache deve ser um inteiro positivo.');
    }
    if (!Number.isSafeInteger(maxEntries) || maxEntries <= 0) {
      throw new RangeError('O limite do cache deve ser um inteiro positivo.');
    }
  }

  get<T>(key: string): TransactionCacheEntry<T> | null {
    const entry = this.entries.get(key);
    if (!entry) return null;

    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return null;
    }

    this.entries.delete(key);
    this.entries.set(key, entry);
    return {
      value: entry.value as T,
      updatedAt: new Date(entry.updatedAt),
    };
  }

  set<T>(key: string, userId: string, area: TransactionCacheArea, value: T): void {
    const updatedAtMs = this.now();
    this.entries.delete(key);
    this.entries.set(key, {
      userId,
      area,
      value,
      updatedAt: new Date(updatedAtMs),
      expiresAt: updatedAtMs + this.ttlMs,
    });

    const userUpdates = this.lastUpdatedAt.get(userId) ?? new Map();
    userUpdates.set(area, new Date(updatedAtMs));
    this.lastUpdatedAt.set(userId, userUpdates);

    while (this.entries.size > this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey === undefined) break;
      this.entries.delete(oldestKey);
    }
  }

  getGeneration(): number {
    return this.generation;
  }

  invalidateUser(userId: string): void {
    this.generation += 1;
    for (const [key, entry] of this.entries) {
      if (entry.userId === userId) this.entries.delete(key);
    }
  }

  clearUser(userId: string): void {
    this.invalidateUser(userId);
    this.lastUpdatedAt.delete(userId);
  }

  getLastUpdatedAt(userId: string, area: TransactionCacheArea): Date | null {
    const updatedAt = this.lastUpdatedAt.get(userId)?.get(area);
    return updatedAt ? new Date(updatedAt) : null;
  }
}
