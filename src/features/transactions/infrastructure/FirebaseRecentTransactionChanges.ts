import {
  collection,
  documentId,
  limit,
  onSnapshot,
  orderBy,
  query,
  type Firestore,
} from 'firebase/firestore';

import type { RecentTransactionChanges } from '../application/RecentTransactionChanges';
import { RECENT_TRANSACTION_PAGE_SIZE } from '../domain/TransactionQuery';

export class FirebaseRecentTransactionChanges implements RecentTransactionChanges {
  constructor(private readonly firestore: Firestore) {}

  subscribe(
    userId: string,
    onChange: () => void,
    onOffline: () => void,
    onError: (error: Error) => void,
  ): () => void {
    const transactions = query(
      collection(this.firestore, 'users', userId, 'transactions'),
      orderBy('transactionDate', 'desc'),
      orderBy(documentId(), 'desc'),
      limit(RECENT_TRANSACTION_PAGE_SIZE),
    );
    let needsRefresh = true;
    return onSnapshot(
      transactions,
      { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.metadata.fromCache) {
          needsRefresh = true;
          onOffline();
        } else if (snapshot.metadata.hasPendingWrites) {
          needsRefresh = true;
        } else if (needsRefresh || snapshot.docChanges().length > 0) {
          needsRefresh = false;
          onChange();
        }
      },
      onError,
    );
  }
}
