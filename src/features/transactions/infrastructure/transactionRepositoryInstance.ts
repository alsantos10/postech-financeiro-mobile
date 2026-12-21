import { firestore } from '@/shared/firebase/config';

import { CachedTransactionRepository } from './CachedTransactionRepository';
import { FirebaseTransactionRepository } from './FirebaseTransactionRepository';
import { InMemoryTransactionDataCache } from './InMemoryTransactionDataCache';

export const transactionDataCache = new InMemoryTransactionDataCache();
export const transactionRepository = new CachedTransactionRepository(
  new FirebaseTransactionRepository(firestore),
  transactionDataCache,
);
