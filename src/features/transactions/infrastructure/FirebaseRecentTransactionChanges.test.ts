import { collection, documentId, limit, onSnapshot, orderBy, query, type Firestore } from 'firebase/firestore';

import { FirebaseRecentTransactionChanges } from './FirebaseRecentTransactionChanges';

jest.mock('firebase/firestore', () => ({
  collection: jest.fn(() => 'collection'),
  documentId: jest.fn(() => 'document-id'),
  limit: jest.fn(() => 'limit'),
  onSnapshot: jest.fn(() => jest.fn()),
  orderBy: jest.fn((field: string) => field),
  query: jest.fn(() => 'recent-query'),
}));

describe('FirebaseRecentTransactionChanges', () => {
  beforeEach(() => jest.clearAllMocks());

  it('subscribes only to the five most recent transactions of the user', () => {
    const firestore = {} as Firestore;
    const unsubscribe = new FirebaseRecentTransactionChanges(firestore).subscribe(
      'user-1', jest.fn(), jest.fn(), jest.fn(),
    );

    expect(collection).toHaveBeenCalledWith(firestore, 'users', 'user-1', 'transactions');
    expect(orderBy).toHaveBeenCalledWith('transactionDate', 'desc');
    expect(orderBy).toHaveBeenCalledWith('document-id', 'desc');
    expect(documentId).toHaveBeenCalled();
    expect(limit).toHaveBeenCalledWith(5);
    expect(query).toHaveBeenCalledWith('collection', 'transactionDate', 'document-id', 'limit');
    expect(onSnapshot).toHaveBeenCalledWith(
      'recent-query', { includeMetadataChanges: true }, expect.any(Function), expect.any(Function),
    );
    unsubscribe();
  });

  it('notifies on confirmed data changes and reconnection, not pending or metadata-only events', () => {
    const changed = jest.fn();
    const offline = jest.fn();
    const error = jest.fn();
    new FirebaseRecentTransactionChanges({} as Firestore).subscribe('user-1', changed, offline, error);
    const callback = (onSnapshot as jest.Mock).mock.calls[0][2] as (snapshot: {
      metadata: { fromCache: boolean; hasPendingWrites: boolean };
      docChanges: () => object[];
    }) => void;
    const emit = (fromCache: boolean, hasPendingWrites: boolean, count: number) =>
      callback({
        metadata: { fromCache, hasPendingWrites },
        docChanges: () => Array.from({ length: count }, () => ({})),
      });

    emit(true, false, 1);
    expect(offline).toHaveBeenCalledTimes(1);
    expect(changed).not.toHaveBeenCalled();
    emit(false, false, 0);
    emit(false, false, 0);
    expect(changed).toHaveBeenCalledTimes(1);
    emit(false, false, 1);
    emit(false, true, 1);
    expect(changed).toHaveBeenCalledTimes(2);
    emit(false, false, 0);
    expect(changed).toHaveBeenCalledTimes(3);

    const onError = (onSnapshot as jest.Mock).mock.calls[0][3] as (failure: Error) => void;
    const failure = new Error('permission denied');
    onError(failure);
    expect(error).toHaveBeenCalledWith(failure);
  });
});
