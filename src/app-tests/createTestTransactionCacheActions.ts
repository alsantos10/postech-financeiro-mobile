import { TransactionCacheActions } from '@/features/transactions/application/TransactionCacheActions';
import { InMemoryTransactionDataCache } from '@/features/transactions/infrastructure/InMemoryTransactionDataCache';

export function createTestTransactionCacheActions(): TransactionCacheActions {
  return new TransactionCacheActions(new InMemoryTransactionDataCache());
}
